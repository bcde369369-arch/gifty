/**
 * Cloudflare Pages Edge Function: 구글 누락점검 지능형 v2.0 초정밀 DOM & 색인 저해 6중 크롤링 엔진
 * - 네이버 블로그 PC 주소(blog.naver.com/id/logNo) -> 모바일 실본문(m.blog.naver.com) 자동 변환 크롤링
 * - HTTP 응답코드, 리다이렉트, 실제 TTFB(ms), X-Robots-Tag 헤더, HTML meta robots 동시 검증
 * - robots.txt 실제 차단 여부 & sitemap.xml 실제 등재 여부 교차 검증
 * - Soft 404 (삭제·비공개·권한없음) 자동 탐지
 * - JSON-LD 구조화 데이터(BlogPosting/Article/FAQPage 등) & 권위 외부 출처 도메인 판별
 */

interface Env {}

const AUTHORITY_DOMAINS = [
  '.go.kr',
  '.ac.kr',
  '.or.kr',
  '.gov',
  '.edu',
  'wikipedia.org',
  'namu.wiki',
  'developers.google.com',
  'support.google.com',
  'searchadvisor.naver.com',
  'terms.naver.com',
  'law.go.kr',
  'kostat.go.kr',
  'kdca.go.kr',
  'bbc.com',
  'nytimes.com',
  'reuters.com',
  'yna.co.kr',
  'hani.co.kr',
  'chosun.com',
  'joongang.co.kr',
  'donga.com',
  'mk.co.kr',
  'hankyung.com',
  'etnews.com',
  'zdnet.co.kr',
];

/** 네이버 블로그 PC URL을 실제 본문이 담긴 모바일 URL로 자동 변환 */
function normalizeCrawlTarget(rawUrl: string): { fetchUrl: string; isNaverConverted: boolean } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'blog.naver.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      // 1) /blogId/logNo 형태
      if (parts.length >= 2 && /^\d+$/.test(parts[1])) {
        return {
          fetchUrl: `https://m.blog.naver.com/${parts[0]}/${parts[1]}`,
          isNaverConverted: true,
        };
      }
      // 2) /PostView.naver?blogId=...&logNo=... 형태
      const blogId = parsed.searchParams.get('blogId');
      const logNo = parsed.searchParams.get('logNo');
      if (blogId && logNo) {
        return {
          fetchUrl: `https://m.blog.naver.com/${blogId}/${logNo}`,
          isNaverConverted: true,
        };
      }
    }
  } catch {
    // ignore
  }
  return { fetchUrl: rawUrl, isNaverConverted: false };
}

/** robots.txt에서 Googlebot / * 대상 Disallow 규칙 실제 매칭 */
async function checkRobotsTxt(targetUrl: string): Promise<{
  checked: boolean;
  isBlocked: boolean;
  matchedRule: string | null;
}> {
  try {
    const parsed = new URL(targetUrl);
    const robotsUrl = `${parsed.origin}/robots.txt`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(robotsUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' },
    });
    clearTimeout(timer);
    if (!res.ok) return { checked: false, isBlocked: false, matchedRule: null };

    const text = await res.text();
    const lines = text.split(/\r?\n/);
    let currentAgent = '';
    const googleRules: { type: 'allow' | 'disallow'; path: string }[] = [];
    const starRules: { type: 'allow' | 'disallow'; path: string }[] = [];

    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const [keyRaw, ...rest] = line.split(':');
      const key = keyRaw.trim().toLowerCase();
      const val = rest.join(':').trim();
      if (key === 'user-agent') {
        currentAgent = val.toLowerCase();
      } else if ((key === 'disallow' || key === 'allow') && val) {
        const entry = { type: key as 'allow' | 'disallow', path: val };
        if (currentAgent === 'googlebot') googleRules.push(entry);
        else if (currentAgent === '*') starRules.push(entry);
      }
    }

    const activeRules = googleRules.length > 0 ? googleRules : starRules;
    const targetPath = parsed.pathname + parsed.search;

    // 가장 긴 매칭 규칙 우선 (구글 robots.txt 표준)
    let bestMatch: { type: 'allow' | 'disallow'; path: string } | null = null;
    for (const rule of activeRules) {
      const prefix = rule.path.replace(/\*.*$/, '');
      if (prefix && targetPath.startsWith(prefix)) {
        if (!bestMatch || rule.path.length > bestMatch.path.length) {
          bestMatch = rule;
        }
      }
    }

    return {
      checked: true,
      isBlocked: bestMatch?.type === 'disallow',
      matchedRule: bestMatch ? `${bestMatch.type}: ${bestMatch.path}` : null,
    };
  } catch {
    return { checked: false, isBlocked: false, matchedRule: null };
  }
}

