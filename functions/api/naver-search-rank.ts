/**
 * Cloudflare Pages Edge Function: G-Inspect™ 차세대 3단계 네이버 정밀 진단 & 경쟁글 비교 엔진 v2.0
 * 1단계: 네이버 공식 블로그 탭(ssc=tab.blog.all) 문서 색인(인덱싱) 검사
 * 2단계: 네이버 모바일 스마트블록/VIEW(where=m_view) 실시간 키워드 순위 & 영역명 검사
 * 3단계: 색인 완료 여부 vs 스마트블록 미반영 정밀 분리 판정
 * 4단계(옵션 compareTop=1): 현재 상위 1~3위 경쟁 포스팅 실본문 병렬 크롤링 → 1:1 스펙 격차 비교
 */

type Env = Record<string, unknown>;

export interface CompetitorSpec {
  rank: number;
  blogId: string;
  url: string;
  title: string;
  charCount: number;
  imageCount: number;
  gifCount: number;
  videoCount: number;
  isMyBlog: boolean;
}

export interface DetailedRankResult {
  keyword: string;
  searchTitle?: string;
  blogId: string;
  targetUrl: string;
  isIndexed: boolean;
  indexedRank: number | null;
  detectedRank: number | null;
  rankStatus: 'rank1' | 'rank2_5' | 'rank6_30' | 'smartblock_miss' | 'total_missing' | 'pending';
  rankText: string;
  statusBadge: string;
  diagnosticNote: string;
  detectedSection: string; // 탐지된 스마트블록/영역명
  topLinksCount: number;
  naverBlogSearchUrl: string;
  naverSmartblockSearchUrl: string;
  naverSearchUrl: string; // 프론트 호환 alias
  competitors?: CompetitorSpec[];
  competitorAvg?: {
    charCount: number;
    imageCount: number;
    gifCount: number;
    videoCount: number;
    sampleCount: number;
  } | null;
}

const MOBILE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchHtmlWithTimeout(targetUrl: string, userAgent: string, timeoutMs = 5500): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9',
      },
    });
    return res.ok ? await res.text() : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isNaN(n) || n > 0x10ffff ? '' : String.fromCodePoint(n);
    })
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return Number.isNaN(n) || n > 0x10ffff ? '' : String.fromCodePoint(n);
    });
}

function extractDivInnerHtml(html: string, openTagRegex: RegExp): string | null {
  const startMatch = openTagRegex.exec(html);
  if (!startMatch || startMatch.index === undefined) return null;
  const contentStart = startMatch.index + startMatch[0].length;
  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = contentStart;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) return html.slice(contentStart, m.index);
    } else if (!m[0].endsWith('/>')) {
      depth++;
    }
  }
  return null;
}

/** HTML에서 네이버 블로그 포스팅 상세 링크(/id/logNo) 순서대로 추출 */
function extractNaverBlogLinks(html: string): string[] {
  const linkRegex = /<a[^>]+href=["'](https?:\/\/(?:m\.)?blog\.naver\.com\/[^"']+)["'][^>]*>/gi;
  const uniqueLinks: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;

  while ((m = linkRegex.exec(html)) !== null) {
    let rawLink = m[1].replace('http://', 'https://').split('?')[0];
    rawLink = rawLink.replace('m.blog.naver.com', 'blog.naver.com');
    if (/\/([a-zA-Z0-9_-]+)\/([0-9]+)/.test(rawLink) && !seen.has(rawLink)) {
      seen.add(rawLink);
      uniqueLinks.push(rawLink);
    }
  }
  return uniqueLinks;
}

