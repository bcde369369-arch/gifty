/**
 * Cloudflare Pages Edge Function: 네이버 블로그 RSS + 100편 확장 글목록 실시간 프록시
 * - 기본 50편: 네이버 공식 RSS(rss.blog.naver.com) 실시간 수집
 * - 51~100편: 네이버 공개 글목록 API(PostTitleListAsync.naver) 병렬 페이지네이션 결합
 */

interface Env {}

interface NaverExtraPost {
  logNo: string;
  title: string;
  link: string;
  pubDate: string;
}

function normalizeNaverDate(rawDate: string): string {
  const clean = (rawDate || '').trim();
  const ymd = clean.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
  if (ymd) {
    return `${ymd[1]}.${ymd[2].padStart(2, '0')}.${ymd[3].padStart(2, '0')}`;
  }
  // "3시간 전", "15분 전" 등 상대 시간은 오늘 날짜(KST)로 정규화
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}.${String(now.getUTCDate()).padStart(2, '0')}`;
}

async function fetchNaverPostListPages(cleanId: string, maxPosts: number): Promise<NaverExtraPost[]> {
  const pagesNeeded = Math.min(4, Math.ceil(maxPosts / 30));
  const pages = Array.from({ length: pagesNeeded }, (_, idx) => idx + 1);

  const pageResults = await Promise.all(
    pages.map(async (page) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const listUrl = `https://blog.naver.com/PostTitleListAsync.naver?blogId=${encodeURIComponent(
          cleanId
        )}&viewdate=&currentPage=${page}&categoryNo=&parentCategoryNo=&countPerPage=30`;
        const res = await fetch(listUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Referer: `https://blog.naver.com/${cleanId}`,
            Accept: 'application/json, text/plain, */*',
          },
        });
        clearTimeout(timer);
        if (!res.ok) return [] as NaverExtraPost[];

        const text = await res.text();
        // 네이버 응답에 가끔 비표준 이스케이프(\')가 섞이므로 안전 정제 후 파싱
        const safeJsonText = text.replace(/\\'/g, "'");
        const parsed = JSON.parse(safeJsonText) as {
          postList?: Array<{ logNo?: string; title?: string; addDate?: string }>;
        };
        const list = parsed?.postList || [];
        return list
          .filter((item) => item.logNo)
          .map((item) => {
            const logNo = String(item.logNo);
            let title = String(item.title || '');
            try {
              title = decodeURIComponent(title.replace(/\+/g, ' '));
            } catch {
              title = title.replace(/\+/g, ' ');
            }
            return {
              logNo,
              title: title.trim() || `포스팅 ${logNo}`,
              link: `https://blog.naver.com/${cleanId}/${logNo}`,
              pubDate: normalizeNaverDate(String(item.addDate || '')),
            };
          });
      } catch {
        return [] as NaverExtraPost[];
      }
    })
  );

  const seen = new Set<string>();
  const merged: NaverExtraPost[] = [];
  for (const list of pageResults) {
    for (const item of list) {
      if (!seen.has(item.logNo)) {
        seen.add(item.logNo);
        merged.push(item);
      }
      if (merged.length >= maxPosts) return merged;
    }
  }
  return merged;
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=60, s-maxage=300',
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(context.request.url);
  const rawId = url.searchParams.get('blogId') || '';
  const cleanId = rawId.replace(/[^a-zA-Z0-9_-]/g, '').trim();
  const limitParam = parseInt(url.searchParams.get('limit') || '50', 10);
  const limit = Math.min(100, Math.max(10, Number.isNaN(limitParam) ? 50 : limitParam));

  if (!cleanId) {
    return new Response(
      JSON.stringify({ success: false, message: '유효한 네이버 블로그 ID를 입력해주세요.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    // 1. 네이버 공식 RSS 피드 + 모바일 프로필 + (50편 초과 시) 글목록 페이지네이션 병렬 요청
    const rssPromise = fetch(`https://rss.blog.naver.com/${cleanId}.xml`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/xml, text/xml, */*',
      },
    })
      .then(async (r) => (r.ok ? await r.text() : null))
      .catch(() => null);

    const mobilePromise = fetch(`https://m.blog.naver.com/${cleanId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    })
      .then(async (r) => (r.ok ? await r.text() : null))
      .catch(() => null);

    const extraListPromise =
      limit > 50 ? fetchNaverPostListPages(cleanId, limit) : Promise.resolve([] as NaverExtraPost[]);

    const [xml, html, extraPosts] = await Promise.all([rssPromise, mobilePromise, extraListPromise]);

    if (!xml && !html && extraPosts.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: '네이버 블로그를 찾을 수 없거나 비공개 상태입니다.' }),
        { status: 404, headers: corsHeaders }
      );
    }

    // 모바일 프로필 파싱 (실제 닉네임, 블로그명, 숫자 blogNo, 이웃수, 방문자수)
    let nickname = cleanId;
    let blogTitle = cleanId;
    let blogNo = '';
    let neighborCount = 0;
    let totalVisitors = 0;
    let todayVisitors = 0;

    if (html) {
      const nickMatch =
        html.match(/"nickName"\s*:\s*"([^"]+)"/) ||
        html.match(/<meta property="og:title" content="([^"]+)"/);
      if (nickMatch) nickname = nickMatch[1];

      const blogNameMatch = html.match(/"blogName"\s*:\s*"([^"]+)"/);
      if (blogNameMatch) blogTitle = blogNameMatch[1];

      const blogNoMatch =
        html.match(/"blogNo"\s*:\s*"?(\d{4,15})"?/) ||
        html.match(/blogNo\s*=\s*['"]?(\d{4,15})['"]?/) ||
        html.match(/gsBlogNo\s*=\s*['"]?(\d{4,15})['"]?/) ||
        html.match(/blogNo=(\d{4,15})/);
      if (blogNoMatch) blogNo = blogNoMatch[1];

      const countMatch =
        html.match(/"subscriberCount"\s*:\s*([0-9]+)/) ||
        html.match(/이웃\s*<em>([0-9,]+)<\/em>/);
      if (countMatch) neighborCount = parseInt(countMatch[1].replace(/,/g, ''), 10) || 0;

      const totalMatch = html.match(/전체\s*<em>([0-9,]+)<\/em>/);
      if (totalMatch) totalVisitors = parseInt(totalMatch[1].replace(/,/g, ''), 10) || 0;

      const todayMatch = html.match(/오늘\s*<em>([0-9,]+)<\/em>/);
      if (todayMatch) todayVisitors = parseInt(todayMatch[1].replace(/,/g, ''), 10) || 0;
    }

    // RSS에서 최근 글 logNo + 제목 + 발행일 추출 (최대 50개 — 기간 연동 정밀 스캔용)
    const recentLogNos: string[] = [];
    const recentPosts: NaverExtraPost[] = [];
    const seenPostIds = new Set<string>();

    if (xml) {
      const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
      for (const item of itemMatches) {
        const linkMatch = item.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
        const link = linkMatch ? linkMatch[1].trim() : '';
        const m = link.match(/\/(\d{8,15})(?:[/?#]|$)/) || link.match(/logNo=(\d{8,15})/);
        if (m && m[1] && !seenPostIds.has(m[1])) {
          seenPostIds.add(m[1]);
          if (recentLogNos.length < 30) recentLogNos.push(m[1]);

          const titleMatch = item.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          const rawTitle = (titleMatch ? titleMatch[1] : '')
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
            .replace(/<[^>]+>/g, '')
            .trim();
          const pubMatch = item.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
          let pubDateStr = '';
          if (pubMatch && pubMatch[1]) {
            const parsedDate = new Date(pubMatch[1].trim());
            if (!isNaN(parsedDate.getTime())) {
              const kst = new Date(parsedDate.getTime() + 9 * 60 * 60 * 1000);
              pubDateStr = `${kst.getUTCFullYear()}.${String(kst.getUTCMonth() + 1).padStart(2, '0')}.${String(kst.getUTCDate()).padStart(2, '0')}`;
            }
          }
          recentPosts.push({
            logNo: m[1],
            title: rawTitle || `포스팅 ${m[1]}`,
            link: `https://blog.naver.com/${cleanId}/${m[1]}`,
            pubDate: pubDateStr,
          });
        }
        if (recentPosts.length >= 50) break;
      }
    }

    // 50편 초과 extraPosts가 있으면 중복 제외하고 recentPosts에 병합
    for (const ep of extraPosts) {
      if (!seenPostIds.has(ep.logNo)) {
        seenPostIds.add(ep.logNo);
        recentPosts.push(ep);
        if (recentLogNos.length < 30) recentLogNos.push(ep.logNo);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          blogId: cleanId,
          blogNo,
          nickname,
          blogTitle,
          neighborCount,
          totalVisitors,
          todayVisitors,
          recentLogNos,
          recentPosts,
          xml: xml || '',
          extraPosts,
        },
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '서버 오류';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}