/** sitemap.xml 실제 등재 여부 검사 */
async function checkSitemapPresence(targetUrl: string): Promise<{
  checked: boolean;
  inSitemap: boolean | null;
  sitemapUrl: string;
}> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { checked: false, inSitemap: null, sitemapUrl: '' };
  }

  // 네이버 블로그는 도메인 단위 sitemap.xml 미제공 (RSS 기반)
  if (parsed.hostname.includes('blog.naver.com')) {
    return {
      checked: false,
      inSitemap: null,
      sitemapUrl: `${parsed.origin}/sitemap.xml`,
    };
  }

  const sitemapUrl = `${parsed.origin}/sitemap.xml`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2400);
    const res = await fetch(sitemapUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' },
    });
    clearTimeout(timer);
    if (!res.ok) return { checked: false, inSitemap: null, sitemapUrl };

    const xml = await res.text();
    const normalizedPath = decodeURIComponent(parsed.pathname).replace(/\/$/, '');
    const decodedXml = (() => {
      try {
        return decodeURIComponent(xml);
      } catch {
        return xml;
      }
    })();

    const isDirectHit =
      xml.includes(targetUrl) ||
      (normalizedPath.length > 1 &&
        (xml.includes(normalizedPath) || decodedXml.includes(normalizedPath)));

    // 사이트맵 인덱스(<sitemapindex>)인 경우 하위 사이트맵 존재 표시만 하되 미확정 처리
    const isSitemapIndex = /<sitemapindex/i.test(xml);
    return {
      checked: true,
      inSitemap: isDirectHit ? true : isSitemapIndex ? null : false,
      sitemapUrl,
    };
  } catch {
    return { checked: false, inSitemap: null, sitemapUrl };
  }
}

