/**
 * G-Inspect™ v2.0 차세대 네이버 블로그 실시간 정밀 진단 · 경쟁 비교 · 스냅샷 추적 엔진
 * - 최대 100편(RSS + PostTitleListAsync) 실시간 확장 수집
 * - 3단계 네이버 색인 vs 스마트블록 분리 진단 + 상위 1~3위 경쟁글 1:1 스펙 비교
 * - 실본문 딥-크롤링(naver-post-audit) 연동: 실제 글자수·이미지·GIF·금칙어·형태소·외부링크·댓글/공감
 * - 브라우저 스냅샷 히스토리(localStorage) 기반 직전 진단 대비 순위 변동(Diff) 추적
 */

import { calculateMyBlogRankEstimate } from '@/lib/blogRankingData';

export type PostRankStatus =
  | 'rank1'             // 🥇 통합검색 최상단 1위
  | 'rank2_5'           // 🏆 통합검색 1페이지 상위 (2~5위)
  | 'rank6_30'          // ✅ 통합검색 1페이지 노출
  | 'rank2_30'          // 레거시 호환
  | 'rank30plus'        // 레거시 호환
  | 'smartblock_miss'   // 🟡 색인 정상 / 통합검색 미노출 (블로그탭만 노출 포함)
  | 'total_missing'     // 🔴 완전 누락 (네이버 미색인)
  | 'check_failed'      // ⚠️ 일시 확인 불가 (네이버 응답 지연/제한)
  | 'missing'           // 레거시 호환
  | 'pending';          // ⚪ 실시간 진단 대기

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

export interface CompetitorAvg {
  charCount: number;
  imageCount: number;
  gifCount: number;
  videoCount: number;
  sampleCount: number;
}

export interface NaverPostDeepAudit {
  url: string;
  crawledUrl: string;
  blogId: string;
  logNo: string;
  title: string;
  ttfbMs: number;
  charCountWithSpaces: number;
  charCountWithoutSpaces: number;
  imageCount: number;
  gifCount: number;
  videoCount: number;
  missingAltCount: number;
  paragraphCount: number;
  avgParagraphLength: number;
  longParagraphCount: number;
  headingCount: number;
  quoteCount: number;
  likes: number | null;
  comments: number | null;
  dwellSeconds: number;
  titleBodyMatchRate: number;
  targetKeyword: string;
  targetKeywordCount: number;
  topKeywords: Array<{ word: string; count: number; density: number; isOverused: boolean }>;
  overusedKeywords: Array<{ word: string; count: number; density: number; isOverused: boolean }>;
  detectedRisks: Array<{ word: string; category: string; count: number }>;
  internalNaverLinksCount: number;
  outboundLinksCount: number;
  outboundLinks: string[];
  riskyAffiliateLinks: string[];
  hasDisclosure: boolean;
  matchedDisclosures: string[];
  tags: string[];
  qualityScore: number;
  prescriptions: Array<{
    severity: 'critical' | 'warning' | 'good';
    area: string;
    message: string;
    action?: string;
  }>;
}

export interface SnapshotRankDiff {
  prevStatus: PostRankStatus;
  prevRank: number | null;
  deltaRank: number | null; // 양수 = 순위 상승, 음수 = 하락
  changeType: 'up' | 'down' | 'new_top' | 'dropped' | 'recovered' | 'same' | 'new';
  label: string;
}

export interface PostAnalysisItem {
  id: string;
  logNo?: string;
  status: 'good' | 'warning' | 'bad';
  statusText: string;
  title: string;
  publishedAt: string;
  charCount: number;
  imageCount: number;
  gifCount: number;
  videoCount?: number;
  dwellSeconds: number;
  comments: number | null;
  likes: number | null;
  isRealMetrics?: boolean; // 실본문 딥진단 완료 여부
  isRssEstimated?: boolean; // RSS 요약 기반 추정 여부
  isExtendedOnly?: boolean; // 51~100편 목록 확장 수집 (본문 미포함)
  postType: '맛집/여행' | '경제/재테크' | 'IT/리뷰' | '일상';
  dwellWarning?: string;
  link?: string;
  topKeywords?: string[];
  searchKeyword?: string;
  keywordCandidates?: string[];
  isIndexed?: boolean;
  indexedRank?: number | null;
  unifiedExposed?: boolean;
  mobileUnifiedExposed?: boolean;
  mobileUnifiedRank?: number | null;
  mobileUnifiedSection?: string | null;
  pcUnifiedExposed?: boolean;
  pcUnifiedRank?: number | null;
  pcUnifiedSection?: string | null;
  blogTabRank?: number | null;
  hasAiBriefing?: boolean;
  hasSmartBlock?: boolean;
  serpBlocks?: string[];
  naverRank?: number | null;
  naverRankStatus?: PostRankStatus;
  rankText?: string;
  statusBadge?: string;
  diagnosticNote?: string;
  detectedSection?: string;
  naverUnifiedMobileUrl?: string;
  naverUnifiedPcUrl?: string;
  naverBlogKeywordUrl?: string;
  naverSearchUrl?: string;
  naverBlogSearchUrl?: string;
  deepAudit?: NaverPostDeepAudit | null;
  competitors?: CompetitorSpec[];
  competitorAvg?: CompetitorAvg | null;
  rankDiff?: SnapshotRankDiff | null;
}

export interface RewritePriorityItem {
  postId: string;
  postIndex: number;
  title: string;
  link?: string;
  severity: 'critical' | 'high' | 'medium';
  badge: string;
  reason: string;
  action: string;
}

export interface BlogAnalysisResult {
  blogId: string;
  blogNo?: string;
  nickname: string;
  category: string;
  avatarUrl: string;
  isRealData?: boolean;
  neighborCount: number;
  postCount: number;
  totalVisitors: number;
  avgDailyVisitors: number;
  monthlyPostCount: number;
  topicConsistency: number; // C-Rank 주제 집중도 (%)
  avgCharCount: number;
  avgImageCount: number;
  gifUsageRate: number; // 움짤 활용률 (%)
  scraps: number;
  createdDate: string;
  firstPostDate: string;
  gScoreRank: number;
  blaiRank?: number;
  exposedKeywords: number;
  legacyLevel: string;
  legacyLevelScore: number;
  baseLegacyLevelScore?: number; // 실시간 순위 합산 전 기초 점수 (반복 재계산 Drift 방지)
  radarScores: {
    quality: number;
    exposure: number;
    communication: number;
    inflow: number;
    activity: number;
    totalBalance: number;
  };
  recent30Tiles: PostRankStatus[];
  tileStats: {
    rank1: number;
    rank2_30: number;
    smartblock_miss: number;
    total_missing: number;
    pending: number;
    rank30plus?: number;
    missing?: number;
  };
  posts: PostAnalysisItem[];
  prescription: {
    dwellDiagnosis: string;
    gifTip: string;
    foodExperienceRate: number;
    beautyExperienceRate: number;
    feeExperienceRate: number;
  };
  snapshotMeta?: {
    prevSavedAt: string | null;
    improvedCount: number;
    droppedCount: number;
    newMissingCount: number;
  };
}

