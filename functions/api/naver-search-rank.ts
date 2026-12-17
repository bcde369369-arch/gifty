/**
 * Cloudflare Pages Edge Function: G-Inspect™ v3.0 네이버 통합검색(모바일+PC) 실노출 정밀 검증 엔진
 * 1단계: 실제 모바일 통합검색(where=m) + PC 통합검색(where=nexearch) 병렬 크롤링 & 섹션/블록별 정밀 파싱
 *        (인기글 / 스마트블록 / AI 브리핑 / 인플루언서 / 통합검색 블로그 영역 분리 탐지)
 * 2단계: 키워드 블로그 탭(ssc=tab.blog.all) 순위 분리 조회 → "통합검색 실노출" vs "블로그탭만 노출" 명확 구분
 * 3단계: 글 제목 전체 색인(ssc=tab.blog.all) 확인 + 네트워크/차단 오류 분리(오진 방지)
 * 4단계(옵션 compareTop=1): 실제 통합검색 상위 1~3위 경쟁 포스팅 실본문 병렬 크롤링 → 1:1 스펙 격차 비교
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

export interface UnifiedMatchInfo {
  exposed: boolean;
  rank: number | null;
  sectionName: string | null;
  sectionRank: number | null;
  totalBlogLinks: number;
  hasAiBriefing: boolean;
  hasSmartBlock: boolean;
  serpBlocks: string[];
  fetchOk: boolean;
  blocked: boolean;
}

export interface DetailedRankResult {
  keyword: string;
  searchTitle?: string;
  blogId: string;
  targetUrl: string;
  isIndexed: boolean;
  indexedRank: number | null;
  // 통합검색 실노출 핵심 필드 (v3.0)
  unifiedExposed: boolean;
  mobileUnifiedExposed: boolean;
  mobileUnifiedRank: number | null;
  mobileUnifiedSection: string | null;
  pcUnifiedExposed: boolean;
  pcUnifiedRank: number | null;
  pcUnifiedSection: string | null;
  blogTabRank: number | null;
  hasAiBriefing: boolean;
  hasSmartBlock: boolean;
  serpBlocks: string[];
  // 기존 호환 필드
  detectedRank: number | null;
  rankStatus:
    | 'rank1'
    | 'rank2_5'
    | 'rank6_30'
    | 'smartblock_miss'
    | 'total_missing'
    | 'check_failed'
    | 'pending';
  rankText: string;
  statusBadge: string;
  diagnosticNote: string;
  detectedSection: string;
  topLinksCount: number;
  // 검증 바로가기 URL
  naverUnifiedMobileUrl: string;
  naverUnifiedPcUrl: string;
  naverBlogKeywordUrl: string;
  naverBlogSearchUrl: string;
  naverSmartblockSearchUrl: string;
  naverSearchUrl: string;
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
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

interface FetchResult {
  ok: boolean;
  status: number;
  html: string;
  blocked: boolean;
}

async function fetchHtmlWithTimeout(
  targetUrl: string,
  userAgent: string,
  timeoutMs = 5500
): Promise<FetchResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, html: '', blocked: res.status === 403 || res.status === 429 };
    }
    const html = await res.text();
    const blocked =
      html.length < 1500 &&
      /captcha|자동입력\s*방지|비정상적인\s*접근|서비스\s*이용이\s*제한/i.test(html);
    return { ok: !blocked && html.length > 0, status: res.status, html: blocked ? '' : html, blocked };
  } catch {
    return { ok: false, status: 0, html: '', blocked: false };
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

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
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
    let rawLink = m[1].replace(/^http:\/\//i, 'https://').split('?')[0].split('#')[0];
    rawLink = rawLink.replace('m.blog.naver.com', 'blog.naver.com').replace(/\/$/, '');
    if (/blog\.naver\.com\/([a-zA-Z0-9_-]+)\/([0-9]+)$/.test(rawLink) && !seen.has(rawLink)) {
      seen.add(rawLink);
      uniqueLinks.push(rawLink);
    }
  }
  return uniqueLinks;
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
        .split('#')[0]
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

/** 단일 <section> HTML에서 블록 헤더명과 유형 판별 */
function classifySectionBlock(sectionHtml: string): {
  label: string;
  isAiBriefing: boolean;
  isSmartBlock: boolean;
} {
  const isAiBriefing =
    /ai_briefing|fds-ai-briefing|ai-briefing|AI\s*브리핑|sp_nai/i.test(sectionHtml);
  const isSmartBlock =
    /fds-ugc-block-mod|smart_block|fds-comps-header-headline|sp_ntotal|sp_nreview/i.test(sectionHtml);
  const isInfluencer = /in\.naver\.com|sp_ninfluencer|인플루언서\s*콘텐츠/i.test(sectionHtml);
  const isPopular = /인기글|fds-ugc-block-mod-list/i.test(sectionHtml);

  // 섹션 내부 헤더 텍스트 추출
  const headerPatterns = [
    /<(?:h2|h3|span|div)[^>]*class=["'][^"']*(?:fds-comps-header-headline|api_title|title_area|sds-comps-header-title|tit_area)[^"']*["'][^>]*>([\s\S]{2,160}?)<\/(?:h2|h3|span|div)>/i,
    /<h2[^>]*>([\s\S]{2,120}?)<\/h2>/i,
  ];

  let heading = '';
  for (const pat of headerPatterns) {
    const m = sectionHtml.match(pat);
    if (m && m[1]) {
      const cleaned = stripTags(m[1])
        .replace(/더보기|도움말|알림|광고|AD|접기|펼치기/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 2 && cleaned.length <= 36 && !/^(네이버|검색|통합검색|관련\s*검색어)$/.test(cleaned)) {
        heading = cleaned;
        break;
      }
    }
  }

  if (isAiBriefing) {
    return {
      label: heading ? `AI 브리핑 · ${heading}` : 'AI 브리핑',
      isAiBriefing: true,
      isSmartBlock,
    };
  }
  if (isInfluencer) {
    return {
      label: heading ? `인플루언서 · ${heading}` : '인플루언서 영역',
      isAiBriefing: false,
      isSmartBlock,
    };
  }
  if (isSmartBlock) {
    if (heading) {
      const prefix = /인기글/.test(heading) ? '' : '스마트블록 · ';
      return { label: `${prefix}${heading}`, isAiBriefing: false, isSmartBlock: true };
    }
    return {
      label: isPopular ? '인기글 스마트블록' : '스마트블록',
      isAiBriefing: false,
      isSmartBlock: true,
    };
  }
  if (heading) {
    return { label: heading, isAiBriefing: false, isSmartBlock: false };
  }
  return { label: '통합검색 블로그', isAiBriefing: false, isSmartBlock: false };
}

/** 실제 네이버 통합검색(모바일/PC) HTML을 섹션 단위로 정밀 파싱 */
function parseUnifiedSearchHtml(
  fetchRes: FetchResult,
  blogId: string,
  targetUrl: string
): { info: UnifiedMatchInfo; allBlogLinks: string[] } {
  if (!fetchRes.ok || !fetchRes.html) {
    return {
      info: {
        exposed: false,
        rank: null,
        sectionName: null,
        sectionRank: null,
        totalBlogLinks: 0,
        hasAiBriefing: false,
        hasSmartBlock: false,
        serpBlocks: [],
        fetchOk: fetchRes.ok,
        blocked: fetchRes.blocked,
      },
      allBlogLinks: [],
    };
  }

  const html = fetchRes.html;
  const sections = html.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) || [];

  let hasAiBriefing = /ai_briefing|fds-ai-briefing|AI\s*브리핑/i.test(html);
  let hasSmartBlock = /fds-ugc-block-mod|smart_block|fds-comps-header-headline/i.test(html);

  const serpBlocks: string[] = [];
  const seenBlocks = new Set<string>();
  const allBlogLinks: string[] = [];
  const seenGlobalLinks = new Set<string>();

  let matchedSectionName: string | null = null;
  let matchedSectionRank: number | null = null;

  const chunks = sections.length > 0 ? sections : [html];

  for (const chunk of chunks) {
    const meta = classifySectionBlock(chunk);
    if (meta.isAiBriefing) hasAiBriefing = true;
    if (meta.isSmartBlock) hasSmartBlock = true;

    const sectionLinks = extractNaverBlogLinks(chunk);

    // 통합검색 상단 SERP 블록 구성 요약 기록 (블로그 링크가 있거나 AI 브리핑/스마트블록인 섹션)
    if (
      (sectionLinks.length > 0 || meta.isAiBriefing || meta.isSmartBlock) &&
      meta.label &&
      !seenBlocks.has(meta.label) &&
      serpBlocks.length < 6
    ) {
      seenBlocks.add(meta.label);
      serpBlocks.push(meta.label);
    }

    for (const link of sectionLinks) {
      if (!seenGlobalLinks.has(link)) {
        seenGlobalLinks.add(link);
        allBlogLinks.push(link);
      }
    }

    // 내 글이 이 섹션 안에 있는지 확인 (최초 발견 블록 우선)
    if (matchedSectionName === null && sectionLinks.length > 0) {
      const localRank = findPostRank(sectionLinks, blogId, targetUrl);
      if (localRank !== null) {
        matchedSectionName = meta.label;
        matchedSectionRank = localRank;
      }
    }
  }

  // 만약 <section> 밖(예: div 래퍼)에 블로그 링크가 있는 경우 보완
  if (allBlogLinks.length === 0) {
    const fallbackLinks = extractNaverBlogLinks(html);
    for (const link of fallbackLinks) {
      if (!seenGlobalLinks.has(link)) {
        seenGlobalLinks.add(link);
        allBlogLinks.push(link);
      }
    }
  }

  const overallRank = findPostRank(allBlogLinks, blogId, targetUrl);
  if (overallRank !== null && !matchedSectionName) {
    matchedSectionName = hasSmartBlock ? '스마트블록 · 통합검색' : '통합검색 블로그';
    matchedSectionRank = overallRank;
  }

  return {
    info: {
      exposed: overallRank !== null,
      rank: overallRank,
      sectionName: matchedSectionName,
      sectionRank: matchedSectionRank,
      totalBlogLinks: allBlogLinks.length,
      hasAiBriefing,
      hasSmartBlock,
      serpBlocks,
      fetchOk: true,
      blocked: false,
    },
    allBlogLinks,
  };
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

  const res = await fetchHtmlWithTimeout(mobileUrl, MOBILE_USER_AGENT, 3500);
  if (!res.ok || !res.html) return null;
  const html = res.html;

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
    const sameQuery = searchKeyword.toLowerCase() === searchTitle.toLowerCase();

    // 실제 통합검색(모바일/PC) + 블로그 탭(키워드/제목) URL
    const naverUnifiedMobileUrl = `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
      searchKeyword
    )}`;
    const naverUnifiedPcUrl = `https://search.naver.com/search.naver?where=nexearch&sm=top_hty&query=${encodeURIComponent(
      searchKeyword
    )}`;
    const naverBlogKeywordUrl = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
      searchKeyword
    )}`;
    const naverBlogSearchUrl = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
      searchTitle
    )}`;

    // 1단계: 모바일 통합검색 + PC 통합검색 + 키워드 블로그탭 + 제목 색인 병렬 조회
    const [mobileUnifiedRes, pcUnifiedRes, blogTabKeywordRes, blogTabTitleRes] = await Promise.all([
      fetchHtmlWithTimeout(naverUnifiedMobileUrl, MOBILE_USER_AGENT, 5500),
      fetchHtmlWithTimeout(naverUnifiedPcUrl, DESKTOP_USER_AGENT, 5500),
      fetchHtmlWithTimeout(naverBlogKeywordUrl, DESKTOP_USER_AGENT, 5000),
      sameQuery
        ? Promise.resolve<FetchResult | null>(null)
        : fetchHtmlWithTimeout(naverBlogSearchUrl, DESKTOP_USER_AGENT, 5000),
    ]);

    const effectiveTitleRes = blogTabTitleRes ?? blogTabKeywordRes;

    // 2단계: 모바일·PC 통합검색 섹션별 정밀 파싱
    const mobileParsed = parseUnifiedSearchHtml(mobileUnifiedRes, blogId, targetUrl);
    const pcParsed = parseUnifiedSearchHtml(pcUnifiedRes, blogId, targetUrl);

    const blogTabKeywordLinks = blogTabKeywordRes.ok ? extractNaverBlogLinks(blogTabKeywordRes.html) : [];
    const blogTabRank = findPostRank(blogTabKeywordLinks, blogId, targetUrl);

    const titleIndexedLinks = effectiveTitleRes.ok ? extractNaverBlogLinks(effectiveTitleRes.html) : [];
    const indexedRank = findPostRank(titleIndexedLinks, blogId, targetUrl, { exactOnly: Boolean(targetUrl) });
    const isIndexed = indexedRank !== null || mobileParsed.info.exposed || pcParsed.info.exposed || blogTabRank !== null;

    // 통합검색 종합 지표
    const mobileExposed = mobileParsed.info.exposed;
    const pcExposed = pcParsed.info.exposed;
    const unifiedExposed = mobileExposed || pcExposed;
    const detectedRank = mobileParsed.info.rank ?? pcParsed.info.rank;

    const hasAiBriefing = mobileParsed.info.hasAiBriefing || pcParsed.info.hasAiBriefing;
    const hasSmartBlock = mobileParsed.info.hasSmartBlock || pcParsed.info.hasSmartBlock;
    const serpBlocks =
      mobileParsed.info.serpBlocks.length > 0 ? mobileParsed.info.serpBlocks : pcParsed.info.serpBlocks;

    const detectedSection =
      mobileParsed.info.sectionName ||
      pcParsed.info.sectionName ||
      (blogTabRank !== null ? '블로그 탭 전용 (통합검색 미노출)' : serpBlocks[0] || '모바일 통합검색');

    // 3단계: 정밀 융합 판정 (통합검색 실노출 최우선 + 차단/오류 오진 방지)
    let rankStatus: DetailedRankResult['rankStatus'] = 'smartblock_miss';
    let rankText = '통검 미노출';
    let statusBadge = '색인 정상 / 통검 미노출';
    let diagnosticNote = '';

    const allUnifiedFailed = !mobileParsed.info.fetchOk && !pcParsed.info.fetchOk;
    const allFailed = allUnifiedFailed && !effectiveTitleRes.ok;

    if (unifiedExposed && detectedRank !== null) {
      const deviceNotes: string[] = [];
      if (mobileExposed && mobileParsed.info.rank !== null) {
        deviceNotes.push(
          `모바일 통검 ${mobileParsed.info.rank}위(${mobileParsed.info.sectionName || '통합검색'})`
        );
      } else if (mobileParsed.info.fetchOk) {
        deviceNotes.push('모바일 통검 미노출');
      }
      if (pcExposed && pcParsed.info.rank !== null) {
        deviceNotes.push(`PC 통검 ${pcParsed.info.rank}위(${pcParsed.info.sectionName || '통합검색'})`);
      } else if (pcParsed.info.fetchOk) {
        deviceNotes.push('PC 통검 미노출');
      }
      const deviceSummary = deviceNotes.join(' · ');

      if (detectedRank === 1) {
        rankStatus = 'rank1';
        rankText = '🥇 통검 1위';
        statusBadge = '통합검색 최상단 1위';
        diagnosticNote = `실제 통합검색 최상단 1위 노출 확인! (${deviceSummary})`;
      } else if (detectedRank <= 5) {
        rankStatus = 'rank2_5';
        rankText = `🏆 통검 ${detectedRank}위`;
        statusBadge = '통합검색 1페이지 상위';
        diagnosticNote = `실제 통합검색 1페이지 상위에 정상 노출 중입니다. (${deviceSummary})`;
      } else {
        rankStatus = 'rank6_30';
        rankText = `✅ 통검 ${detectedRank}위`;
        statusBadge = '통합검색 1페이지 노출';
        diagnosticNote = `실제 통합검색 1페이지에 노출 중입니다. (${deviceSummary})`;
      }
    } else if (allFailed) {
      rankStatus = 'check_failed';
      rankText = '재확인 필요';
      statusBadge = '네이버 응답 지연';
      diagnosticNote =
        '네이버 검색 서버 응답 지연 또는 일시 제한으로 확인하지 못했습니다. 잠시 후 새로고침 버튼을 눌러 재진단하세요.';
    } else if (blogTabRank !== null) {
      rankStatus = 'smartblock_miss';
      rankText = `블로그탭 ${blogTabRank}위`;
      statusBadge = '통검 미노출 · 블로그탭만';
      const serpHint = hasAiBriefing
        ? ' (현재 통합검색 상단에 AI 브리핑·스마트블록이 배치된 키워드입니다.)'
        : hasSmartBlock
        ? ' (현재 통합검색 스마트블록 경쟁에서 밀린 상태입니다.)'
        : '';
      diagnosticNote = `블로그 탭에는 ${blogTabRank}위로 노출되지만, 실제 모바일·PC 통합검색 1페이지에는 노출되지 않았습니다.${serpHint}`;
    } else if (isIndexed) {
      rankStatus = 'smartblock_miss';
      rankText = '통검 미노출';
      statusBadge = '색인 정상 / 통검 미노출';
      diagnosticNote =
        '글 제목 전체 검색 시 색인은 정상이나, 해당 키워드의 통합검색 1페이지 및 블로그탭 상위에는 미반영 상태입니다.';
    } else if (!effectiveTitleRes.ok || effectiveTitleRes.blocked) {
      rankStatus = 'check_failed';
      rankText = '재확인 필요';
      statusBadge = '색인 확인 지연';
      diagnosticNote =
        '네이버 색인 확인 응답이 지연되어 누락 여부를 확정하지 못했습니다. 잠시 후 다시 시도해주세요.';
    } else {
      rankStatus = 'total_missing';
      rankText = '완전 누락';
      statusBadge = '네이버 미색인';
      diagnosticNote =
        '글 제목 전체로 검색해도 네이버 블로그탭에 나오지 않는 완전 누락(미색인/저품질/수집지연) 상태입니다.';
    }

    // 4단계(옵션): 실제 통합검색 상위 1~3위 경쟁글 실본문 병렬 스펙 수집
    let competitors: CompetitorSpec[] | undefined;
    let competitorAvg: DetailedRankResult['competitorAvg'] = null;

    const topSourceLinks =
      mobileParsed.allBlogLinks.length > 0
        ? mobileParsed.allBlogLinks
        : pcParsed.allBlogLinks.length > 0
        ? pcParsed.allBlogLinks
        : blogTabKeywordLinks;

    if (compareTop && topSourceLinks.length > 0) {
      const top3Links = topSourceLinks.slice(0, 3);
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
      unifiedExposed,
      mobileUnifiedExposed: mobileExposed,
      mobileUnifiedRank: mobileParsed.info.rank,
      mobileUnifiedSection: mobileParsed.info.sectionName,
      pcUnifiedExposed: pcExposed,
      pcUnifiedRank: pcParsed.info.rank,
      pcUnifiedSection: pcParsed.info.sectionName,
      blogTabRank,
      hasAiBriefing,
      hasSmartBlock,
      serpBlocks,
      detectedRank,
      rankStatus,
      rankText,
      statusBadge,
      diagnosticNote,
      detectedSection,
      topLinksCount: topSourceLinks.length,
      naverUnifiedMobileUrl,
      naverUnifiedPcUrl,
      naverBlogKeywordUrl,
      naverBlogSearchUrl,
      naverSmartblockSearchUrl: naverUnifiedMobileUrl,
      naverSearchUrl: naverUnifiedMobileUrl,
      competitors,
      competitorAvg,
    };

    return new Response(
      JSON.stringify({
        success: true,
        data: result,
      }),
      { status: 200, headers: allFailed ? baseCorsHeaders : okCorsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '알 수 없는 진단 오류';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: baseCorsHeaders,
    });
  }
}
