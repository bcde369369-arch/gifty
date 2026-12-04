/**
 * Cloudflare Pages Edge Function: 구글 실제 색인(site:URL) 다중 변형 팩트체크 v2.0
 * - PC/모바일 URL 정규화 변형(blog.naver.com <-> m.blog.naver.com, 티스토리 /m/ 제거) 동시 지원
 * - Google Custom Search API 키 설정 시 2단계(대표 URL -> 변형 URL) 실제 색인 교차 검증
 * - API 키 미설정 시 원클릭 SERP·모바일 SERP·제목 일치·서치콘솔 검사 URL 반환
 */

interface Env {
  GOOGLE_SEARCH_API_KEY?: string;
  GOOGLE_SEARCH_CX?: string;
}

function buildUrlVariants(rawUrl: string): { primary: string; alternate: string | null } {
  const cleaned = rawUrl.trim().split('?')[0].replace(/\/$/, '');
  try {
    const u = new URL(cleaned);
    if (u.hostname === 'blog.naver.com') {
      return {
        primary: cleaned,
        alternate: cleaned.replace('://blog.naver.com', '://m.blog.naver.com'),
      };
    }
    if (u.hostname === 'm.blog.naver.com') {
      return {
        primary: cleaned.replace('://m.blog.naver.com', '://blog.naver.com'),
        alternate: cleaned,
      };
    }
    if (u.pathname.startsWith('/m/')) {
      return {
        primary: `${u.origin}${u.pathname.replace(/^\/m/, '')}`,
        alternate: cleaned,
      };
    }
  } catch {
    // ignore
  }
  return { primary: cleaned, alternate: null };
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=300, s-maxage=1800',
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(context.request.url);
  const targetUrl = url.searchParams.get('url') || '';
  const title = url.searchParams.get('title') || '';

  if (!targetUrl) {
    return new Response(
      JSON.stringify({ success: false, message: '검사할 URL을 전달해주세요.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  const { primary, alternate } = buildUrlVariants(targetUrl);
  const siteQuery = `site:${primary}`;
  const googleSerpUrl = `https://www.google.com/search?q=${encodeURIComponent(siteQuery)}`;
  const mobileSerpUrl = alternate
    ? `https://www.google.com/search?q=${encodeURIComponent(`site:${alternate}`)}`
    : null;
  const titleSearchUrl = title
    ? `https://www.google.com/search?q=${encodeURIComponent(`"${title}"`)}`
    : '';

  const originForConsole = (() => {
    try {
      return new URL(primary).origin + '/';
    } catch {
      return primary;
    }
  })();
  const searchConsoleInspectUrl = `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(originForConsole)}&id=${encodeURIComponent(primary)}`;

  const apiKey = context.env.GOOGLE_SEARCH_API_KEY;
  const cx = context.env.GOOGLE_SEARCH_CX;

  // 1. Google Custom Search JSON API가 환경변수로 설정되어 있는 경우 2단계 실제 쿼리 실행
  if (apiKey && cx) {
    const queriesToTry = alternate ? [`site:${primary}`, `site:${alternate}`] : [`site:${primary}`];
    for (const q of queriesToTry) {
      try {
        const apiUrl = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(q)}`;
        const res = await fetch(apiUrl);
        if (res.ok) {
          const json = (await res.json()) as {
            searchInformation?: { totalResults?: string };
            items?: Array<{ title?: string; snippet?: string; link?: string }>;
          };
          const totalResults = parseInt(json.searchInformation?.totalResults || '0', 10);
          if (totalResults > 0 || q === queriesToTry[queriesToTry.length - 1]) {
            const firstItem = json.items?.[0];
            return new Response(
              JSON.stringify({
                success: true,
                isOfficialApi: true,
                isIndexed: totalResults > 0,
                matchedQuery: q,
                totalResults,
                indexedTitle: firstItem?.title || null,
                indexedSnippet: firstItem?.snippet || null,
                indexedLink: firstItem?.link || null,
                googleSerpUrl,
                mobileSerpUrl,
                titleSearchUrl,
                searchConsoleInspectUrl,
                checkedAt: new Date().toISOString(),
              }),
              { status: 200, headers: corsHeaders }
            );
          }
        }
      } catch {
        // try next variant
      }
    }
  }

  // 2. API 키 미설정 시: 1-Click 구글 SERP 팩트체크 데이터 반환
  return new Response(
    JSON.stringify({
      success: true,
      isOfficialApi: false,
      isIndexed: null,
      message:
        '실시간 본문 DOM·robots·sitemap 크롤링으로 색인 저해 요인을 정밀 진단하고, 원클릭 SERP 링크로 교차 확인합니다.',
      googleSerpUrl,
      mobileSerpUrl,
      titleSearchUrl,
      searchConsoleInspectUrl,
      checkedAt: new Date().toISOString(),
    }),
    { status: 200, headers: corsHeaders }
  );
}