export interface NaverRankResult {
  keyword: string;
  blogId: string;
  isIndexed: boolean;
  indexedRank: number | null;
  unifiedExposed?: boolean;
  mobileUnifiedExposed?: boolean;
  mobileUnifiedRank?: number | null;
  mobileUnifiedSection?: string | null;
  pcUnifiedExposed?: boolean;
  pcUnifiedRank?: number | null;
  pcUnifiedSection?: string | null;
  blogTabRank?: number | null;
  hasAiBriefing?: boolean;
  hasSmartBlock?: boolean;
  serpBlocks?: string[];
  detectedRank: number | null;
  rankStatus: PostRankStatus;
  rankText: string;
  statusBadge: string;
  diagnosticNote: string;
  detectedSection?: string;
  detectedLink?: string | null;
  naverUnifiedMobileUrl?: string;
  naverUnifiedPcUrl?: string;
  naverBlogKeywordUrl?: string;
  naverSearchUrl: string;
  naverBlogSearchUrl: string;
  competitors?: CompetitorSpec[];
  competitorAvg?: CompetitorAvg | null;
}

/** 다양한 형태의 네이버 블로그 URL 및 아이디에서 순수 ID 정밀 추출 */
export function extractNaverBlogId(rawInput: string): string {
  if (!rawInput) return '';
  let str = rawInput.trim();

  if (str.includes('blog.naver.com')) {
    try {
      const urlObj = new URL(str.startsWith('http') ? str : `https://${str}`);
      const qBlogId = urlObj.searchParams.get('blogId');
      if (qBlogId) return qBlogId.replace(/[^a-zA-Z0-9_-]/g, '');

      const parts = urlObj.pathname.split('/').filter(Boolean);
      if (parts.length > 0 && !parts[0].includes('.naver')) {
        return parts[0].replace(/[^a-zA-Z0-9_-]/g, '');
      }
    } catch {
      // ignore
    }
  }

  str = str.replace(/https?:\/\/(m\.)?blog\.naver\.com\//i, '');
  str = str.split('/')[0].split('?')[0];
  return str.replace(/[^a-zA-Z0-9_-]/g, '');
}

/** 발행일 날짜 포맷 (YYYY.MM.DD) */
export function formatPublishDate(pubDateStr: string, fallbackOffsetDays = 0): string {
  try {
    if (pubDateStr) {
      if (/^\d{4}\.\d{2}\.\d{2}$/.test(pubDateStr.trim())) {
        return pubDateStr.trim();
      }
      const pubDate = new Date(pubDateStr);
      if (!isNaN(pubDate.getTime())) {
        const y = pubDate.getFullYear();
        const m = String(pubDate.getMonth() + 1).padStart(2, '0');
        const d = String(pubDate.getDate()).padStart(2, '0');
        return `${y}.${m}.${d}`;
      }
    }
  } catch {}

  const target = new Date();
  target.setDate(target.getDate() - fallbackOffsetDays);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

function extractKeywords(title: string, bodyText: string): string[] {
  const combined = `${title} ${bodyText}`.replace(/[^가-힣a-zA-Z0-9\s]/g, ' ');
  const words = combined.split(/\s+/).filter((w) => w.length >= 2);
  const stopWords = new Set([
    '그리고', '하지만', '이번에', '오늘의', '후기', '정리', '포스팅', '블로그',
    '방법', '추천', '안내', '관련', '대해', '있는', '있습니다', '합니다', '위한'
  ]);

  const freq: Record<string, number> = {};
  for (const w of words) {
    if (stopWords.has(w)) continue;
    freq[w] = (freq[w] || 0) + 1;
  }

  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([w]) => w);
}

export function extractSmartKeywords(
  title: string,
  fallbackKeywords: string[] = []
): { main: string; candidates: string[] } {
  if (!title) return { main: '', candidates: [] };

  const bracketMatches = Array.from(title.matchAll(/\[([^\]]+)\]|\(([^)]+)\)/g))
    .map((m) => (m[1] || m[2]).trim())
    .filter(Boolean);

  const rawSegments = title
    .split(/[,/|·+&~]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const stopWords = new Set([
    '솔직', '후기', '리뷰', '내돈내산', '추천', '총정리', '정리', '모음',
    '방법', '가이드', '비교', '장단점', '실사용', '다녀온', '위한', '대해',
    '1달', '한달', '꼭', '사야', '할', '있는', '있습니다', '합니다', '베스트',
    '1박', '2일', '3일', '당일치기', '나들이', '웨이팅', '시간', '아깝지', '않았던',
    '어떤', '진짜', '너무', '정말', '것이', '곳', '매수방법'
  ]);

  const candidates: string[] = [];

  for (const seg of rawSegments) {
    const cleanSeg = seg
      .replace(/\[[^\]]+\]|\([^)]+\)/g, ' ')
      .replace(/[~!@#$%^&*()_+|<>?:{}`,./;=]/g, ' ');
    const words = cleanSeg.split(/\s+/).filter((w) => w.length >= 2 && !stopWords.has(w));
    if (words.length >= 2) {
      candidates.push(words.slice(0, 3).join(' '));
      if (words.length >= 3) {
        candidates.push(words.slice(0, 2).join(' '));
      }
    } else if (words.length === 1 && words[0].length >= 3) {
      candidates.push(words[0]);
    }
  }

  for (const b of bracketMatches) {
    const cleanB = b.replace(/[~!@#$%^&*()_+|<>?:{}`,./;=]/g, ' ').trim();
    if (cleanB.length >= 2 && !stopWords.has(cleanB)) {
      candidates.push(cleanB);
    }
  }

  if (fallbackKeywords && fallbackKeywords.length >= 2) {
    candidates.push(fallbackKeywords.slice(0, 2).join(' '));
  }

  const uniqueCandidates = Array.from(new Set(candidates)).filter((c) => c.length >= 2);
  const scored = uniqueCandidates.sort((a, b) => {
    const aHasSpecial = /[a-zA-Z0-9]{2,}/.test(a) ? 2 : 0;
    const bHasSpecial = /[a-zA-Z0-9]{2,}/.test(b) ? 2 : 0;
    return (
      bHasSpecial +
      (b.length >= 4 && b.length <= 15 ? 1 : 0) -
      (aHasSpecial + (a.length >= 4 && a.length <= 15 ? 1 : 0))
    );
  });

  const main = scored[0] || title.slice(0, 15);
  return {
    main,
    candidates: scored.slice(0, 5),
  };
}

export function extractMainSearchKeyword(title: string, fallbackKeywords: string[] = []): string {
  const result = extractSmartKeywords(title, fallbackKeywords);
  return result.main || title.slice(0, 15);
}

function classifyPostType(title: string, rawCat: string): '맛집/여행' | '경제/재테크' | 'IT/리뷰' | '일상' {
  const text = `${title} ${rawCat}`;
  if (/맛집|카페|식당|고기|여행|숙소|호텔|바다|제주|속초|강릉|빵|디저트|캠핑/.test(text)) {
    return '맛집/여행';
  }
  if (/배당|주식|ETF|투자|퀀트|노후|연금|부동산|금리|환율|적금|절세|ISA|IRP/.test(text)) {
    return '경제/재테크';
  }
  if (/IT|아이폰|갤럭시|앱|컴퓨터|가전|전자기기|리뷰|기능|AI|챗GPT|노트북|키보드/.test(text)) {
    return 'IT/리뷰';
  }
  return '일상';
}

function extractLinksFromHtml(html: string): string[] {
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

function scoreToLegacyLevel(score: number): string {
  if (score >= 84) return '최적화';
  if (score >= 72) return '준최5';
  if (score >= 60) return '준최4';
  if (score >= 48) return '준최3';
  if (score >= 36) return '준최2';
  return '일반';
}

function matchRank(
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

  if (targetCanonical) {
    for (let i = 0; i < links.length; i++) {
      const l = links[i].replace(/\/$/, '').toLowerCase();
      if (l.includes(targetCanonical)) return i + 1;
    }
    if (options?.exactOnly || targetLogNoMatch) return null;
  }

  const cleanBlogId = blogId.toLowerCase();
  if (cleanBlogId) {
    for (let i = 0; i < links.length; i++) {
      const l = links[i].toLowerCase();
      if (l.includes(`blog.naver.com/${cleanBlogId}/`)) return i + 1;
    }
  }
  return null;
}

/** 실본문 초정밀 딥-진단 API 호출 (/api/naver-post-audit) */
export async function fetchNaverPostDeepAudit(
  postUrl: string,
  keyword?: string
): Promise<NaverPostDeepAudit | null> {
  if (!postUrl || !postUrl.includes('blog.naver.com')) return null;
  try {
    const apiUrl = `/api/naver-post-audit?url=${encodeURIComponent(postUrl)}&keyword=${encodeURIComponent(
      keyword || ''
    )}`;
    const res = await fetch(apiUrl);
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success && json.data) {
      return json.data as NaverPostDeepAudit;
    }
  } catch {
    // ignore
  }
  return null;
}

/** 네이버 실시간 검색 노출 & 색인 3단계 정밀 진단 + (옵션) 상위 1~3위 경쟁글 비교 */
export async function checkNaverPostRank(
  blogId: string,
  post: { title: string; link?: string; searchKeyword?: string },
  options?: { compareTop?: boolean }
): Promise<NaverRankResult> {
  const keyword = post.searchKeyword || extractMainSearchKeyword(post.title);
  const targetUrl = post.link || '';
  const title = post.title || '';
  const compareParam = options?.compareTop ? '&compareTop=1' : '';

  const naverBlogSearchUrl = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
    title || keyword
  )}`;
  const naverUnifiedMobileUrl = `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
    keyword
  )}`;
  const naverUnifiedPcUrl = `https://search.naver.com/search.naver?where=nexearch&sm=top_hty&query=${encodeURIComponent(
    keyword
  )}`;
  const naverBlogKeywordUrl = `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
    keyword
  )}`;
  const naverSearchUrl = naverUnifiedMobileUrl;

  // 1. Cloudflare Pages 엣지 API 우선 호출
  try {
    const edgeApiUrl = `/api/naver-search-rank?keyword=${encodeURIComponent(keyword)}&title=${encodeURIComponent(
      title
    )}&blogId=${encodeURIComponent(blogId)}&targetUrl=${encodeURIComponent(targetUrl)}${compareParam}`;
    const res = await fetch(edgeApiUrl);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && json.data) {
        const d = json.data;
        return {
          ...d,
          naverUnifiedMobileUrl: d.naverUnifiedMobileUrl || naverUnifiedMobileUrl,
          naverUnifiedPcUrl: d.naverUnifiedPcUrl || naverUnifiedPcUrl,
          naverBlogKeywordUrl: d.naverBlogKeywordUrl || naverBlogKeywordUrl,
          naverSearchUrl: d.naverUnifiedMobileUrl || d.naverSearchUrl || naverSearchUrl,
          naverBlogSearchUrl: d.naverBlogSearchUrl || naverBlogSearchUrl,
        } as NaverRankResult;
      }
    }
  } catch {
    // fallback to proxy
  }

  // 2. 로컬 개발 환경 백업 프록시 체인
  const proxyBuilders = [
    (target: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
    (target: string) => `https://corsproxy.io/?url=${encodeURIComponent(target)}`,
  ];

  let isIndexed = false;
  let indexedRank: number | null = null;
  let detectedRank: number | null = null;

  for (const proxyFn of proxyBuilders) {
    try {
      const [r1, r2] = await Promise.all([
        fetch(proxyFn(naverBlogSearchUrl)).catch(() => null),
        fetch(proxyFn(naverSearchUrl)).catch(() => null),
      ]);

      if (r1 && r1.ok) {
        const html = await r1.text();
        indexedRank = matchRank(extractLinksFromHtml(html), blogId, targetUrl, { exactOnly: Boolean(targetUrl) });
        isIndexed = indexedRank !== null;
      }

      if (r2 && r2.ok) {
        const html = await r2.text();
        detectedRank = matchRank(extractLinksFromHtml(html), blogId, targetUrl);
      }

      let rankStatus: PostRankStatus = 'smartblock_miss';
      let rankText = '스마트블록 미반영';
      let statusBadge = '색인 정상 / 순위 밖';
      let diagnosticNote = '네이버에 정상 색인되었으나 스마트블록 30위 밖입니다.';

      if (detectedRank === 1) {
        rankStatus = 'rank1';
        rankText = '🥇 1위';
        statusBadge = '최상단 1위';
        diagnosticNote = '키워드 검색 시 스마트블록 최상단 1위에 노출 중입니다.';
      } else if (detectedRank && detectedRank <= 5) {
        rankStatus = 'rank2_5';
        rankText = `🏆 ${detectedRank}위`;
        statusBadge = '상위 1페이지';
        diagnosticNote = `스마트블록 상위 ${detectedRank}위에 노출 중입니다.`;
      } else if (detectedRank && detectedRank <= 30) {
        rankStatus = 'rank6_30';
        rankText = `🥈 ${detectedRank}위`;
        statusBadge = '노출권 진입';
        diagnosticNote = `스마트블록 ${detectedRank}위에 노출 중입니다.`;
      } else if (isIndexed) {
        rankStatus = 'smartblock_miss';
        rankText = '스마트블록 미반영';
        statusBadge = '색인 정상 / 순위 밖';
        diagnosticNote = '색인은 정상 완료되었으나 해당 키워드로 스마트블록 30위 밖입니다.';
      } else {
        rankStatus = 'total_missing';
        rankText = '완전 누락';
        statusBadge = '네이버 미색인';
        diagnosticNote = '제목 전체로도 블로그탭에 나오지 않는 미색인/완전 누락 상태입니다.';
      }

      return {
        keyword,
        blogId,
        isIndexed,
        indexedRank,
        detectedRank,
        rankStatus,
        rankText,
        statusBadge,
        diagnosticNote,
        detectedSection: '모바일 VIEW · 블로그',
        naverSearchUrl,
        naverBlogSearchUrl,
      };
    } catch {
      // next proxy
    }
  }

  return {
    keyword,
    blogId,
    isIndexed: false,
    indexedRank: null,
    detectedRank: null,
    rankStatus: 'pending',
    rankText: '진단 대기',
    statusBadge: '실시간 진단 필요',
    diagnosticNote: '실시간 검색 진단 버튼을 눌러 네이버 실시간 노출 상태를 확인하세요.',
    naverSearchUrl,
    naverBlogSearchUrl,
  };
}