/** 모바일 검색 HTML에서 노출 영역(스마트블록/인기글/VIEW 등) 명칭 탐지 */
function detectSearchSectionName(html: string): string {
  const sbMatch =
    html.match(/class=["'][^"']*(?:fds-comps-header-headline|api_title|title_area)[^"']*["'][^>]*>([^<]{2,30})</i);
  if (sbMatch && sbMatch[1]) {
    const clean = sbMatch[1].replace(/\s+/g, ' ').trim();
    if (clean && !/네이버|검색|통합/.test(clean)) {
      return `스마트블록 · ${clean}`;
    }
  }
  if (/smart_block|fds-ugc-block-mod/i.test(html)) {
    return '스마트블록 인기글';
  }
  return '모바일 VIEW · 블로그';
}

/** 링크 목록에서 내 블로그 포스팅 링크 인덱스 탐색 (targetUrl 정확 일치 최우선) */
function findPostRank(
  links: string[],
  blogId: string,
  targetUrl: string,
  options?: { exactOnly?: boolean }
): number | null {
  const normalizedTarget = targetUrl
    ? targetUrl
        .replace(/^http:\/\//i, 'https://')
        .replace('m.blog.naver.com', 'blog.naver.com')
        .split('?')[0]
        .replace(/\/$/, '')
        .toLowerCase()
    : '';
  const targetLogNoMatch = normalizedTarget.match(/blog\.naver\.com\/([a-z0-9_-]+)\/(\d+)/i);
  const targetCanonical = targetLogNoMatch
    ? `blog.naver.com/${targetLogNoMatch[1]}/${targetLogNoMatch[2]}`
    : normalizedTarget;

  // 1차 패스: 특정 포스팅(blogId + logNo) 정확 일치 탐색
  if (targetCanonical) {
    for (let i = 0; i < links.length; i++) {
      const l = links[i].replace(/\/$/, '').toLowerCase();
      if (l.includes(targetCanonical)) {
        return i + 1;
      }
    }
    // 특정 포스팅 URL이 지정된 경우 다른 글 오판 방지
    if (options?.exactOnly || targetLogNoMatch) {
      return null;
    }
  }

  // 2차 패스: targetUrl(logNo)이 없을 때만 blogId 기준 탐색
  const cleanBlogId = blogId.toLowerCase();
  if (cleanBlogId) {
    for (let i = 0; i < links.length; i++) {
      const l = links[i].toLowerCase();
      if (l.includes(`blog.naver.com/${cleanBlogId}/`)) {
        return i + 1;
      }
    }
  }
  return null;
}

/** 경쟁 상위글 1편의 핵심 스펙(글자수/사진/GIF/동영상) 초고속 크롤링 */
async function crawlCompetitorSpec(
  rawLink: string,
  rank: number,
  myBlogId: string
): Promise<CompetitorSpec | null> {
  const m = rawLink.match(/blog\.naver\.com\/([a-zA-Z0-9_-]+)\/(\d+)/i);
  if (!m) return null;
  const compBlogId = m[1];
  const logNo = m[2];
  const mobileUrl = `https://m.blog.naver.com/${encodeURIComponent(compBlogId)}/${encodeURIComponent(logNo)}`;

  const html = await fetchHtmlWithTimeout(mobileUrl, MOBILE_USER_AGENT, 3500);
  if (!html) return null;

  try {
    const titleMatch =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : `${compBlogId} 포스팅`;

    const fromSe = extractDivInnerHtml(html, /<div\b[^>]*class=["'][^"']*se-main-container[^"']*["'][^>]*>/i);
    const fromLegacy = !fromSe
      ? extractDivInnerHtml(html, /<div\b[^>]*id=["']postViewArea["'][^>]*>/i)
      : null;
    const bodyHtml = fromSe || fromLegacy || html;

    const imgTags = bodyHtml.match(/<img\b[^>]*>/gi) || [];
    let imageCount = 0;
    let gifCount = 0;
    for (const tag of imgTags) {
      const srcMatch = tag.match(/(?:data-lazy-src|src)=["']([^"']+)["']/i);
      const src = srcMatch ? srcMatch[1] : '';
      if (/storep-phinf|blogpfthumb|static\.naver\.net\/blog\/|ssl\.pstatic\.net\/static\/blog/i.test(src)) {
        continue;
      }
      imageCount++;
      if (/\.gif(\?|$)/i.test(src) || /type=w\d+_gif/i.test(src)) {
        gifCount++;
      }
    }

    const videoMatches = bodyHtml.match(/se-video|se-oembed|<video\b|tv\.naver\.com|clip\.naver/gi) || [];
    const videoCount = Math.min(10, Math.ceil(videoMatches.length / 2));

    const textOnly = decodeHtmlEntities(
      bodyHtml
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    ).replace(/\s+/g, '');

    return {
      rank,
      blogId: compBlogId,
      url: rawLink,
      title,
      charCount: textOnly.length,
      imageCount,
      gifCount,
      videoCount,
      isMyBlog: compBlogId.toLowerCase() === myBlogId.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const baseCorsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const okCorsHeaders = {
    ...baseCorsHeaders,
    'Cache-Control': 'public, max-age=180, s-maxage=600',
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: baseCorsHeaders });
  }

  const url = new URL(context.request.url);
  const keyword = url.searchParams.get('keyword')?.trim() || '';
  const title = url.searchParams.get('title')?.trim() || '';
  const blogId = url.searchParams.get('blogId')?.trim().toLowerCase() || '';
  const targetUrl = url.searchParams.get('targetUrl')?.trim() || '';
  const compareTop = url.searchParams.get('compareTop') === '1';

  if ((!keyword && !title) || (!blogId && !targetUrl)) {
    return new Response(
      JSON.stringify({ success: false, message: '키워드/제목 및 블로그 정보가 필요합니다.' }),
      { status: 400, headers: baseCorsHeaders }
    );
  }

  try {
    const searchKeyword = keyword || title;
    const searchTitle = title || keyword;

    const blogTabSearchUrl = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(searchTitle)}`;
    const smartblockSearchUrl = `https://m.search.naver.com/search.naver?where=m_view&sm=mtb_jum&query=${encodeURIComponent(searchKeyword)}`;

    // 1단계 & 2단계 병렬 실행 (타임아웃 보호 + 도메인별 UA 분리)
    const [blogTabHtml, viewHtml] = await Promise.all([
      fetchHtmlWithTimeout(blogTabSearchUrl, DESKTOP_USER_AGENT, 5500),
      fetchHtmlWithTimeout(smartblockSearchUrl, MOBILE_USER_AGENT, 5500),
    ]);

    const indexedLinks = blogTabHtml ? extractNaverBlogLinks(blogTabHtml) : [];
    const indexedRank = findPostRank(indexedLinks, blogId, targetUrl, { exactOnly: Boolean(targetUrl) });
    const isIndexed = indexedRank !== null;

    const viewLinks = viewHtml ? extractNaverBlogLinks(viewHtml) : [];
    const detectedRank = findPostRank(viewLinks, blogId, targetUrl);
    const detectedSection = viewHtml ? detectSearchSectionName(viewHtml) : '모바일 VIEW · 블로그';

    // 3단계: 정밀 융합 판정
    let rankStatus: 'rank1' | 'rank2_5' | 'rank6_30' | 'smartblock_miss' | 'total_missing' = 'smartblock_miss';
    let rankText = '30위 밖';
    let statusBadge = '스마트블록 미반영';
    let diagnosticNote = '';

    if (detectedRank === 1) {
      rankStatus = 'rank1';
      rankText = '🥇 1위';
      statusBadge = '최상단 1위';
      diagnosticNote = `[${detectedSection}] 키워드 검색 시 최상단 1위에 정상 노출되고 있습니다.`;
    } else if (detectedRank && detectedRank <= 5) {
      rankStatus = 'rank2_5';
      rankText = `🏆 ${detectedRank}위`;
      statusBadge = '상위 1페이지';
      diagnosticNote = `[${detectedSection}] 1페이지 상단(${detectedRank}위)에 안정적으로 노출 중입니다.`;
    } else if (detectedRank && detectedRank <= 30) {
      rankStatus = 'rank6_30';
      rankText = `🥈 ${detectedRank}위`;
      statusBadge = '노출권 진입';
      diagnosticNote = `[${detectedSection}] ${detectedRank}위에 노출 중입니다. 상위 1~3위 스펙과 비교해 보강하면 1페이지 도약이 가능합니다.`;
    } else if (isIndexed) {
      rankStatus = 'smartblock_miss';
      rankText = '스마트블록 미반영';
      statusBadge = '색인 정상 / 순위 밖';
      diagnosticNote =
        '네이버에 정상 색인(수집)되었으나 해당 키워드 경쟁 밀림 또는 스마트블록 미반영 상태입니다. (제목 전체 검색 시 정상 노출)';
    } else {
      rankStatus = 'total_missing';
      rankText = '완전 누락';
      statusBadge = '네이버 미색인';
      diagnosticNote =
        '글 제목 전체로 검색해도 네이버 블로그탭에 나오지 않는 완전 누락(미색인/저품질/72시간 누락) 상태입니다.';
    }

    // 4단계(옵션): 상위 1~3위 경쟁글 실본문 병렬 스펙 수집
    let competitors: CompetitorSpec[] | undefined;
    let competitorAvg: DetailedRankResult['competitorAvg'] = null;

    if (compareTop && viewLinks.length > 0) {
      const top3Links = viewLinks.slice(0, 3);
      const crawled = await Promise.all(
        top3Links.map((link, idx) => crawlCompetitorSpec(link, idx + 1, blogId))
      );
      competitors = crawled.filter((c): c is CompetitorSpec => c !== null);

      if (competitors.length > 0) {
        const n = competitors.length;
        competitorAvg = {
          charCount: Math.round(competitors.reduce((s, c) => s + c.charCount, 0) / n),
          imageCount: Math.round(competitors.reduce((s, c) => s + c.imageCount, 0) / n),
          gifCount: Number((competitors.reduce((s, c) => s + c.gifCount, 0) / n).toFixed(1)),
          videoCount: Number((competitors.reduce((s, c) => s + c.videoCount, 0) / n).toFixed(1)),
          sampleCount: n,
        };
      }
    }

    const result: DetailedRankResult = {
      keyword: searchKeyword,
      searchTitle,
      blogId,
      targetUrl,
      isIndexed,
      indexedRank,
      detectedRank,
      rankStatus,
      rankText,
      statusBadge,
      diagnosticNote,
      detectedSection,
      topLinksCount: viewLinks.length,
      naverBlogSearchUrl: blogTabSearchUrl,
      naverSmartblockSearchUrl: smartblockSearchUrl,
      naverSearchUrl: smartblockSearchUrl,
      competitors,
      competitorAvg,
    };

    return new Response(
      JSON.stringify({
        success: true,
        data: result,
      }),
      { status: 200, headers: okCorsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '알 수 없는 진단 오류';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: baseCorsHeaders,
    });
  }
}
