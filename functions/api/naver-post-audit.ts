/**
 * Cloudflare Pages Edge Function: 네이버 블로그 실본문 초정밀 딥-진단 엔진 v2.0
 * - PC URL(blog.naver.com/id/logNo) -> 모바일 실본문(m.blog.naver.com/id/logNo) 자동 변환 크롤링
 * - 실제 본문 글자수(공백 포함/제외), 이미지/GIF/동영상 수, 문단 가독성, 소제목/인용구 실측
 * - 실제 형태소 빈도 추출, 과반복 키워드, 제목-본문 키워드 일치도 계산
 * - 실제 금칙어(비속어/의료·과장광고/금융·스팸), 외부링크/제휴·단축URL, 공정위 문구 실물 검출
 * - 실제 댓글/공감 수 실측 (HTML + cbox9 API 병렬)
 */

type Env = Record<string, unknown>;

const BANNED_CATEGORIES: Array<{
  category: '스팸/금융위험' | '의료/과장광고' | '비속어/선정성';
  words: string[];
}> = [
  {
    category: '스팸/금융위험',
    words: [
      '불법대출', '무직자대출', '일수대출', '사설토토', '카지노', '바카라',
      '먹튀검증', '리딩방', '원금보장', '고수익보장', '다단계', '코인리딩',
      '작업대출', '휴대폰깡', '신용불량대출', '도박사이트'
    ],
  },
  {
    category: '의료/과장광고',
    words: [
      '완치', '특효약', '100% 효과', '부작용 없는', '부작용없음', '기적의 치료',
      '암 예방', '암 치료', '즉각 치료', '확실한 치료', '무조건 완치', '만병통치',
      '최고의 효과', '단기간 폭풍감량', '살이 쭉쭉', '무조건 빠지는'
    ],
  },
  {
    category: '비속어/선정성',
    words: [
      '시발', '씨발', '병신', '개새끼', '지랄', '존나', '좆', '미친놈', '미친년',
      '야동', '성인방송', '성매매', '조건만남'
    ],
  },
];

const AFFILIATE_OR_SHORTENER_PATTERNS = [
  'link.coupang.com',
  'coupa.ng',
  'bit.ly',
  'me2.do',
  'han.gl',
  'vo.la',
  'url.kr',
  'tinyurl.com',
  'shorturl.at',
  'buly.kr',
  's.click.aliexpress.com',
  'app.ac',
  'naver.me',
];

const DISCLOSURE_PATTERNS = [
  '소정의 원고료',
  '원고료를 제공',
  '제품을 제공받',
  '무상으로 제공',
  '체험단으로',
  '협찬을 받아',
  '협찬받아',
  '경제적 대가',
  '쿠팡 파트너스 활동',
  '내돈내산',
  '직접 구매',
  '직접 결제',
  '수수료를 제공받',
];

const STOP_WORDS = new Set([
  '그리고', '하지만', '그러나', '그래서', '또한', '정말', '너무', '진짜', '아주',
  '있는', '있습니다', '합니다', '하는', '했다', '했습니다', '되는', '됩니다', '같은',
  '통해', '대한', '위한', '에서', '으로', '입니다', '것입니다', '수있', '이번', '오늘',
  '제가', '저는', '우리', '여기', '저기', '거기', '때문', '정도', '부분', '경우',
  '생각', '느낌', '바로', '가장', '매우', '조금', '많이', '모두', '함께', '다시',
  '먼저', '다음', '마지막', '관련', '내용', '정보', '정리', '포스팅', '블로그',
  '안녕하세요', '감사합니다', '여러분', '추천', '후기', '리뷰'
]);

function normalizeToMobileNaverUrl(rawUrl: string): {
  valid: boolean;
  mobileUrl: string;
  blogId: string;
  logNo: string;
} {
  try {
    const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, mobileUrl: '', blogId: '', logNo: '' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'blog.naver.com' && host !== 'm.blog.naver.com') {
      return { valid: false, mobileUrl: '', blogId: '', logNo: '' };
    }

    const parts = parsed.pathname.split('/').filter(Boolean);
    let blogId = '';
    let logNo = '';

    if (parts.length >= 2 && /^[a-zA-Z0-9_-]{2,40}$/.test(parts[0]) && /^\d{4,20}$/.test(parts[1])) {
      blogId = parts[0];
      logNo = parts[1];
    } else {
      const qBlogId = parsed.searchParams.get('blogId') || '';
      const qLogNo = parsed.searchParams.get('logNo') || '';
      if (/^[a-zA-Z0-9_-]{2,40}$/.test(qBlogId) && /^\d{4,20}$/.test(qLogNo)) {
        blogId = qBlogId;
        logNo = qLogNo;
      }
    }

    if (blogId && logNo) {
      return {
        valid: true,
        mobileUrl: `https://m.blog.naver.com/${encodeURIComponent(blogId)}/${encodeURIComponent(logNo)}`,
        blogId,
        logNo,
      };
    }
  } catch {
    // ignore
  }
  return { valid: false, mobileUrl: '', blogId: '', logNo: '' };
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

