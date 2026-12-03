/**
 * Cloudflare Pages Edge Function: 네이버 블로그 공개 댓글 작성자 실시간 프록시
 * (Referer 헤더 및 숫자 blogNo 기반 objectId 처리로 브라우저 JSONP 차단 문제 해결)
 */

interface Env {}

interface CommentAuthor {
  userId: string;
  userName: string;
}

async function fetchCommentsForPost(blogId: string, blogNo: string, logNo: string): Promise<CommentAuthor[]> {
  const objectIds: string[] = [];
  if (blogNo) objectIds.push(`${blogNo}_201_${logNo}`);
  if (blogId && blogId !== blogNo) objectIds.push(`${blogId}_201_${logNo}`);

  for (const objectId of objectIds) {
    try {
      const apiUrl =
        `https://apis.naver.com/commentBox/cbox/web_naver_list_jsonp.json` +
        `?ticket=blog&pool=cbox3&lang=ko&country=KR&objectId=${encodeURIComponent(objectId)}&pageSize=100&_callback=cboxCb`;

      const res = await fetch(apiUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          Referer: `https://blog.naver.com/${blogId}/${logNo}`,
          Accept: '*/*'
        }
      });

      if (!res.ok) continue;
      const raw = await res.text();
      const jsonStr = raw.replace(/^[^{]*\(/, '').replace(/\);?\s*$/, '');
      const parsed = JSON.parse(jsonStr) as {
        success?: boolean;
        result?: {
          commentList?: Array<{
            userId?: string;
            userName?: string;
            deleted?: boolean;
          }>;
        };
      };

      if (parsed?.success && Array.isArray(parsed.result?.commentList)) {
        const authors = parsed.result.commentList
          .filter((c) => c && !c.deleted && c.userName)
          .map((c) => ({
            userId: (c.userId || '').trim(),
            userName: (c.userName || '').trim()
          }));
        if (authors.length > 0) return authors;
      }
    } catch {
      // 다음 objectId 시도
    }
  }
  return [];
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=60, s-maxage=180'
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(context.request.url);
  const blogId = (url.searchParams.get('blogId') || '').replace(/[^a-zA-Z0-9_-]/g, '').trim();
  const blogNo = (url.searchParams.get('blogNo') || '').replace(/[^0-9]/g, '').trim();
  const rawLogNos = url.searchParams.get('logNos') || '';
  const logNos = rawLogNos
    .split(',')
    .map((s) => s.replace(/[^0-9]/g, '').trim())
    .filter((s) => s.length >= 6 && s.length <= 18)
    .slice(0, 10);

  if (!blogId || logNos.length === 0) {
    return new Response(
      JSON.stringify({ success: false, comments: [], message: 'blogId와 logNos가 필요합니다.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const allResults = await Promise.all(
      logNos.map((no) => fetchCommentsForPost(blogId, blogNo, no))
    );
    const comments = allResults.flat();

    return new Response(
      JSON.stringify({
        success: true,
        scannedPosts: logNos.length,
        comments
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '댓글 조회 오류';
    return new Response(
      JSON.stringify({ success: false, comments: [], message }),
      { status: 500, headers: corsHeaders }
    );
  }
}