/** HTML에서 네이버 본문 영역 우선 추출 (없으면 전체 body에서 nav/footer 제거) */
function extractMainBodyHtml(html: string, isNaver: boolean): string {
  if (isNaver) {
    const seMatch =
      html.match(/<div[^>]+class=["'][^"']*se-main-container[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<(?:div|section)[^>]+class=["'][^"']*(?:post_btn|wrap_postcomment|post_tag|section_t1)/i) ||
      html.match(/<div[^>]+class=["'][^"']*se-main-container[^"']*["'][^>]*>([\s\S]{200,})/i) ||
      html.match(/<div[^>]+id=["']postViewArea["'][^>]*>([\s\S]{200,})/i);
    if (seMatch && seMatch[1]) {
      return seMatch[1];
    }
  }

  const articleMatch = html.match(/<article[^>]*>([\s\S]{200,}?)<\/article>/i);
  if (articleMatch && articleMatch[1]) return articleMatch[1];

  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, ' ')
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ');
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=120, s-maxage=600',
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(context.request.url);
  const targetUrl = url.searchParams.get('url') || '';

  if (!targetUrl || !targetUrl.startsWith('http')) {
    return new Response(
      JSON.stringify({ success: false, message: '올바른 포스팅 URL을 입력해주세요.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const { fetchUrl, isNaverConverted } = normalizeCrawlTarget(targetUrl);
    const isNaver = fetchUrl.includes('blog.naver.com');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const startedAt = Date.now();

    // 실제 HTML + robots.txt + sitemap.xml 병렬 실측
    const [res, robotsTxt, sitemap] = await Promise.all([
      fetch(fetchUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
        },
      }),
      checkRobotsTxt(targetUrl),
      checkSitemapPresence(targetUrl),
    ]);
    const ttfbMs = Date.now() - startedAt;
    clearTimeout(timeout);

    const httpStatus = res.status;
    const finalUrl = res.url || fetchUrl;
    const redirected = res.redirected;
    const xRobotsTag = (res.headers.get('x-robots-tag') || '').trim();
    const xRobotsNoIndex = xRobotsTag.toLowerCase().includes('noindex');

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            url: targetUrl,
            crawledUrl: fetchUrl,
            finalUrl,
            httpStatus,
            redirected,
            ttfbMs,
            htmlBytes: 0,
            isNaverConverted,
            title: '',
            metaDescription: '',
            canonical: { hasCanonical: false, canonicalUrl: '', isCanonicalSelf: false },
            isNoIndex: xRobotsNoIndex || httpStatus === 404 || httpStatus === 410,
            xRobotsTag,
            xRobotsNoIndex,
            robotsTxt,
            sitemap,
            isSoft404: httpStatus === 404 || httpStatus === 410,
            jsonLd: { hasSchema: false, types: [] },
            charCount: { withSpaces: 0, withoutSpaces: 0, isThinContent: true, status: 'danger' },
            headings: {
              h1Count: 0,
              h2Count: 0,
              h3Count: 0,
              hasH1: false,
              isH1Single: false,
              hasSubheadings: false,
              h2List: [],
              h3List: [],
            },
            images: { totalImages: 0, missingAltCount: 0, altCoverageRate: 100, missingAltSampleImages: [] },
            links: { internalLinksCount: 0, externalLinksCount: 0, hasOutboundReference: false, hasAuthoritySource: false },
            social: { hasOgTitle: false, hasOgImage: false, ogImageUrl: null },
          },
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    const html = await res.text();
    const htmlBytes = html.length;

    // 1. Title & Meta Description
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/<\/?[^>]+(>|$)/g, '').replace(/\s+/g, ' ').trim() : '';

    const descMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) ||
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i);
    const metaDescription = descMatch ? descMatch[1].trim() : '';

    // 2. Canonical URL 검사 (PC/모바일 정규화 + 티스토리 /m/ 충돌 감지)
    const canonicalMatch =
      html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i) ||
      html.match(/<link[^>]+href=["']([^"']*)["'][^>]+rel=["']canonical["']/i);
    const canonicalUrl = canonicalMatch ? canonicalMatch[1].trim() : '';
    const hasCanonical = Boolean(canonicalUrl);

    const normalizeForCanonical = (u: string) =>
      u
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .replace(/^m\.blog\.naver\.com/i, 'blog.naver.com')
        .split('?')[0]
        .replace(/\/$/, '')
        .toLowerCase();

    const isCanonicalSelf =
      hasCanonical &&
      (normalizeForCanonical(canonicalUrl) === normalizeForCanonical(targetUrl) ||
        normalizeForCanonical(canonicalUrl) === normalizeForCanonical(finalUrl));

    // 3. Robots Meta (robots + googlebot 동시 검사) & X-Robots-Tag
    const robotsMatches = html.match(/<meta[^>]+name=["'](?:robots|googlebot)["'][^>]*>/gi) || [];
    const robotsMetaJoined = robotsMatches
      .map((tag) => {
        const m = tag.match(/content=["']([^"']*)["']/i);
        return m ? m[1] : '';
      })
      .join(', ')
      .toLowerCase();
    const isMetaNoIndex = robotsMetaJoined.includes('noindex');
    const isNoIndex = isMetaNoIndex || xRobotsNoIndex;

    // 4. JSON-LD 구조화 데이터 파싱
    const jsonLdMatches =
      html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    const schemaTypes = new Set<string>();
    for (const block of jsonLdMatches) {
      const inner = block.replace(/<script[^>]*>|<\/script>/gi, '').trim();
      const typeMatches = inner.match(/"@type"\s*:\s*"([^"]+)"/g) || [];
      for (const tm of typeMatches) {
        const val = tm.match(/"@type"\s*:\s*"([^"]+)"/);
        if (val && val[1]) schemaTypes.add(val[1]);
      }
    }

    // 5. 본문 영역 추출 + 헤딩(H1~H3 + 네이버 스마트에디터 소제목/인용구) 파싱
    const mainBodyHtml = extractMainBodyHtml(html, isNaver);

    const h1Matches = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/gi) || [];
    const h2Matches = mainBodyHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/gi) || [];
    const h3Matches = mainBodyHtml.match(/<h3[^>]*>([\s\S]*?)<\/h3>/gi) || [];

    // 네이버 스마트에디터 소제목(se-section-quotation / se-ff- / se-fs24~34) 보정 인식
    const naverSubheadingMatches = isNaver
      ? mainBodyHtml.match(/<(?:p|span)[^>]+class=["'][^"']*(?:se-fs-fs2[48]|se-fs-fs3[048]|se-quote)[^"']*["'][^>]*>([\s\S]*?)<\/(?:p|span)>/gi) || []
      : [];

    const h1Count = h1Matches.length;
    const h2ListRaw = h2Matches
      .map((m) => m.replace(/<\/?[^>]+(>|$)/g, '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length >= 2 && t.length <= 80);
    const naverSubList = naverSubheadingMatches
      .map((m) => m.replace(/<\/?[^>]+(>|$)/g, '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length >= 3 && t.length <= 70);

    const mergedH2List = h2ListRaw.length > 0 ? h2ListRaw : Array.from(new Set(naverSubList));
    const h2Count = mergedH2List.length;
    const h3List = h3Matches
      .map((m) => m.replace(/<\/?[^>]+(>|$)/g, '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length >= 2 && t.length <= 80);
    const h3Count = h3List.length;

    // 6. 이미지 및 Alt 속성 전수 조사 (본문 기준)
    const imgMatches = mainBodyHtml.match(/<img[^>]+>/gi) || [];
    let totalImages = 0;
    let missingAltCount = 0;
    const missingAltSampleImages: string[] = [];

    for (const imgTag of imgMatches) {
      const srcMatch = imgTag.match(/(?:data-lazy-src|src)=["']([^"']*)["']/i);
      const src = srcMatch ? srcMatch[1] : '';
      // 트래킹 픽셀 / 아이콘 / 1x1 더미 제외
      if (!src || src.startsWith('data:image/svg') || /spacer|pixel|icon_|btn_|blank\./i.test(src)) {
        continue;
      }
      totalImages++;
      const altMatch = imgTag.match(/alt=["']([^"']*)["']/i);
      const altValue = altMatch ? altMatch[1].trim() : '';
      if (!altValue) {
        missingAltCount++;
        if (missingAltSampleImages.length < 3) {
          const fileName = src.split('/').pop()?.split('?')[0] || src.slice(0, 30);
          missingAltSampleImages.push(fileName);
        }
      }
    }

    // 7. 순수 본문 텍스트 및 글자수 파싱
    const cleanBody = mainBodyHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ');
    const plainText = cleanBody
      .replace(/<\/?[^>]+(>|$)/g, ' ')
      .replace(/&nbsp;|&#x20;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const charCountWithSpaces = plainText.length;
    const charCountNoSpaces = plainText.replace(/\s/g, '').length;

    // 8. Soft 404 판정 (200 OK지만 삭제/비공개/오류 페이지인 경우)
    const soft404Patterns =
      /삭제되었거나\s*존재하지\s*않는|존재하지\s*않는\s*게시물|비공개\s*글입니다|접근\s*권한이\s*없습니다|페이지를\s*찾을\s*수\s*없습니다|page\s*not\s*found|404\s*error/i;
    const isSoft404 =
      (charCountWithSpaces < 450 && soft404Patterns.test(`${title} ${plainText}`)) ||
      (charCountWithSpaces < 120 && !title);

    // 9. 내부/외부 링크 및 권위 출처 분석
    const linkMatches = mainBodyHtml.match(/<a[^>]+href=["']([^"']+)["'][^>]*>/gi) || [];
    let internalLinksCount = 0;
    let externalLinksCount = 0;
    let hasAuthoritySource = false;
    const currentDomain = new URL(targetUrl).hostname.replace(/^m\./, '');

    for (const linkTag of linkMatches) {
      const hrefMatch = linkTag.match(/href=["']([^"']+)["']/i);
      if (hrefMatch && hrefMatch[1]) {
        const href = hrefMatch[1];
        if (href.startsWith('#') || href.startsWith('javascript:')) continue;
        if (href.startsWith('/') || href.includes(currentDomain)) {
          internalLinksCount++;
        } else if (href.startsWith('http')) {
          externalLinksCount++;
          const lowerHref = href.toLowerCase();
          if (AUTHORITY_DOMAINS.some((authDom) => lowerHref.includes(authDom))) {
            hasAuthoritySource = true;
          }
        }
      }
    }

    // 10. OpenGraph & 소셜 태그
    const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i);
    const ogImageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i);

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          url: targetUrl,
          crawledUrl: fetchUrl,
          finalUrl,
          httpStatus,
          redirected,
          ttfbMs,
          htmlBytes,
          isNaverConverted,
          title,
          metaDescription,
          canonical: {
            hasCanonical,
            canonicalUrl,
            isCanonicalSelf,
          },
          isNoIndex,
          xRobotsTag,
          xRobotsNoIndex,
          robotsTxt,
          sitemap,
          isSoft404,
          jsonLd: {
            hasSchema: schemaTypes.size > 0,
            types: Array.from(schemaTypes).slice(0, 5),
          },
          charCount: {
            withSpaces: charCountWithSpaces,
            withoutSpaces: charCountNoSpaces,
            isThinContent: charCountWithSpaces < 600,
            status:
              charCountWithSpaces >= 1200
                ? 'good'
                : charCountWithSpaces >= 700
                ? 'warning'
                : 'danger',
          },
          headings: {
            h1Count,
            h2Count,
            h3Count,
            hasH1: h1Count >= 1,
            isH1Single: h1Count === 1,
            hasSubheadings: h2Count + h3Count >= 2,
            h2List: mergedH2List.slice(0, 6),
            h3List: h3List.slice(0, 6),
          },
          images: {
            totalImages,
            missingAltCount,
            altCoverageRate:
              totalImages > 0
                ? Math.round(((totalImages - missingAltCount) / totalImages) * 100)
                : 100,
            missingAltSampleImages,
          },
          links: {
            internalLinksCount,
            externalLinksCount,
            hasOutboundReference: externalLinksCount > 0,
            hasAuthoritySource,
          },
          social: {
            hasOgTitle: Boolean(ogTitleMatch),
            hasOgImage: Boolean(ogImageMatch),
            ogImageUrl: ogImageMatch ? ogImageMatch[1] : null,
          },
        },
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '페이지 크롤링 실패';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}