/** 실시간 네이버 블로그 데이터 통합 수집기 (최대 100편: RSS + PostTitleListAsync 병합) */
export async function fetchRealNaverBlogAnalysis(
  rawIdOrUrl: string,
  limit: 30 | 50 | 100 = 50
): Promise<BlogAnalysisResult | null> {
  const id = extractNaverBlogId(rawIdOrUrl);
  if (!id) return null;

  try {
    const edgeRes = await fetch(`/api/naver-rss?blogId=${encodeURIComponent(id)}&limit=${limit}`).catch(() => null);
    if (edgeRes && edgeRes.ok) {
      const json = await edgeRes.json().catch(() => null);
      if (json?.success && (json.data?.xml || (json.data?.extraPosts && json.data.extraPosts.length > 0))) {
        const realData = parseNaverRssXml(json.data.xml || '', id, {
          blogNo: json.data.blogNo,
          nickname: json.data.nickname,
          blogTitle: json.data.blogTitle,
          neighborCount: json.data.neighborCount,
          totalVisitors: json.data.totalVisitors,
          todayVisitors: json.data.todayVisitors,
          extraPosts: json.data.extraPosts || [],
          limit,
        });
        if (realData && realData.posts.length > 0) {
          return realData;
        }
      }
    }

    // 로컬 개발 백업 프록시
    const targetRssUrl = `https://rss.blog.naver.com/${id}.xml`;
    const proxyUrls = [
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetRssUrl)}`,
      `https://corsproxy.io/?${encodeURIComponent(targetRssUrl)}`,
    ];

    for (const proxyUrl of proxyUrls) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1600);
      try {
        const res = await fetch(proxyUrl, { signal: controller.signal });

        if (res.ok) {
          const xml = await res.text();
          if (xml && xml.includes('<item>')) {
            const realData = parseNaverRssXml(xml, id, { limit });
            if (realData && realData.posts.length > 0) {
              return realData;
            }
          }
        }
      } catch {
        // next proxy
      } finally {
        clearTimeout(timeoutId);
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/** 타일 통계 + 실측 노출률 기반 레이더/등급 재집계 */
export function recomputeBlogMetricsFromLiveRanks(
  blogData: BlogAnalysisResult,
  updatedPosts: PostAnalysisItem[]
): BlogAnalysisResult {
  const tilePosts = updatedPosts.slice(0, 30);
  const recent30Tiles: PostRankStatus[] = [];
  let rank1Count = 0;
  let rank2_30Count = 0;
  let smartblockMissCount = 0;
  let totalMissingCount = 0;
  let pendingCount = 0;

  let checkedTotal = 0;
  let exposedTotal = 0;

  for (const p of updatedPosts) {
    const st = p.naverRankStatus || 'pending';
    if (st !== 'pending' && st !== 'check_failed') {
      checkedTotal++;
      if (st === 'rank1' || st === 'rank2_5' || st === 'rank6_30' || st === 'rank2_30') {
        exposedTotal++;
      }
    }
  }

  for (let i = 0; i < tilePosts.length; i++) {
    const rStatus = tilePosts[i]?.naverRankStatus || 'pending';
    recent30Tiles.push(rStatus);
    if (rStatus === 'rank1') rank1Count++;
    else if (rStatus === 'rank2_5' || rStatus === 'rank6_30' || rStatus === 'rank2_30') rank2_30Count++;
    else if (rStatus === 'smartblock_miss' || rStatus === 'rank30plus') smartblockMissCount++;
    else if (rStatus === 'total_missing' || rStatus === 'missing') totalMissingCount++;
    else pendingCount++;
  }

  // 실측 노출률이 확보되면 노출 점수와 종합 밸런스에 즉시 반영 (기초 점수 기준 1회 가중으로 Drift 방지)
  const baseLegacyScore = blogData.baseLegacyLevelScore ?? blogData.legacyLevelScore;
  let nextExposure = blogData.radarScores.exposure;
  let nextLegacyScore = baseLegacyScore;
  if (checkedTotal >= 5) {
    const exposureRate = exposedTotal / checkedTotal;
    nextExposure = Math.min(99, Math.max(25, Math.round(exposureRate * 100)));
    nextLegacyScore = Math.min(
      96,
      Math.max(20, Math.round(baseLegacyScore * 0.6 + nextExposure * 0.4))
    );
  }

  const nextLegacyLevel = scoreToLegacyLevel(nextLegacyScore);

  // 본문/RSS 기반 모수만 평균에 반영 (51~100편 목록 전용 미크롤링 글로 인한 통계 왜곡 방지)
  const measurablePosts = updatedPosts.filter((p) => !p.isExtendedOnly || p.isRealMetrics);
  const statsPool = measurablePosts.length > 0 ? measurablePosts : updatedPosts;

  const avgChar = Math.round(
    statsPool.reduce((acc, cur) => acc + cur.charCount, 0) / Math.max(1, statsPool.length)
  );
  const avgImg = Number(
    (statsPool.reduce((acc, cur) => acc + cur.imageCount, 0) / Math.max(1, statsPool.length)).toFixed(1)
  );
  const gifUsageRate = Math.round(
    (statsPool.filter((p) => p.gifCount > 0).length / Math.max(1, statsPool.length)) * 100
  );

  const r = {
    ...blogData.radarScores,
    exposure: nextExposure,
  };
  r.totalBalance = Math.round((r.quality + r.exposure + r.communication + r.inflow + r.activity) / 5);

  return {
    ...blogData,
    posts: updatedPosts,
    avgCharCount: avgChar,
    avgImageCount: avgImg,
    gifUsageRate,
    legacyLevel: nextLegacyLevel,
    legacyLevelScore: nextLegacyScore,
    baseLegacyLevelScore: baseLegacyScore,
    radarScores: r,
    recent30Tiles,
    tileStats: {
      rank1: rank1Count,
      rank2_30: rank2_30Count,
      smartblock_miss: smartblockMissCount,
      total_missing: totalMissingCount,
      pending: pendingCount,
    },
  };
}

/** 우선순위 리라이팅/복구 액션 큐 자동 선별 (최대 6건) */
export function buildNaverRewriteQueue(posts: PostAnalysisItem[]): RewritePriorityItem[] {
  const items: RewritePriorityItem[] = [];

  posts.forEach((p, idx) => {
    if (p.naverRankStatus === 'total_missing' || p.naverRankStatus === 'missing') {
      items.push({
        postId: p.id,
        postIndex: idx + 1,
        title: p.title,
        link: p.link,
        severity: 'critical',
        badge: '🔴 완전 누락 긴급 복구',
        reason: '제목 전체 검색에서도 블로그탭에 노출되지 않는 미색인 상태입니다.',
        action: '실본문 딥-진단으로 금칙어·제휴링크를 점검한 뒤 수정 재발행하세요.',
      });
    } else if (p.naverRankStatus === 'smartblock_miss') {
      items.push({
        postId: p.id,
        postIndex: idx + 1,
        title: p.title,
        link: p.link,
        severity: 'high',
        badge: p.blogTabRank ? `🟡 통검 미노출 (블로그탭 ${p.blogTabRank}위)` : '🟡 통합검색 재진입 대상',
        reason: p.blogTabRank
          ? `블로그 탭 ${p.blogTabRank}위이지만 '${p.searchKeyword || '핵심 키워드'}' 실제 통합검색 1페이지에는 미노출입니다.`
          : `색인은 정상이지만 '${p.searchKeyword || '핵심 키워드'}' 통합검색 1페이지에 미반영 상태입니다.`,
        action: '상위 1~3위 경쟁글 비교 후 부족한 사진·움짤·분량을 보강하고 세부 키워드로 제목을 조정하세요.',
      });
    } else if (p.status === 'warning' || p.dwellSeconds < 55) {
      items.push({
        postId: p.id,
        postIndex: idx + 1,
        title: p.title,
        link: p.link,
        severity: 'medium',
        badge: '⚡ 체류시간 보강 권장',
        reason: p.dwellWarning || `예상 체류시간 ${p.dwellSeconds}초로 이탈 위험이 있습니다.`,
        action: '핵심 구간에 3초 움짤(GIF) 1개 또는 3줄 요약 스티커를 삽입하세요.',
      });
    }
  });

  const weight = { critical: 0, high: 1, medium: 2 };
  return items.sort((a, b) => weight[a.severity] - weight[b.severity]).slice(0, 6);
}

// =========================================================
// 브라우저 스냅샷 히스토리 (localStorage) — 직전 진단 대비 변동 추적
// =========================================================
const SNAPSHOT_PREFIX = 'gifty_naver_snapshot_v2_';

export interface StoredNaverSnapshot {
  blogId: string;
  savedAt: string;
  ranks: Record<string, { status: PostRankStatus; rank: number | null; keyword?: string }>;
}

export function loadNaverSnapshot(blogId: string): StoredNaverSnapshot | null {
  if (typeof window === 'undefined' || !blogId) return null;
  try {
    const raw = localStorage.getItem(`${SNAPSHOT_PREFIX}${blogId.toLowerCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredNaverSnapshot;
  } catch {
    return null;
  }
}

export function saveNaverSnapshot(blogId: string, posts: PostAnalysisItem[]): void {
  if (typeof window === 'undefined' || !blogId) return;
  try {
    const ranks: StoredNaverSnapshot['ranks'] = {};
    let hasChecked = false;
    for (const p of posts) {
      if (p.naverRankStatus && p.naverRankStatus !== 'pending') {
        hasChecked = true;
        const key = p.logNo || p.link || p.title;
        ranks[key] = {
          status: p.naverRankStatus,
          rank: p.naverRank ?? null,
          keyword: p.searchKeyword,
        };
      }
    }
    if (!hasChecked) return;
    const payload: StoredNaverSnapshot = {
      blogId: blogId.toLowerCase(),
      savedAt: new Date().toISOString(),
      ranks,
    };
    localStorage.setItem(`${SNAPSHOT_PREFIX}${blogId.toLowerCase()}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function applySnapshotDiffs(
  blogId: string,
  posts: PostAnalysisItem[]
): {
  posts: PostAnalysisItem[];
  meta: { prevSavedAt: string | null; improvedCount: number; droppedCount: number; newMissingCount: number };
} {
  const prev = loadNaverSnapshot(blogId);
  if (!prev) {
    return {
      posts,
      meta: { prevSavedAt: null, improvedCount: 0, droppedCount: 0, newMissingCount: 0 },
    };
  }

  let improvedCount = 0;
  let droppedCount = 0;
  let newMissingCount = 0;

  const updated = posts.map((p) => {
    const st = p.naverRankStatus || 'pending';
    if (st === 'pending') return p;
    const key = p.logNo || p.link || p.title;
    const old = prev.ranks[key];
    if (!old) {
      return {
        ...p,
        rankDiff: {
          prevStatus: 'pending' as PostRankStatus,
          prevRank: null,
          deltaRank: null,
          changeType: 'new' as const,
          label: 'NEW 관측',
        },
      };
    }

    const curRank = p.naverRank ?? null;
    const prevRank = old.rank ?? null;

    let changeType: SnapshotRankDiff['changeType'] = 'same';
    let label = '유지';
    let deltaRank: number | null = null;

    if (st === 'total_missing' && old.status !== 'total_missing') {
      changeType = 'dropped';
      label = '⚠️ 신규 누락';
      newMissingCount++;
      droppedCount++;
    } else if (old.status === 'total_missing' && st !== 'total_missing') {
      changeType = 'recovered';
      label = '✨ 누락 복구';
      improvedCount++;
    } else if (curRank !== null && prevRank === null) {
      changeType = 'new_top';
      label = `🚀 신규 ${curRank}위 진입`;
      improvedCount++;
    } else if (curRank === null && prevRank !== null) {
      changeType = 'dropped';
      label = `▼ 순위 이탈 (기존 ${prevRank}위)`;
      droppedCount++;
    } else if (curRank !== null && prevRank !== null) {
      deltaRank = prevRank - curRank; // 양수면 상승
      if (deltaRank > 0) {
        changeType = 'up';
        label = `▲ +${deltaRank}위 상승`;
        improvedCount++;
      } else if (deltaRank < 0) {
        changeType = 'down';
        label = `▼ ${Math.abs(deltaRank)}위 하락`;
        droppedCount++;
      }
    }

    return {
      ...p,
      rankDiff: {
        prevStatus: old.status,
        prevRank,
        deltaRank,
        changeType,
        label,
      },
    };
  });

  return {
    posts: updated,
    meta: {
      prevSavedAt: prev.savedAt,
      improvedCount,
      droppedCount,
      newMissingCount,
    },
  };
}

/** 카테고리별 폴백 템플릿 (완전 오프라인/비공개 블로그 전용) */
const REALISTIC_POST_POOLS: Record<string, string[]> = {
  '맛집·여행': [
    '{loc} 흑돼지 삼겹살 솔직 후기, 육즙 가득한 찐맛집 추천',
    '{loc} 오션뷰 대형 베이커리 카페 내돈내산 디저트 후기',
    '웨이팅 1시간 아깝지 않았던 {loc} 닭강정 포장 리뷰',
    '{loc} 2박 3일 힐링 코스, 가성비 감성 숙소와 가볼만한곳',
    '비 오는 날 생각나는 {loc} 칼국수와 해물파전 맛집',
    '{loc} 수제버거 맛집 인생 패티와 감자튀김 조합',
    '{loc} 로컬 주민이 추천하는 가성비 백반 정식 후기',
    '{loc} 뷰 맛집 브런치 카페 햇살 가득한 야외 테라스',
    '{loc} 중앙시장 먹거리 투어 베스트 5가지 총정리',
    '{loc} 신상 이자카야 모듬 숙성회와 하이볼 한 잔',
  ],
  '경제·재테크': [
    '4060 노후준비 미국 월배당 ETF {asset} 배당금 및 매수방법 정리',
    '사회초년생 ISA 계좌 절세 혜택과 비과세 한도 극대화 꿀팁',
    '연금저축펀드 vs IRP 세액공제 혜택과 종목 선정 가이드',
    '월 100만원 배당금 파이프라인 만들기, 고배당 커버드콜 종목 분석',
    '미국 주식 양도소득세 250만원 기본 공제 절세 전략 총정리',
    '국민연금 조기수령 vs 연기연금 수령액 비교 유불리 분석',
  ],
  'IT·테크': [
    '아이폰 16 프로 1달 실사용 솔직 후기, 장단점 및 카메라 성능',
    '가성비 블루투스 무선 기계식 키보드 타건감 및 추천',
    '맥북 에어 M3 실사용자가 느낀 휴대성과 배터리 지속시간',
    '노이즈 캔슬링 무선 이어폰 음질 통화품질 비교 리뷰',
  ],
  '일상·리뷰': [
    '올리브영 세일 기간 꼭 사야 할 보습 수분크림 내돈내산 후기',
    '환절기 피부 진정을 위한 약산성 클렌징폼 성분 비교',
    '내돈내산 데일리 백팩 출퇴근 직장인 가방 솔직 후기',
    '가성비 에어프라이어 요리 모음 겉바속촉 꿀조합 레시피',
  ],
};

const LOCATIONS = ['성수', '강남', '연남', '홍대', '제주', '속초', '강릉', '경주', '부산', '수원'];
const ASSETS = ['JEPI', 'JEPQ', 'SCHD', 'TLTW', 'SPY', 'QQQ', 'O', 'CONY'];

/** 폴백 스마트 분석 (네트워크 실패 시) */
export function generateSmartBlogAnalysis(blogId: string): BlogAnalysisResult {
  let hash = 0;
  for (let i = 0; i < blogId.length; i++) {
    hash = (hash << 5) - hash + blogId.charCodeAt(i);
    hash |= 0;
  }
  const absHash = Math.abs(hash);

  const cats = ['맛집·여행', '경제·재테크', 'IT·테크', '일상·리뷰'];
  const dominantCategory = cats[absHash % cats.length];
  const nickname = blogId.toLowerCase() === 'masining' ? '인포네비' : `${blogId}`;
  const neighborCount = 1200 + (absHash % 4800);
  const postCount = 180 + (absHash % 450);
  const totalVisitors = neighborCount * 14;
  const avgDailyVisitors = 180 + (absHash % 450);
  const legacyLevelScore = 45 + (absHash % 28);
  const legacyLevel = scoreToLegacyLevel(legacyLevelScore);

  const pool = REALISTIC_POST_POOLS[dominantCategory] || REALISTIC_POST_POOLS['맛집·여행'];
  const posts: PostAnalysisItem[] = [];
  const recent30Tiles: PostRankStatus[] = [];

  for (let idx = 0; idx < 30; idx++) {
    const pHash = Math.abs(hash + idx * 4919);
    const title = pool[pHash % pool.length]
      .replace('{loc}', LOCATIONS[pHash % LOCATIONS.length])
      .replace('{asset}', ASSETS[pHash % ASSETS.length]);
    const chars = 1400 + (pHash % 2200);
    const imgs = 6 + (pHash % 10);
    const gifs = idx % 3 === 0 ? 1 : 0;
    const dwellSeconds = Math.round((chars / 100) * 3.5 + imgs * 2.5 + gifs * 18);
    const { main: searchKeyword, candidates: keywordCandidates } = extractSmartKeywords(title);

    recent30Tiles.push('pending');
    posts.push({
      id: `fallback-p-${idx + 1}`,
      status: gifs === 0 ? 'warning' : 'good',
      statusText: gifs === 0 ? '체류주의' : '정상',
      title,
      publishedAt: formatPublishDate('', Math.floor(idx * 1.1) + 1),
      charCount: chars,
      imageCount: imgs,
      gifCount: gifs,
      dwellSeconds,
      comments: null,
      likes: null,
      isRssEstimated: true,
      postType: classifyPostType(title, dominantCategory),
      dwellWarning: gifs === 0 ? '움짤(GIF)이 감지되지 않았습니다.' : undefined,
      topKeywords: [dominantCategory.split('·')[0], title.split(' ')[0]],
      searchKeyword,
      keywordCandidates,
      naverRank: null,
      naverRankStatus: 'pending',
      rankText: '진단 대기',
      statusBadge: '실시간 진단 필요',
      diagnosticNote: '실시간 진단 버튼을 눌러 네이버 노출 상태를 확인하세요.',
      naverUnifiedMobileUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
        searchKeyword
      )}`,
      naverUnifiedPcUrl: `https://search.naver.com/search.naver?where=nexearch&sm=top_hty&query=${encodeURIComponent(
        searchKeyword
      )}`,
      naverSearchUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
        searchKeyword
      )}`,
      naverBlogSearchUrl: `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
        title
      )}`,
    });
  }

  return {
    blogId,
    nickname,
    category: dominantCategory,
    avatarUrl: 'https://blogpfthumb-phinf.pstatic.net/data33/2008/5/2/257/default_thumb.gif',
    isRealData: false,
    neighborCount,
    postCount,
    totalVisitors,
    avgDailyVisitors,
    monthlyPostCount: 18,
    topicConsistency: 76,
    avgCharCount: 2100,
    avgImageCount: 9.5,
    gifUsageRate: 33,
    scraps: 4,
    createdDate: '2020.05.12',
    firstPostDate: posts[posts.length - 1]?.publishedAt || '2026.01.10',
    gScoreRank: calculateMyBlogRankEstimate(blogId).rank,
    blaiRank: calculateMyBlogRankEstimate(blogId).rank,
    exposedKeywords: Math.max(20, Math.floor(neighborCount / 80)),
    legacyLevel,
    legacyLevelScore,
    baseLegacyLevelScore: legacyLevelScore,
    radarScores: {
      quality: 78,
      exposure: 72,
      communication: 75,
      inflow: 74,
      activity: 84,
      totalBalance: 77,
    },
    recent30Tiles,
    tileStats: {
      rank1: 0,
      rank2_30: 0,
      smartblock_miss: 0,
      total_missing: 0,
      pending: 30,
    },
    posts,
    prescription: {
      dwellDiagnosis: '네트워크 일시 지연으로 샘플 데이터로 표시 중입니다. 다시 분석 버튼을 눌러 실데이터를 불러오세요.',
      gifTip: '핵심 장면에 3~5초 고화질 움짤(GIF)을 1~2개 추가하면 체류시간이 +36초 이상 상승합니다.',
      foodExperienceRate: 75,
      beautyExperienceRate: 70,
      feeExperienceRate: 55,
    },
  };
}

