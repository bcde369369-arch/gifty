/**
 * Cloudflare Pages Edge Function: 네이버 블로그 공감(하트) 유저 실시간 정밀 수집 프록시
 * - 브라우저 fetch에서 차단되는 Referer 헤더를 서버(Edge)에서 정확히 주입하여 공감 0건 문제 해결
 * - 모바일 JSON API(m.blog.naver.com/api) + PC JSON API(blog.naver.com/api) + 레거시 HTML fallback
 * - 글당 최대 5페이지(최대 300명) 페이지네이션 수집 + 최대 25편 배치 병렬 처리
 */

interface Env {}

export interface SympathyUserItem {
  id: string;
  name: string;
  count: number;
  postCount: number;
}

interface RawSympathyItem {
  userId?: string;
  userNickName?: string;
  userBlogName?: string;
  blogId?: string;
  domainIdOrBlogId?: string;
  id?: string;
  nickName?: string;
  nickname?: string;
  blogName?: string;
  profileNickname?: string;
  addDate?: number;
  deletedBlog?: boolean;
  timestamp?: string | number;
}

function extractUsersFromJson(jsonData: unknown): {
  valid: boolean;
  users: Array<{ id: string; name: string }>;
  nextTimeStamp: number;
  rawLen: number;
} {
  if (!jsonData || typeof jsonData !== 'object') {
    return { valid: false, users: [], nextTimeStamp: -1, rawLen: 0 };
  }
  const obj = jsonData as {
    isSuccess?: boolean;
    success?: boolean;
    result?: {
      sympathyUserViewList?: RawSympathyItem[];
      items?: RawSympathyItem[];
      sympathyUserList?: RawSympathyItem[];
      sympathyUsers?: RawSympathyItem[];
      list?: RawSympathyItem[];
      nextTimeStamp?: number | string;
      nextTimestamp?: number | string;
      lastTimestamp?: number | string;
    };
  };

  const res = obj.result;
  if (!res || typeof res !== 'object') {
    return { valid: false, users: [], nextTimeStamp: -1, rawLen: 0 };
  }

  const items =
    res.sympathyUserViewList ||
    res.items ||
    res.sympathyUserList ||
    res.sympathyUsers ||
    res.list ||
    [];
  if (!Array.isArray(items)) {
    return { valid: false, users: [], nextTimeStamp: -1, rawLen: 0 };
  }

  const users: Array<{ id: string; name: string }> = [];
  items.forEach((u) => {
    if (!u || typeof u !== 'object' || u.deletedBlog) return;
    const id = String(u.userId || u.blogId || u.domainIdOrBlogId || u.id || '').trim();
    const name = String(u.userNickName || u.nickName || u.nickname || u.profileNickname || u.userBlogName || u.blogName || '').trim();
    if (id || name) {
      users.push({ id, name });
    }
  });

  const rawNext = res.nextTimeStamp ?? res.nextTimestamp ?? res.lastTimestamp ?? -1;
  const nextTimeStamp = typeof rawNext === 'number' ? rawNext : parseInt(String(rawNext), 10);

  return {
    valid: true,
    users,
    nextTimeStamp: Number.isNaN(nextTimeStamp) ? -1 : nextTimeStamp,
    rawLen: items.length
  };
}

