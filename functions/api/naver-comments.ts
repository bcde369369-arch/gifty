/**
 * Cloudflare Pages Edge Function: 네이버 블로그 공개 댓글 정밀 행동 로그 실시간 프록시 (v3.0)
 * - pool=cbox9 우선 + Referer 헤더 + 숫자 blogNo 기반 objectId 처리
 * - 작성자(userId/userName)뿐 아니라 작성시각(regTime), 본문(contents), 비밀댓글, 대댓글(isReply),
 *   블로그 주인 본인 답글 여부(isBlogOwner, authorReplied)까지 정밀 수집
 * - 최대 25편 포스팅 배치 병렬 스캔 (Cloudflare subrequest/타임아웃 안전 제어)
 */

interface Env {}

export interface EnrichedComment {
  userId: string;
  userName: string;
  logNo: string;
  regTime: string;
  contents: string;
  secret: boolean;
  commentNo: string;
  parentCommentNo: string;
  isReply: boolean;
  isBlogOwner: boolean;
  authorReplied: boolean;
}

interface RawCboxComment {
  userId?: string;
  userIdNo?: string;
  userName?: string;
  regTime?: string;
  regTimeGmt?: string;
  contents?: string;
  secret?: boolean;
  deleted?: boolean;
  commentNo?: string | number;
  parentCommentNo?: string | number;
  replyLevel?: number;
  owner?: boolean;
  manager?: boolean;
  blogOwner?: boolean;
}