/** 실제 네이버 RSS XML + 확장 글목록(extraPosts) 통합 파서 (최대 100편) */
export function parseNaverRssXml(
  xml: string,
  blogId: string,
  meta?: {
    blogNo?: string;
    nickname?: string;
    blogTitle?: string;
    neighborCount?: number;
    totalVisitors?: number;
    todayVisitors?: number;
    extraPosts?: Array<{ logNo: string; title: string; link: string; pubDate: string }>;
    limit?: number;
  }
): BlogAnalysisResult | null {
  try {
    const maxLimit = Math.min(100, Math.max(10, meta?.limit || 50));
    const hasXmlItems = Boolean(xml && xml.includes('<item>'));
    const extraList = meta?.extraPosts || [];
    if (!hasXmlItems && extraList.length === 0) return null;

    const titleMatch = xml.match(/<channel>[\s\S]*?<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/);
    const blogTitle = meta?.blogTitle || (titleMatch ? titleMatch[1].trim() : blogId);
    const nickname = meta?.nickname || blogTitle || blogId;

    const imgMatch = xml.match(/<image>[\s\S]*?<url><!\[CDATA\[([\s\S]*?)\]\]><\/url>/);
    const avatarUrl = imgMatch
      ? imgMatch[1].trim()
      : 'https://blogpfthumb-phinf.pstatic.net/data33/2008/5/2/257/default_thumb.gif';

    const posts: PostAnalysisItem[] = [];
    const seenLogNos = new Set<string>();

    // 1. RSS 아이템 파싱 (최대 50편)
    if (hasXmlItems) {
      const items = xml.split('<item>').slice(1);
      for (let idx = 0; idx < items.length && posts.length < maxLimit; idx++) {
        const item = items[idx];
        const tMatch =
          item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ||
          item.match(/<title>([\s\S]*?)<\/title>/);
        const title = tMatch ? tMatch[1].trim() : `포스팅 #${idx + 1}`;

        const pMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
        const publishedAt = formatPublishDate(pMatch ? pMatch[1].trim() : '', idx);

        const linkMatch =
          item.match(/<link><!\[CDATA\[([\s\S]*?)\]\]><\/link>/) ||
          item.match(/<link>([\s\S]*?)<\/link>/);
        const link = linkMatch ? linkMatch[1].trim() : '';
        const logNoMatch = link.match(/\/(\d{8,15})(?:[/?#]|$)/) || link.match(/logNo=(\d{8,15})/);
        const logNo = logNoMatch ? logNoMatch[1] : undefined;
        if (logNo) seenLogNos.add(logNo);

        const catMatch =
          item.match(/<category><!\[CDATA\[([\s\S]*?)\]\]><\/category>/) ||
          item.match(/<category>([\s\S]*?)<\/category>/);
        const rawCat = catMatch ? catMatch[1].trim() : '';

        const descMatch =
          item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) ||
          item.match(/<description>([\s\S]*?)<\/description>/);
        const desc = descMatch ? descMatch[1] : '';

        const imgMatches = desc.match(/<img[^>]+src=["']?([^"'>]+)["']?[^>]*>/gi) || [];
        const imageCount = Math.max(1, imgMatches.length);
        const gifMatches = desc.match(/\.gif/gi) || [];
        const gifCount = gifMatches.length;

        const textOnly = desc
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const charCount = Math.max(700, textOnly.length * 3);
        const postType = classifyPostType(title, rawCat);
        const dwellSeconds = Math.round((charCount / 100) * 3.5 + imageCount * 2.5 + gifCount * 18);

        let status: 'good' | 'warning' | 'bad' = 'good';
        let statusText = '정상';
        let dwellWarning: string | undefined;

        if (imageCount <= 1 && charCount > 2200) {
          status = 'warning';
          statusText = '체류주의';
          dwellWarning = `분량(${charCount.toLocaleString()}자) 대비 이미지 부족 — 실본문 딥진단 권장`;
        } else if (gifCount === 0 && (postType === '맛집/여행' || imageCount >= 8)) {
          status = 'warning';
          statusText = '체류주의';
          dwellWarning = '움짤(GIF) 미감지 — 1~2개 추가 시 체류시간 대폭 상승';
        } else if (charCount < 900 && imageCount <= 2) {
          status = 'warning';
          statusText = '내용부족';
          dwellWarning = '분량·미디어가 적어 상위 노출에 불리할 수 있습니다.';
        }

        const topKeywords = extractKeywords(title, textOnly);
        const { main: searchKeyword, candidates: keywordCandidates } = extractSmartKeywords(title, topKeywords);

        posts.push({
          id: logNo ? `real-${logNo}` : `real-p-${posts.length + 1}`,
          logNo,
          status,
          statusText,
          title,
          publishedAt,
          charCount,
          imageCount,
          gifCount,
          dwellSeconds,
          comments: null, // 가짜 난수 제거! 딥-진단 시 실측 갱신
          likes: null,
          isRealMetrics: false,
          isRssEstimated: true,
          postType,
          dwellWarning,
          link,
          topKeywords,
          searchKeyword,
          keywordCandidates,
          naverRank: null,
          naverRankStatus: 'pending',
          rankText: '진단 대기',
          statusBadge: '실시간 진단 필요',
          diagnosticNote: '진단 버튼을 눌러 실시간 색인 및 스마트블록 순위를 확인하세요.',
          naverUnifiedMobileUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
            searchKeyword
          )}`,
          naverUnifiedPcUrl: `https://search.naver.com/search.naver?where=nexearch&sm=top_hty&query=${encodeURIComponent(
            searchKeyword
          )}`,
          naverSearchUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
            searchKeyword
          )}`,
          naverBlogSearchUrl: `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
            title
          )}`,
        });
      }
    }

    // 2. 51~100편 확장 글목록(PostTitleListAsync) 병합
    for (const extra of extraList) {
      if (posts.length >= maxLimit) break;
      if (seenLogNos.has(extra.logNo)) continue;
      seenLogNos.add(extra.logNo);

      const postType = classifyPostType(extra.title, '');
      const { main: searchKeyword, candidates: keywordCandidates } = extractSmartKeywords(extra.title);
      posts.push({
        id: `real-${extra.logNo}`,
        logNo: extra.logNo,
        status: 'good',
        statusText: '확장수집',
        title: extra.title,
        publishedAt: formatPublishDate(extra.pubDate),
        charCount: 1500,
        imageCount: 5,
        gifCount: 0,
        dwellSeconds: 65,
        comments: null,
        likes: null,
        isRealMetrics: false,
        isRssEstimated: true,
        isExtendedOnly: true,
        postType,
        link: extra.link,
        topKeywords: extractKeywords(extra.title, ''),
        searchKeyword,
        keywordCandidates,
        naverRank: null,
        naverRankStatus: 'pending',
        rankText: '진단 대기',
        statusBadge: '실시간 진단 필요',
        diagnosticNote: '실본문 딥진단 또는 순위 진단을 실행하세요.',
        naverUnifiedMobileUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
          searchKeyword
        )}`,
        naverUnifiedPcUrl: `https://search.naver.com/search.naver?where=nexearch&sm=top_hty&query=${encodeURIComponent(
          searchKeyword
        )}`,
        naverSearchUrl: `https://m.search.naver.com/search.naver?where=m&sm=mtp_hty.top&query=${encodeURIComponent(
          searchKeyword
        )}`,
        naverBlogSearchUrl: `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodeURIComponent(
          extra.title
        )}`,
      });
    }

    if (posts.length === 0) return null;

    // C-Rank 주제 집중도 & 실제 30일 발행 빈도 계산
    const catCount: Record<string, number> = {};
    let recent30dPosts = 0;
    const nowMs = Date.now();

    posts.forEach((p) => {
      catCount[p.postType] = (catCount[p.postType] || 0) + 1;
      const d = new Date(p.publishedAt.replace(/\./g, '-'));
      if (!isNaN(d.getTime()) && nowMs - d.getTime() <= 30 * 86400000) {
        recent30dPosts++;
      }
    });

    const sortedCats = Object.entries(catCount).sort((a, b) => b[1] - a[1]);
    const dominantCategory = sortedCats[0]?.[0] || '일상·리뷰';
    const topicConsistency = Math.round(((sortedCats[0]?.[1] || 0) / posts.length) * 100);

    const measurablePosts = posts.filter((p) => !p.isExtendedOnly);
    const statsPool = measurablePosts.length > 0 ? measurablePosts : posts;

    const avgDwell = Math.round(statsPool.reduce((acc, cur) => acc + cur.dwellSeconds, 0) / statsPool.length);
    const avgCharCount = Math.round(statsPool.reduce((acc, cur) => acc + cur.charCount, 0) / statsPool.length);
    const avgImageCount = Number(
      (statsPool.reduce((acc, cur) => acc + cur.imageCount, 0) / statsPool.length).toFixed(1)
    );
    const gifUsageRate = Math.round((statsPool.filter((p) => p.gifCount > 0).length / statsPool.length) * 100);

    const neighborCount = meta?.neighborCount && meta.neighborCount > 0 ? meta.neighborCount : 0;
    const totalVisitors = meta?.totalVisitors && meta.totalVisitors > 0 ? meta.totalVisitors : 0;
    const avgDailyVisitors = meta?.todayVisitors && meta.todayVisitors > 0 ? meta.todayVisitors : 0;

    // 실데이터 기반 레이더 5대 점수 계산
    const qualityScore = Math.min(96, Math.max(45, Math.round(avgCharCount / 32 + topicConsistency * 0.3)));
    const activityScore = Math.min(99, Math.max(30, Math.round(recent30dPosts * 4.5 + 25)));
    const communicationScore =
      neighborCount > 0
        ? Math.min(96, Math.max(35, Math.round(Math.log10(neighborCount + 10) * 24)))
        : 62;
    const inflowScore =
      avgDailyVisitors > 0
        ? Math.min(98, Math.max(30, Math.round(Math.log10(avgDailyVisitors + 10) * 28)))
        : 64;
    const exposureScore = Math.min(92, Math.max(45, Math.round((qualityScore + topicConsistency) / 2)));

    const legacyLevelScore = Math.min(
      92,
      Math.max(25, Math.round((qualityScore + activityScore + communicationScore + inflowScore) / 4))
    );
    const legacyLevel = scoreToLegacyLevel(legacyLevelScore);

    const recent30Tiles: PostRankStatus[] = posts.slice(0, 30).map((p) => p.naverRankStatus || 'pending');

    // 직전 스냅샷 메타 확인
    const prevSnap = loadNaverSnapshot(blogId);

    return {
      blogId,
      blogNo: meta?.blogNo,
      nickname,
      category: dominantCategory,
      avatarUrl,
      isRealData: true,
      neighborCount,
      postCount: Math.max(posts.length, Math.round(neighborCount / 8)),
      totalVisitors,
      avgDailyVisitors,
      monthlyPostCount: recent30dPosts,
      topicConsistency,
      avgCharCount,
      avgImageCount,
      gifUsageRate,
      scraps: 0,
      createdDate: '실시간 RSS 수집',
      firstPostDate: posts[posts.length - 1]?.publishedAt || '-',
      gScoreRank: calculateMyBlogRankEstimate(blogId, posts.length).rank,
      blaiRank: calculateMyBlogRankEstimate(blogId, posts.length).rank,
      exposedKeywords: Math.max(15, posts.length * 2),
      legacyLevel,
      legacyLevelScore,
      baseLegacyLevelScore: legacyLevelScore,
      radarScores: {
        quality: qualityScore,
        exposure: exposureScore,
        communication: communicationScore,
        inflow: inflowScore,
        activity: activityScore,
        totalBalance: Math.round(
          (qualityScore + exposureScore + communicationScore + inflowScore + activityScore) / 5
        ),
      },
      recent30Tiles,
      tileStats: {
        rank1: 0,
        rank2_30: 0,
        smartblock_miss: 0,
        total_missing: 0,
        pending: recent30Tiles.length,
      },
      posts,
      prescription: {
        dwellDiagnosis: `최근 ${posts.length}편 기준 평균 예상 체류시간은 ${avgDwell}초, 주제 집중도(C-Rank)는 ${topicConsistency}%입니다. 각 글의 [실본문 딥진단]을 누르면 실제 본문·금칙어·1~3위 경쟁글 격차까지 실측합니다.`,
        gifTip:
          gifUsageRate < 30
            ? `현재 움직이는 움짤(GIF) 활용률이 ${gifUsageRate}%로 낮습니다. 핵심 구간에 3~5초 움짤 1~2개를 배치하면 D.I.A. 체류시간 점수가 크게 올라갑니다.`
            : `움짤(GIF) 활용률이 ${gifUsageRate}%로 우수합니다! 상위 1~3위 경쟁글 비교를 통해 분량과 키워드 배치까지 맞춰보세요.`,
        foodExperienceRate: Math.min(96, Math.max(55, Math.round(legacyLevelScore * 1.2))),
        beautyExperienceRate: Math.min(93, Math.max(50, Math.round(legacyLevelScore * 1.12))),
        feeExperienceRate: Math.min(88, Math.max(35, Math.round(legacyLevelScore * 0.92))),
      },
      snapshotMeta: {
        prevSavedAt: prevSnap?.savedAt || null,
        improvedCount: 0,
        droppedCount: 0,
        newMissingCount: 0,
      },
    };
  } catch (e) {
    console.error('XML Parse Error:', e);
    return null;
  }
}