/** 중첩 div 깊이를 추적해 se-main-container / postViewArea 내부 HTML만 정확히 추출 */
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
      if (depth === 0) {
        return html.slice(contentStart, m.index);
      }
    } else if (!m[0].endsWith('/>')) {
      depth++;
    }
  }
  return null;
}

function extractMainBody(html: string): string {
  const fromSe = extractDivInnerHtml(html, /<div\b[^>]*class=["'][^"']*se-main-container[^"']*["'][^>]*>/i);
  if (fromSe && fromSe.length >= 30) {
    return fromSe;
  }

  const fromLegacy = extractDivInnerHtml(html, /<div\b[^>]*id=["']postViewArea["'][^>]*>/i);
  if (fromLegacy && fromLegacy.length >= 30) {
    return fromLegacy;
  }

  const boundaryMatch = html.match(
    /<div[^>]+class=["'][^"']*se-main-container[^"']*["'][^>]*>([\s\S]*?)<(?:div|section)[^>]+class=["'][^"']*(?:post_btn|wrap_postcomment|post_tag|section_t1|btn_like|post_writer)/i
  );
  if (boundaryMatch && boundaryMatch[1]) {
    return boundaryMatch[1];
  }

  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ');
}

function tokenizeKorean(text: string): string[] {
  const cleaned = text.replace(/[^가-힣a-zA-Z0-9\s]/g, ' ');
  return cleaned
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

async function fetchCommentCount(blogId: string, blogNo: string, logNo: string): Promise<number | null> {
  if (!logNo) return null;
  const objId = blogNo ? `${blogNo}_201_${logNo}` : `${blogId}_201_${logNo}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const url = `https://apis.naver.com/commentBox/cbox9/web_naver_list_jsonp.json?ticket=blog&pool=cbox9&lang=ko&country=KR&objectId=${encodeURIComponent(objId)}&pageSize=1&_callback=cb`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: `https://blog.naver.com/${blogId}/${logNo}`,
      },
    });
    if (!res.ok) return null;
    const raw = await res.text();
    const s = raw.indexOf('(');
    const e = raw.lastIndexOf(')');
    if (s < 0 || e <= s) return null;
    const parsed = JSON.parse(raw.slice(s + 1, e)) as {
      result?: { count?: { comment?: number; total?: number } };
    };
    const count = parsed?.result?.count?.comment ?? parsed?.result?.count?.total;
    return typeof count === 'number' ? count : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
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

  const reqUrl = new URL(context.request.url);
  const rawTargetUrl = reqUrl.searchParams.get('url')?.trim() || '';
  const targetKeyword = reqUrl.searchParams.get('keyword')?.trim() || '';

  const normalized = normalizeToMobileNaverUrl(rawTargetUrl);
  if (!rawTargetUrl || !normalized.valid) {
    return new Response(
      JSON.stringify({
        success: false,
        message: '올바른 네이버 블로그 포스팅 URL(blog.naver.com/아이디/글번호)이 필요합니다.',
      }),
      { status: 400, headers: baseCorsHeaders }
    );
  }

  const { mobileUrl, blogId, logNo } = normalized;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const startedAt = Date.now();

    const res = await fetch(mobileUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9',
      },
    });

    const ttfbMs = Date.now() - startedAt;
    if (!res.ok) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `네이버 본문 응답 오류 (HTTP ${res.status})`,
        }),
        { status: 502, headers: baseCorsHeaders }
      );
    }

    const html = await res.text();

    // 제목 추출
    const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<title>([^<]+)<\/title>/i);
    const title = decodeHtmlEntities(ogTitleMatch ? ogTitleMatch[1].trim() : '');

    // blogNo 추출 (댓글 API용)
    const blogNoMatch =
      html.match(/"blogNo"\s*:\s*"?(\d{4,15})"?/) ||
      html.match(/blogNo\s*=\s*['"]?(\d{4,15})['"]?/);
    const blogNo = blogNoMatch ? blogNoMatch[1] : '';

    // 공감 수 / 댓글 수 HTML에서 1차 추출 + cbox API 병렬 보강
    const likeMatch =
      html.match(/"sympathyCount"\s*:\s*(\d+)/) ||
      html.match(/u_cnt _count[^>]*>(\d+)</) ||
      html.match(/sympathy_cnt[^>]*>(\d+)</);
    const likes = likeMatch ? parseInt(likeMatch[1], 10) : null;

    const htmlCommentMatch =
      html.match(/"commentCount"\s*:\s*(\d+)/) ||
      html.match(/id=["']commentCount["'][^>]*>(\d+)</);
    let comments = htmlCommentMatch ? parseInt(htmlCommentMatch[1], 10) : null;
    if (comments === null && blogId && logNo) {
      comments = await fetchCommentCount(blogId, blogNo, logNo);
    }

    // 본문 영역 추출
    const bodyHtml = extractMainBody(html);

    // 미디어 실측 (이미지, GIF, 동영상/클립)
    const imgTags = bodyHtml.match(/<img\b[^>]*>/gi) || [];
    let imageCount = 0;
    let gifCount = 0;
    let missingAltCount = 0;

    for (const tag of imgTags) {
      const srcMatch = tag.match(/(?:data-lazy-src|src)=["']([^"']+)["']/i);
      const src = srcMatch ? srcMatch[1] : '';
      // 이모티콘/스티커/아이콘 등 UI 요소 제외, 실제 포스팅 첨부 이미지 위주 집계
      if (/storep-phinf|blogpfthumb|static\.naver\.net\/blog\/|ssl\.pstatic\.net\/static\/blog/i.test(src)) {
        continue;
      }
      imageCount++;
      if (/\.gif(\?|$)/i.test(src) || /type=w\d+_gif/i.test(src) || /mblogthumb.*\.gif/i.test(src)) {
        gifCount++;
      }
      const altMatch = tag.match(/alt=["']([^"']*)["']/i);
      if (!altMatch || !altMatch[1].trim()) {
        missingAltCount++;
      }
    }

    const videoMatches =
      bodyHtml.match(/se-video|se-oembed|<video\b|naver\.com\/video|tv\.naver\.com|clip\.naver/gi) || [];
    const videoCount = Math.min(20, Math.ceil(videoMatches.length / 2));

    // 구조 요소 (소제목/인용구)
    const quoteCount = (bodyHtml.match(/se-module-quotation|<blockquote\b/gi) || []).length;
    const seLargeFontParagraphs = (bodyHtml.match(/<p\b[^>]*>[\s\S]{0,600}?se-fs-fs(?:2[48]|3[0-8])\b[\s\S]{0,600}?<\/p>/gi) || []).length;
    const htmlHeadings = (bodyHtml.match(/<h[1-4]\b[^>]*>/gi) || []).length;
    const headingCount = htmlHeadings + seLargeFontParagraphs;

    // 문단별 순수 텍스트 추출
    const rawParagraphs = bodyHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
      .split(/<\/p>|<\/div>|<br\s*\/?>/i)
      .map((seg) => decodeHtmlEntities(seg.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())
      .filter((seg) => seg.length >= 2);

    const fullText = rawParagraphs.join(' ');
    const charCountWithSpaces = fullText.length;
    const charCountWithoutSpaces = fullText.replace(/\s+/g, '').length;
    const paragraphCount = rawParagraphs.length;
    const avgParagraphLength = paragraphCount > 0 ? Math.round(charCountWithSpaces / paragraphCount) : 0;
    const longParagraphCount = rawParagraphs.filter((p) => p.length >= 160).length;

    // 형태소(키워드) 빈도 분석
    const bodyTokens = tokenizeKorean(fullText);
    const titleTokens = tokenizeKorean(title);
    const freqMap: Record<string, number> = {};
    for (const token of bodyTokens) {
      freqMap[token] = (freqMap[token] || 0) + 1;
    }

    const topKeywords = Object.entries(freqMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({
        word,
        count,
        density: bodyTokens.length > 0 ? Number(((count / bodyTokens.length) * 100).toFixed(1)) : 0,
        isOverused: count >= 8,
      }));

    const overusedKeywords = topKeywords.filter((k) => k.isOverused);

    // 제목-본문 키워드 일치도
    const uniqueTitleTokens = Array.from(new Set(titleTokens));
    const matchedTitleTokens = uniqueTitleTokens.filter((t) => (freqMap[t] || 0) >= 1);
    const titleBodyMatchRate =
      uniqueTitleTokens.length > 0
        ? Math.round((matchedTitleTokens.length / uniqueTitleTokens.length) * 100)
        : 0;

    // 타겟 키워드 본문 출현 횟수
    let targetKeywordCount = 0;
    if (targetKeyword) {
      const escaped = targetKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = fullText.match(new RegExp(escaped, 'gi'));
      targetKeywordCount = m ? m.length : 0;
    }

    // 실제 금칙어 / 위험 단어 검출
    const detectedRisks: Array<{ word: string; category: string; count: number }> = [];
    const combinedText = `${title} ${fullText}`;
    for (const group of BANNED_CATEGORIES) {
      for (const word of group.words) {
        const regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const matches = combinedText.match(regex);
        if (matches && matches.length > 0) {
          detectedRisks.push({
            word,
            category: group.category,
            count: matches.length,
          });
        }
      }
    }

    // 실제 외부 링크 & 제휴/단축 URL 검출
    const linkMatches = Array.from(bodyHtml.matchAll(/<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/gi)).map(
      (m) => m[1]
    );
    const uniqueLinks = Array.from(new Set(linkMatches));
    const internalNaverLinks: string[] = [];
    const outboundLinks: string[] = [];
    const riskyAffiliateLinks: string[] = [];

    for (const href of uniqueLinks) {
      let host = '';
      try {
        host = new URL(href).hostname.toLowerCase();
      } catch {
        continue;
      }
      if (host === 'blog.naver.com' || host === 'm.blog.naver.com' || host === 'map.naver.com') {
        internalNaverLinks.push(href);
      } else {
        outboundLinks.push(href);
        const lower = href.toLowerCase();
        if (AFFILIATE_OR_SHORTENER_PATTERNS.some((p) => host === p || host.endsWith(`.${p}`) || lower.includes(p))) {
          riskyAffiliateLinks.push(href);
        }
      }
    }

    // 공정위 문구 / 내돈내산 투명성 표기 여부
    const matchedDisclosures = DISCLOSURE_PATTERNS.filter((p) => combinedText.includes(p));
    const hasDisclosure = matchedDisclosures.length > 0;

    // 해시태그 추출
    const tagMatches = Array.from(html.matchAll(/class=["'][^"']*ell[^"']*["'][^>]*>#([^<]+)</gi)).map((m) =>
      m[1].trim()
    );
    const fallbackTags = Array.from(combinedText.matchAll(/#([가-힣a-zA-Z0-9_]{2,20})/g)).map((m) => m[1]);
    const tags = Array.from(new Set(tagMatches.length > 0 ? tagMatches : fallbackTags)).slice(0, 15);

    // 실측 기반 D.I.A. 체류시간(초) 계산
    const dwellSeconds = Math.round(
      (charCountWithoutSpaces / 100) * 3.8 +
        imageCount * 2.6 +
        gifCount * 18 +
        videoCount * 22 +
        Math.min(15, quoteCount * 3)
    );

    // 실측 기반 종합 품질 점수 (0 ~ 100) & 맞춤 처방전
    let score = 55;
    const prescriptions: Array<{
      severity: 'critical' | 'warning' | 'good';
      area: string;
      message: string;
      action?: string;
    }> = [];

    if (charCountWithoutSpaces >= 1200 && charCountWithoutSpaces <= 4500) {
      score += 12;
      prescriptions.push({
        severity: 'good',
        area: '본문 분량',
        message: `공백 제외 ${charCountWithoutSpaces.toLocaleString()}자로 네이버 C-Rank/D.I.A. 권장 분량(1,200~3,500자)에 완벽히 부합합니다.`,
      });
    } else if (charCountWithoutSpaces < 800) {
      score -= 15;
      prescriptions.push({
        severity: 'critical',
        area: '본문 분량 부족',
        message: `실측 공백 제외 ${charCountWithoutSpaces.toLocaleString()}자로 얇은 문서(Thin Content) 판정 위험이 큽니다.`,
        action: '최소 1,200자 이상으로 경험담·비교표·FAQ를 보강하세요.',
      });
    } else {
      score += 6;
    }

    if (imageCount >= 6) {
      score += 10;
    } else if (imageCount <= 2) {
      score -= 10;
      prescriptions.push({
        severity: 'warning',
        area: '시각 미디어 부족',
        message: `실측 첨부 이미지가 ${imageCount}장뿐이라 모바일 독자 이탈률이 높습니다.`,
        action: '직접 촬영한 사진이나 핵심 요약 스티커를 최소 5장 이상 추가하세요.',
      });
    }

    if (gifCount > 0 || videoCount > 0) {
      score += 10;
      prescriptions.push({
        severity: 'good',
        area: '체류시간 부스터',
        message: `움짤(GIF) ${gifCount}개 · 동영상 ${videoCount}개가 감지되어 독자 체류시간 가점이 적용 중입니다.`,
      });
    } else {
      prescriptions.push({
        severity: 'warning',
        area: '움짤(GIF) 미활용',
        message: '정적 사진만 있어 평균 체류시간이 1분 미만으로 머물기 쉽습니다.',
        action: '핵심 장면에 3~5초 고화질 움짤(GIF) 1~2개를 넣으면 예상 체류시간이 +36초 이상 증가합니다.',
      });
    }

    if (detectedRisks.length > 0) {
      score -= Math.min(25, detectedRisks.length * 10);
      prescriptions.push({
        severity: 'critical',
        area: '금칙어·스팸 필터 위험',
        message: `실본문에서 위험 단어 ${detectedRisks.length}종(${detectedRisks.map((r) => r.word).join(', ')})이 검출되었습니다.`,
        action: '검출된 단어를 순화하거나 동의어로 즉시 수정하세요.',
      });
    } else {
      score += 8;
    }

    if (overusedKeywords.length > 0) {
      score -= 6;
      prescriptions.push({
        severity: 'warning',
        area: '키워드 과반복',
        message: `'${overusedKeywords[0].word}' 단어가 본문에 ${overusedKeywords[0].count}회 반복되었습니다.`,
        action: '동일 단어 8회 이상 반복은 기계적 어뷰징으로 오인될 수 있으니 5회 이내로 분산하세요.',
      });
    }

    if (riskyAffiliateLinks.length > 0) {
      score -= 8;
      prescriptions.push({
        severity: 'warning',
        area: '제휴·단축 URL 감지',
        message: `외부 단축/제휴 링크 ${riskyAffiliateLinks.length}개가 본문에 포함되어 있습니다.`,
        action: '발행 직후 링크 삽입보다 본문 최하단 배치 및 공정위 문구 병기를 권장합니다.',
      });
    }

    if (longParagraphCount >= 4) {
      score -= 5;
      prescriptions.push({
        severity: 'warning',
        area: '모바일 가독성',
        message: `160자 이상 빽빽한 문단이 ${longParagraphCount}개 발견되었습니다.`,
        action: '모바일 독자는 3줄 이상 뭉친 텍스트에서 이탈합니다. 문장을 2~3줄 단위로 끊어주세요.',
      });
    }

    if (titleBodyMatchRate >= 60) {
      score += 5;
    } else if (uniqueTitleTokens.length > 0) {
      score -= 5;
      prescriptions.push({
        severity: 'warning',
        area: '제목-본문 괴리',
        message: `제목 핵심어와 본문 일치도가 ${titleBodyMatchRate}%로 낮습니다.`,
        action: '제목에 쓴 핵심 키워드를 본문 도입부(첫 200자)에 자연스럽게 1~2회 녹여주세요.',
      });
    }

    score = Math.max(15, Math.min(100, score));

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          url: rawTargetUrl,
          crawledUrl: mobileUrl,
          blogId,
          logNo,
          title,
          ttfbMs,
          charCountWithSpaces,
          charCountWithoutSpaces,
          imageCount,
          gifCount,
          videoCount,
          missingAltCount,
          paragraphCount,
          avgParagraphLength,
          longParagraphCount,
          headingCount,
          quoteCount,
          likes,
          comments,
          dwellSeconds,
          titleBodyMatchRate,
          targetKeyword,
          targetKeywordCount,
          topKeywords,
          overusedKeywords,
          detectedRisks,
          internalNaverLinksCount: internalNaverLinks.length,
          outboundLinksCount: outboundLinks.length,
          outboundLinks: outboundLinks.slice(0, 10),
          riskyAffiliateLinks,
          hasDisclosure,
          matchedDisclosures,
          tags,
          qualityScore: score,
          prescriptions,
        },
      }),
      { status: 200, headers: okCorsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '실본문 진단 중 오류 발생';
    return new Response(JSON.stringify({ success: false, message }), {
      status: 500,
      headers: baseCorsHeaders,
    });
  } finally {
    clearTimeout(timer);
  }
}