async function fetchSympathyForPost(
  blogId: string,
  logNo: string,
  maxPages = 5
): Promise<{ ok: boolean; users: Array<{ id: string; name: string }> }> {
  const endpoints = [
    {
      base: `https://m.blog.naver.com/api/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(logNo)}/sympathy-users?categoryId=POST&itemCount=100`,
      referer: `https://m.blog.naver.com/${encodeURIComponent(blogId)}/${encodeURIComponent(logNo)}`,
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    },
    {
      base: `https://blog.naver.com/api/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(logNo)}/sympathy-users?categoryId=POST&itemCount=100`,
      referer: `https://blog.naver.com/${encodeURIComponent(blogId)}/${encodeURIComponent(logNo)}`,
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    }
  ];

  for (const ep of endpoints) {
    const collected: Array<{ id: string; name: string }> = [];
    const seen = new Set<string>();
    let endpointOk = false;
    let cursorTs = Date.now();

    for (let page = 0; page < maxPages; page++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(`${ep.base}&timeStamp=${cursorTs}`, {
          signal: controller.signal,
          headers: {
            'User-Agent': ep.ua,
            Referer: ep.referer,
            Origin: ep.referer.startsWith('https://m.') ? 'https://m.blog.naver.com' : 'https://blog.naver.com',
            Accept: 'application/json, text/plain, */*',
            'Accept-Language': 'ko-KR,ko;q=0.9'
          }
        });
        clearTimeout(timer);

        if (!res.ok) break;
        const json = await res.json();
        const parsed = extractUsersFromJson(json);
        if (!parsed.valid) break;

        endpointOk = true;
        let added = 0;
        parsed.users.forEach((u) => {
          const key = `${u.id.toLowerCase()}|${u.name.toLowerCase()}`;
          if (!seen.has(key)) {
            seen.add(key);
            collected.push(u);
            added++;
          }
        });

        const hasMore =
          parsed.nextTimeStamp > 0 &&
          parsed.nextTimeStamp !== cursorTs &&
          parsed.rawLen >= 50 &&
          added > 0;
        if (!hasMore) break;
        cursorTs = parsed.nextTimeStamp;
      } catch {
        break;
      }
    }

    if (endpointOk) {
      return { ok: true, users: collected };
    }
  }

  // Fallback: PC 레거시 HTML 공감 목록
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(
      `https://blog.naver.com/SympathyHistoryList.naver?blogId=${encodeURIComponent(blogId)}&logNo=${encodeURIComponent(logNo)}&categoryNo=0&currentPage=1`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: `https://blog.naver.com/${encodeURIComponent(blogId)}/${encodeURIComponent(logNo)}`,
          Accept: 'text/html,application/xhtml+xml,*/*'
        }
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      const users: Array<{ id: string; name: string }> = [];
      const ignoreWords = new Set(['블로그', '이웃', '서로이웃', '댓글', '공감', '다음', '이전', '더보기', '내 블로그']);
      const anchorRegex =
        /<a[^>]+href=["'](?:https?:\/\/(?:m\.)?blog\.naver\.com)?\/([a-zA-Z0-9_-]{3,25})(?:[?/"'#][^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi;
      let match: RegExpExecArray | null;
      while ((match = anchorRegex.exec(html)) !== null) {
        const id = (match[1] || '').trim();
        const text = (match[2] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        if (
          id &&
          id.toLowerCase() !== blogId.toLowerCase() &&
          !['PostList', 'MyBlog', 'BuddyListManage', 'SympathyHistoryList', 'PostView'].includes(id)
        ) {
          users.push({ id, name: text && !ignoreWords.has(text) ? text : '' });
        }
      }
      return { ok: true, users };
    }
  } catch {
    // ignore
  }

  return { ok: false, users: [] };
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
  const rawLogNos = url.searchParams.get('logNos') || '';
  const maxPagesParam = parseInt(url.searchParams.get('maxPages') || '4', 10);
  const maxPages = Math.min(5, Math.max(1, Number.isNaN(maxPagesParam) ? 4 : maxPagesParam));

  const logNos = Array.from(
    new Set(
      rawLogNos
        .split(',')
        .map((s) => s.replace(/[^0-9]/g, '').trim())
        .filter((s) => s.length >= 6 && s.length <= 18)
    )
  ).slice(0, 20);

  if (!blogId || logNos.length === 0) {
    return new Response(
      JSON.stringify({ success: false, sympathyUsers: [], totalSympathyEvents: 0, message: 'blogId와 logNos가 필요합니다.' }),
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const userMap = new Map<string, { id: string; name: string; count: number; posts: Set<string> }>();
    let okPostCount = 0;
    let totalSympathyEvents = 0;

    // 5편씩 배치 병렬 조회
    const batchSize = 5;
    for (let i = 0; i < logNos.length; i += batchSize) {
      const slice = logNos.slice(i, i + batchSize);
      const batchRes = await Promise.all(
        slice.map(async (no) => ({
          logNo: no,
          res: await fetchSympathyForPost(blogId, no, maxPages)
        }))
      );

      batchRes.forEach(({ logNo, res }) => {
        if (res.ok) okPostCount++;
        const seenInPost = new Set<string>();
        res.users.forEach((u) => {
          const idClean = (u.id || '').trim();
          const nameClean = (u.name || '').trim();
          const key = (idClean || nameClean).toLowerCase();
          if (!key || seenInPost.has(key)) return;
          seenInPost.add(key);
          totalSympathyEvents++;

          if (!userMap.has(key)) {
            userMap.set(key, { id: idClean, name: nameClean, count: 0, posts: new Set() });
          }
          const rec = userMap.get(key)!;
          if (!rec.id && idClean) rec.id = idClean;
          if (!rec.name && nameClean) rec.name = nameClean;
          rec.count += 1;
          rec.posts.add(logNo);
        });
      });
    }

    const sympathyUsers: SympathyUserItem[] = Array.from(userMap.values())
      .map((r) => ({
        id: r.id,
        name: r.name,
        count: r.count,
        postCount: r.posts.size
      }))
      .sort((a, b) => b.count - a.count);

    return new Response(
      JSON.stringify({
        success: okPostCount > 0,
        scannedPosts: logNos.length,
        okPostCount,
        totalSympathyEvents,
        uniqueSympathyUsers: sympathyUsers.length,
        sympathyUsers
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '공감 조회 오류';
    return new Response(
      JSON.stringify({ success: false, sympathyUsers: [], totalSympathyEvents: 0, message }),
      { status: 500, headers: corsHeaders }
    );
  }
}