function cleanCommentText(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

async function fetchCommentsForPost(
  blogId: string,
  blogNo: string,
  logNo: string,
  ownerNickHint: string
): Promise<EnrichedComment[]> {
  const objectIds: string[] = [];
  if (blogNo) objectIds.push(`${blogNo}_201_${logNo}`);
  if (blogId && blogId !== blogNo) objectIds.push(`${blogId}_201_${logNo}`);

  const endpoints = [
    (objId: string) =>
      `https://apis.naver.com/commentBox/cbox9/web_naver_list_jsonp.json?ticket=blog&pool=cbox9&lang=ko&country=KR&objectId=${encodeURIComponent(objId)}&pageSize=100&_callback=cboxCb`,
    (objId: string) =>
      `https://apis.naver.com/commentBox/cbox/web_naver_list_jsonp.json?ticket=blog&pool=cbox9&lang=ko&country=KR&objectId=${encodeURIComponent(objId)}&pageSize=100&_callback=cboxCb`,
    (objId: string) =>
      `https://apis.naver.com/commentBox/cbox/web_naver_list_jsonp.json?ticket=blog&pool=cbox3&lang=ko&country=KR&objectId=${encodeURIComponent(objId)}&pageSize=100&_callback=cboxCb`
  ];

  const blogIdLow = blogId.toLowerCase();
  const ownerNickLow = ownerNickHint.trim().toLowerCase();

  for (const objectId of objectIds) {
    for (const makeUrl of endpoints) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3200);
        const res = await fetch(makeUrl(objectId), {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: `https://blog.naver.com/${blogId}/${logNo}`,
            Origin: 'https://blog.naver.com',
            Accept: '*/*'
          }
        });
        clearTimeout(timer);

        if (!res.ok) continue;
        const raw = await res.text();
        const startIdx = raw.indexOf('(');
        const endIdx = raw.lastIndexOf(')');
        if (startIdx < 0 || endIdx <= startIdx) continue;
        const jsonStr = raw.slice(startIdx + 1, endIdx);
        const parsed = JSON.parse(jsonStr) as {
          success?: boolean;
          result?: {
            commentList?: RawCboxComment[];
          };
        };

        if (parsed?.success && Array.isArray(parsed.result?.commentList)) {
          const validRaw = parsed.result.commentList.filter((c) => c && !c.deleted && c.userName);
          if (validRaw.length === 0) return [];

          // 1차 정규화
          const items: EnrichedComment[] = validRaw.map((c) => {
            const commentNo = String(c.commentNo || '').trim();
            const parentCommentNo = String(c.parentCommentNo || '').trim();
            const isReply =
              (typeof c.replyLevel === 'number' && c.replyLevel > 1) ||
              (Boolean(parentCommentNo) && Boolean(commentNo) && parentCommentNo !== commentNo);
            const userId = String(c.userId || c.userIdNo || '').trim();
            const userName = String(c.userName || '').trim();
            const uidLow = userId.toLowerCase();
            const unameLow = userName.toLowerCase();

            const isBlogOwner = Boolean(
              c.owner ||
                c.manager ||
                c.blogOwner ||
                (uidLow && uidLow === blogIdLow) ||
                (ownerNickLow && ownerNickLow.length >= 2 && unameLow === ownerNickLow)
            );

            return {
              userId,
              userName,
              logNo,
              regTime: String(c.regTime || c.regTimeGmt || '').trim(),
              contents: cleanCommentText(c.contents || ''),
              secret: Boolean(c.secret),
              commentNo,
              parentCommentNo,
              isReply,
              isBlogOwner,
              authorReplied: false
            };
          });

          // owner 힌트가 없어서 isBlogOwner가 0명인 경우:
          // 대댓글(isReply)에서 다른 여러 사람의 부모 댓글에 반복 답글을 단 최다 작성자를 블로그 주인으로 보조 추론
          let hasExplicitOwner = items.some((it) => it.isBlogOwner);
          if (!hasExplicitOwner) {
            const replyAuthorParents = new Map<string, Set<string>>();
            items.forEach((it) => {
              if (it.isReply && it.parentCommentNo && it.userName) {
                const key = it.userName.toLowerCase();
                if (!replyAuthorParents.has(key)) replyAuthorParents.set(key, new Set());
                replyAuthorParents.get(key)!.add(it.parentCommentNo);
              }
            });
            let inferredOwnerName = '';
            let maxParentCount = 0;
            replyAuthorParents.forEach((parents, nameKey) => {
              if (parents.size >= 2 && parents.size > maxParentCount) {
                maxParentCount = parents.size;
                inferredOwnerName = nameKey;
              }
            });
            if (inferredOwnerName) {
              hasExplicitOwner = true;
              items.forEach((it) => {
                if (it.userName.toLowerCase() === inferredOwnerName) {
                  it.isBlogOwner = true;
                }
              });
            }
          }

          // 블로그 주인이 답글을 단 parentCommentNo 집합 산출
          if (hasExplicitOwner) {
            const repliedParents = new Set<string>();
            items.forEach((it) => {
              if (it.isBlogOwner && it.isReply && it.parentCommentNo) {
                repliedParents.add(it.parentCommentNo);
              }
            });
            items.forEach((it) => {
              if (!it.isBlogOwner && it.commentNo && repliedParents.has(it.commentNo)) {
                it.authorReplied = true;
              }
            });
          }

          return items;
        }
      } catch {
        // 다음 엔드포인트 시도
      }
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
  const ownerNick = (url.searchParams.get('ownerNick') || '').trim().slice(0, 40);
  const rawLogNos = url.searchParams.get('logNos') || '';
  const logNos = Array.from(
    new Set(
      rawLogNos
        .split(',')
        .map((s) => s.replace(/[^0-9]/g, '').trim())
        .filter((s) => s.length >= 6 && s.length <= 18)
    )
  ).slice(0, 25);

  if (!blogId || logNos.length === 0) {
    return new Response(
      JSON.stringify({ success: false, comments: [], message: 'blogId와 logNos가 필요합니다.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    // 6개씩 배치 병렬 처리로 응답 속도와 Cloudflare subrequest 안정성 동시 확보
    const allComments: EnrichedComment[] = [];
    const batchSize = 6;
    for (let i = 0; i < logNos.length; i += batchSize) {
      const slice = logNos.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        slice.map((no) => fetchCommentsForPost(blogId, blogNo, no, ownerNick))
      );
      batchResults.forEach((list) => allComments.push(...list));
    }

    // 이웃 댓글(본인 제외) 통계 요약
    const neighborComments = allComments.filter((c) => !c.isBlogOwner);
    const rootNeighborComments = neighborComments.filter((c) => !c.isReply);
    const repliedRootCount = rootNeighborComments.filter((c) => c.authorReplied).length;
    const ownerReplyRate =
      rootNeighborComments.length > 0
        ? Math.round((repliedRootCount / rootNeighborComments.length) * 100)
        : null;

    return new Response(
      JSON.stringify({
        success: true,
        scannedPosts: logNos.length,
        totalComments: neighborComments.length,
        ownerReplyRate,
        comments: neighborComments,
        rawCount: allComments.length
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
