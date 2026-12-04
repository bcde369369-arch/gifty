/**
 * Cloudflare Pages Edge Function: 실시간 웹사이트 / 블로그 RSS + Sitemap + WP REST 100편 범용 수집기
 * (네이버 블로그, 티스토리, 워드프레스, 블로그스팟, 독립 도메인 최대 100편 지원)
 */

interface Env {}

interface ExtraFeedPost {
  title: string;
  link: string;
  pubDate: string;
  snippet?: string;
}

function formatIsoToDotDate(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function isLikelyPostUrl(loc: string): boolean {
  const lower = loc.toLowerCase();
  if (/\.(jpg|jpeg|png|gif|webp|svg|pdf|xml|css|js|ico)(\?|$)/i.test(lower)) return false;
  if (/\/(category|tag|tags|author|archive|page|admin|login|search|feed|wp-content|attachment)\//i.test(lower)) {
    return false;
  }
  try {
    const u = new URL(loc);
    return u.pathname.length > 1;
  } catch {
    return false;
  }
}

function parseSitemapUrls(xml: string, maxCount: number): ExtraFeedPost[] {
  const blocks = xml.split(/<url[\s>]/i).slice(1);
  const out: ExtraFeedPost[] = [];
  for (const b of blocks) {
    const locMatch = b.match(/<loc>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/loc>/i);
    const link = locMatch ? locMatch[1].trim() : '';
    if (!link || !isLikelyPostUrl(link)) continue;

    const modMatch = b.match(/<lastmod>([\s\S]*?)<\/lastmod>/i);
    const pubDate = formatIsoToDotDate(modMatch ? modMatch[1].trim() : '');
    let title = '';
    try {
      const seg = new URL(link).pathname.split('/').filter(Boolean).pop() || '';
      title = decodeURIComponent(seg).replace(/[-_]+/g, ' ').trim();
    } catch {
      title = '';
    }
    out.push({
      title: title || `포스팅 ${out.length + 1}`,
      link,
      pubDate,
    });
    if (out.length >= maxCount) break;
  }
  return out;
}

/** WordPress REST API 또는 Sitemap(서브 사이트맵 포함)에서 최대 100편 추가 수집 */
async function fetchExtendedPosts(target: string, limit: number): Promise<ExtraFeedPost[]> {
  if (limit <= 10 || target.includes('blog.naver.com')) return [];
  const results: ExtraFeedPost[] = [];

  // 1. 워드프레스 REST API 시도 (최대 100편 제목·요약·날짜까지 완벽 수집)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const wpRes = await fetch(
      `https://${target}/wp-json/wp/v2/posts?per_page=${Math.min(100, limit)}&_fields=link,title,date,excerpt`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    clearTimeout(timer);
    if (wpRes.ok) {
      const wpJson = (await wpRes.json()) as Array<{
        link?: string;
        title?: { rendered?: string };
        date?: string;
        excerpt?: { rendered?: string };
      }>;
      if (Array.isArray(wpJson) && wpJson.length > 0) {
        return wpJson
          .filter((p) => p.link)
          .slice(0, limit)
          .map((p) => ({
            title: (p.title?.rendered || '').replace(/<\/?[^>]+(>|$)/g, '').trim() || '제목 없음',
            link: String(p.link),
            pubDate: formatIsoToDotDate(p.date),
            snippet: (p.excerpt?.rendered || '').replace(/<\/?[^>]+(>|$)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140),
          }));
      }
    }
  } catch {
    // not wordpress
  }

  // 2. Sitemap.xml (+ sitemapindex 하위 post-sitemap 최대 2개) 파싱
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const smRes = await fetch(`https://${target}/sitemap.xml`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        Accept: 'application/xml, text/xml, */*',
      },
    });
    clearTimeout(timer);
    if (smRes.ok) {
      const smXml = await smRes.text();
      if (/<urlset/i.test(smXml)) {
        return parseSitemapUrls(smXml, limit);
      }
      if (/<sitemapindex/i.test(smXml)) {
        const locs = Array.from(smXml.matchAll(/<loc>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/loc>/gi))
          .map((m) => m[1].trim())
          .filter(Boolean);
        // post-sitemap 우선 정렬
        locs.sort((a, b) => {
          const aPost = /post|entry|article|blog/i.test(a) ? 0 : 1;
          const bPost = /post|entry|article|blog/i.test(b) ? 0 : 1;
          return aPost - bPost;
        });

        const subTargets = locs.slice(0, 2);
        const subXmls = await Promise.all(
          subTargets.map(async (subUrl) => {
            try {
              const c = new AbortController();
              const t = setTimeout(() => c.abort(), 2800);
              const r = await fetch(subUrl, { signal: c.signal });
              clearTimeout(t);
              return r.ok ? await r.text() : '';
            } catch {
              return '';
            }
          })
        );
        for (const subXml of subXmls) {
          if (subXml && /<urlset/i.test(subXml)) {
            results.push(...parseSitemapUrls(subXml, limit - results.length));
          }
          if (results.length >= limit) break;
        }
      }
    }
  } catch {
    // ignore
  }

  return results.slice(0, limit);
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
  const rawTarget =
    url.searchParams.get('target') ||
    url.searchParams.get('url') ||
    url.searchParams.get('domain') ||
    '';
  const limitParam = parseInt(url.searchParams.get('limit') || '50', 10);
  const limit = Math.min(100, Math.max(10, Number.isNaN(limitParam) ? 50 : limitParam));

  let target = rawTarget.trim();

  if (!target) {
    return new Response(
      JSON.stringify({ success: false, message: '유효한 도메인 또는 블로그 주소를 입력해주세요.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // http/https 제거 및 도메인 정규화
  target = target.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();

  const candidateUrls: string[] = [
    `https://${target}/rss.xml`,
    `https://${target}/feed.xml`,
    `https://${target}/feed`,
    `https://${target}/rss`,
    `https://${target}/feed/`,
    `https://${target}/?feed=rss2`,
    `https://${target}/atom.xml`,
    `http://${target}/rss.xml`,
    `http://${target}/rss`,
    `https://${target}/sitemap.xml`,
  ];

  // 블로그스팟은 max-results=100 파라미터 우선 추가
  if (target.includes('blogspot.com')) {
    candidateUrls.unshift(`https://${target}/feeds/posts/default?alt=rss&max-results=${limit}`);
  }

  // 네이버 블로그 ID 단독 입력인 경우
  if (/^[a-zA-Z0-9_-]{3,30}$/.test(target) && !target.includes('.')) {
    candidateUrls.unshift(`https://rss.blog.naver.com/${target}.xml`);
  }

  try {
    // 1. 후보 RSS 피드 + 확장 소스(WP REST / Sitemap) 병렬 탐색
    const fetchPromises = candidateUrls.map(async (testUrl) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(testUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'application/rss+xml, application/xml, text/xml, */*',
          },
        });
        clearTimeout(timeout);

        if (res.ok) {
          const text = await res.text();
          const isXml =
            text.includes('<?xml') ||
            text.includes('<rss') ||
            text.includes('<feed') ||
            text.includes('<channel') ||
            text.includes('<urlset');
          const isHtmlDoc =
            text.trim().startsWith('<!doctype html') || text.trim().startsWith('<html');

          if (isXml && (!isHtmlDoc || text.includes('<rss') || text.includes('<item'))) {
            return { xml: text, matchedUrl: testUrl };
          }
        }
      } catch {
        // Continue
      }
      return null;
    });

    const [results, extraPosts] = await Promise.all([
      Promise.all(fetchPromises),
      limit > 30 ? fetchExtendedPosts(target, limit) : Promise.resolve([] as ExtraFeedPost[]),
    ]);
    const validResult = results.find((r) => r !== null);

    if (validResult || extraPosts.length > 0) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            domain: target,
            feedUrl: validResult?.matchedUrl || `https://${target}/sitemap.xml`,
            xml: validResult?.xml || '',
            extraPosts,
          },
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    // 2. 메인 홈페이지 HTML에서 <link rel="alternate" type="application/rss+xml"> 탐색
    try {
      const homeRes = await fetch(`https://${target}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
      });
      if (homeRes.ok) {
        const html = await homeRes.text();
        const rssMatch =
          html.match(
            /<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/i
          ) ||
          html.match(
            /<link[^>]+href=["']([^"']+)["'][^>]+type=["']application\/(?:rss|atom)\+xml["']/i
          );

        if (rssMatch && rssMatch[1]) {
          let discoveredFeed = rssMatch[1];
          if (discoveredFeed.startsWith('/')) {
            discoveredFeed = `https://${target}${discoveredFeed}`;
          }
          const feedRes = await fetch(discoveredFeed);
          if (feedRes.ok) {
            const xml = await feedRes.text();
            if (
              xml.includes('<rss') ||
              xml.includes('<channel') ||
              xml.includes('<feed') ||
              xml.includes('<?xml')
            ) {
              return new Response(
                JSON.stringify({
                  success: true,
                  data: {
                    domain: target,
                    feedUrl: discoveredFeed,
                    xml,
                    extraPosts: [],
                  },
                }),
                { status: 200, headers: corsHeaders }
              );
            }
          }
        }
      }
    } catch {
      // ignore
    }

    return new Response(
      JSON.stringify({
        success: false,
        message: '해당 사이트에서 RSS 피드 또는 포스팅 목록을 찾을 수 없습니다.',
      }),
      { status: 404, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '서버 오류';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}
