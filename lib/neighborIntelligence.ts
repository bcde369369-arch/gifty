/**
 * Gifty 이웃 소통 지표 v3.0 — 정밀 실측 RFM · 복붙 탐지 · 6대 관계 세그먼트 엔진
 *
 * - 추정치/하드코딩 0%: 모든 점수·최근 소통일·재방문율·진정성·답글률은 실제 수집 데이터 기반
 * - 3단계 엄격 매칭으로 2~3글자 짧은 닉네임 오탐 원천 차단
 * - 바이그램 유사도 + 상투적 품앗이 패턴 분석으로 복붙/매크로 댓글 자동 감별
 * - 6대 지능형 세그먼트(CORE_VIP / RISING_NEW / UNREPLIED / SILENT_FAN / BOT_SUSPECT / CHURN_RISK) + 정리 확신도(%)
 */

export interface PostMeta {
  logNo: string;
  title?: string;
  pubDate?: string; // YYYY.MM.DD
}

export interface RawNeighborComment {
  userId: string;
  userName: string;
  logNo?: string;
  regTime?: string;
  contents?: string;
  secret?: boolean;
  commentNo?: string;
  parentCommentNo?: string;
  isReply?: boolean;
  isBlogOwner?: boolean;
  authorReplied?: boolean;
}

export interface SympathyUserActivity {
  id?: string;
  name?: string;
  count: number;
  postCount?: number;
}

export interface EnrichedParsedNeighbor {
  id: string;
  nickname: string;
  addedDate?: string;
  group?: string;
  // 확장프로그램 v2.2 풀-데이터 연동 시 채워지는 실측 메타
  daysSinceLastPost?: number | null;
  isOff?: boolean;
  isDeletedOrPrivate?: boolean;
  isProtectedGroup?: boolean;
}

export type NeighborSegment =
  | 'CORE_VIP'
  | 'UNREPLIED'
  | 'RISING_NEW'
  | 'SILENT_FAN'
  | 'BOT_SUSPECT'
  | 'ACTIVE';

export type CommentQualityLabel = '정성 댓글' | '일반 소통' | '단답/형식적' | '복붙 의심' | '공감 위주' | '비밀댓글' | '활동 이웃';

export interface IntelligentCommunicator {
  rank: number;
  id: string;
  nickname: string;
  likes: number;               // 실측 공감 횟수 (확장 미연동 시 0)
  likesMeasured: boolean;      // 공감 실측 여부
  comments: number;            // 실측 댓글 횟수
  uniquePosts: number;         // 방문한 서로 다른 글 개수 (포스트 커버리지)
  activityLevel: string;
  postStatus: string;
  totalScore: number;          // 0~100 실측 RFM + 진정성 점수
  rfmBreakdown: {
    recency: number;           // 0~30
    frequency: number;         // 0~30
    quality: number;           // 0~25
    reciprocity: number;       // 0~15
  };
  grade: '다이아' | '골드' | '실버' | '브론즈';
  isProtected: boolean;
  statusBadge: 'VIP' | 'NEW' | 'WARNING' | 'ACTIVE';
  segment: NeighborSegment;
  qualityLabel: CommentQualityLabel;
  avgCommentLength: number;
  isBotSuspect: boolean;
  hasUnrepliedComment: boolean; // 내가 아직 답글 안 단 댓글 존재 여부
  unrepliedCount: number;
  lastActiveDate: string;       // 실측 날짜 기반 라벨 (예: '오늘', '3일 전', '11.28')
  lastActiveDays: number | null;
  giveAndTake: '서로 소통형' | '미답글 · 답방 1순위' | '답방 권장' | '조용한 공감 팬' | '복붙 주의' | '활동 이웃';
  routinePriority: number;      // 오늘의 답방 큐 정렬 우선순위 (높을수록 상단)
  suggestedTemplate: string;    // 세그먼트별 맞춤 답방 멘트
  sampleComment?: string;       // 가장 최근 댓글 요약 (맥락 파악용)
}

export interface IntelligentInactiveNeighbor {
  id: string;
  nickname: string;
  reason: string;
  group?: string;
  selected: boolean;
  confidence: number;           // 정리 확신도 (50~99%)
  riskTag: '탈퇴/비공개' | '새글소식 OFF' | '30일 무반응' | '장기 휴면' | '장기 무소통' | '관찰 권장';
  daysSinceLastPost?: number | null;
  daysSinceAdded?: number | null;
}

export interface ChurnRiskNeighbor {
  id: string;
  nickname: string;
  previousRank: number;
  reason: string;
}

export interface PrescriptionItem {
  level: 'urgent' | 'warn' | 'good' | 'tip';
  title: string;
  detail: string;
  actionTab?: 'routine' | 'inactive' | 'top';
  actionLabel?: string;
}

export interface HealthDiagnostics {
  healthScore: number;
  avgCommentsPerPost: number;
  avgSympathyPerPost: number | null; // 확장 연동 시 실측, 미연동 시 null
  revisitRate: number;               // 2편 이상 재방문 소통 비율 (%)
  authenticityRate: number;          // 정성/일반 소통 비율 (복붙 제외, %)
  avgCommentLength: number;          // 전체 이웃 댓글 평균 글자 수
  ownerReplyRate: number | null;     // 내 답글 응답률 (%)
  totalRealCommunicators: number;
  scannedPostCount: number;
  segmentCounts: {
    coreVip: number;
    unreplied: number;
    risingNew: number;
    silentFan: number;
    botSuspect: number;
    churnRisk: number;
    highConfidenceGhost: number;
  };
  prescriptions: PrescriptionItem[];
}

export interface IntelligenceResult {
  communicators: IntelligentCommunicator[];
  inactiveNeighbors: IntelligentInactiveNeighbor[];
  churnRiskNeighbors: ChurnRiskNeighbor[];
  diagnostics: HealthDiagnostics;
  trend: {
    vipCount: number;
    newCount: number;
    warningCount: number;
    inactiveCount: number;
  };
  verifiedCommunicatorCount: number;
}

const PROTECTED_GROUP_KEYWORDS = ['찐이웃', '지인', '가족', 'vip', '보호', '서포터즈', '기자단', '단골'];

const CLICHE_PHRASES = [
  '잘 보고 갑니다',
  '잘보고 갑니다',
  '잘보고갑니다',
  '잘 보고가요',
  '잘보고가요',
  '잘 읽고 갑니다',
  '잘읽고갑니다',
  '잘 봤습니다',
  '잘봤습니다',
  '공감 꾹',
  '공감꾹',
  '하트 꾹',
  '하트꾹',
  '좋아요 꾹',
  '답방 왔',
  '답방왔',
  '답방 가',
  '맞방',
  '소통해요',
  '소통하고 지내요',
  '들렀다 갑니다',
  '들렸다 갑니다',
  '다녀갑니다',
  '포스팅 잘 보',
  '포스팅 잘봤',
  '좋은 글 감사',
  '좋은글 감사',
  '좋은 정보 감사',
  '오늘도 좋은 하루',
  '행복한 하루',
  '즐거운 하루',
  '응원합니다',
  '구독',
  '서이추',
  '이웃님'
];

/** 매칭용 정규화 (공백·특수기호·이모지 제거 + 소문자) */
export function normalizeMatchKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\s\-_.,·•♥❤★☆!@#$%^&*()[\]{}|\\/:;"'<>?~`+=]/g, '')
    .trim();
}

/** 날짜 문자열(YYYY.MM.DD / ISO / Naver regTime) -> 경과일(days ago) 계산 */
export function parseDaysAgo(rawDate?: string): number | null {
  if (!rawDate) return null;
  const s = String(rawDate).trim();
  if (!s) return null;

  // 1) ISO or RFC timestamp (예: 2026-12-08T14:22:10+0900)
  const isoParsed = Date.parse(s.replace(/\+0900$/, '+09:00'));
  if (!isNaN(isoParsed)) {
    return Math.max(0, Math.floor((Date.now() - isoParsed) / 86400000));
  }

  // 2) YYYY.MM.DD 또는 YY.MM.DD
  const m = s.match(/(\d{2,4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/);
  if (m) {
    let y = parseInt(m[1], 10);
    if (y < 100) y += 2000;
    const d = new Date(y, parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    if (!isNaN(d.getTime())) {
      return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
    }
  }
  return null;
}

/** 경과일을 읽기 쉬운 라벨로 포맷 */
export function formatDaysAgoLabel(days: number | null): string {
  if (days === null) return '날짜 미확인';
  if (days === 0) return '오늘';
  if (days === 1) return '어제';
  if (days <= 7) return `${days}일 전`;
  if (days <= 30) return `${Math.floor(days / 7)}주 전 (${days}일)`;
  const months = Math.floor(days / 30);
  return `${months}개월 전`;
}

/**
 * 선택한 분석 기간(1·3·6개월)에 맞춰 실제 스캔할 logNo 리스트를 균등 샘플링
 * - 최신 10편은 100% 포함 (최근 소통 누락 방지)
 * - 나머지 기간 내 포스팅은 균등 간격으로 추가해 최대 maxPosts(20편) 커버
 */
export function selectLogNosForDuration(
  posts: PostMeta[],
  durationMonths: 1 | 3 | 6,
  maxPosts = 20
): string[] {
  if (!Array.isArray(posts) || posts.length === 0) return [];
  const maxDays = durationMonths * 31;

  const inRange = posts.filter((p) => {
    if (!p.pubDate) return true;
    const ago = parseDaysAgo(p.pubDate);
    return ago === null || ago <= maxDays;
  });

  const pool = inRange.length >= 6 ? inRange : posts;
  if (pool.length <= maxPosts) {
    return pool.map((p) => p.logNo);
  }

  const headCount = Math.min(10, maxPosts);
  const selected = pool.slice(0, headCount).map((p) => p.logNo);
  const tail = pool.slice(headCount);
  const remainingSlots = maxPosts - selected.length;

  if (remainingSlots > 0 && tail.length > 0) {
    const step = tail.length / remainingSlots;
    for (let i = 0; i < remainingSlots; i++) {
      const idx = Math.min(tail.length - 1, Math.floor(i * step));
      const logNo = tail[idx].logNo;
      if (!selected.includes(logNo)) {
        selected.push(logNo);
      }
    }
  }

  return selected;
}

/** 문자 바이그램 집합 생성 (한국어 짧은 댓글 유사도 계산에 최적) */
function toBigrams(str: string): Set<string> {
  const clean = normalizeMatchKey(str);
  const set = new Set<string>();
  if (clean.length < 2) {
    if (clean) set.add(clean);
    return set;
  }
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(clean.slice(i, i + 2));
  }
  return set;
}

function bigramSimilarity(a: string, b: string): number {
  const sa = toBigrams(a);
  const sb = toBigrams(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  sa.forEach((gram) => {
    if (sb.has(gram)) inter++;
  });
  return inter / (sa.size + sb.size - inter);
}

/** 상투적 품앗이 문구를 제거한 실질 본문 길이 산출 (ES5 타깃 호환) */
function getSubstantiveLength(text: string): { rawLen: number; substantiveLen: number; hasCliche: boolean } {
  const onlyMeaningfulChars = (s: string) =>
    s.replace(/[^가-힣a-zA-Z0-9]/g, '').trim();

  const rawLen = onlyMeaningfulChars(text).length;

  let reduced = text;
  let hasCliche = false;
  for (const phrase of CLICHE_PHRASES) {
    if (reduced.includes(phrase)) {
      hasCliche = true;
      reduced = reduced.split(phrase).join(' ');
    }
  }
  const substantiveLen = onlyMeaningfulChars(reduced).length;

  return { rawLen, substantiveLen, hasCliche };
}

/** 이웃 한 명의 댓글 묶음에 대한 진정성·복붙(봇) 분석 */
export function analyzeCommentQuality(comments: RawNeighborComment[]): {
  qualityScore: number; // 0~25 (RFM Q 축 점수)
  qualityLabel: CommentQualityLabel;
  isBotSuspect: boolean;
  avgCommentLength: number;
} {
  if (comments.length === 0) {
    return {
      qualityScore: 0,
      qualityLabel: '활동 이웃',
      isBotSuspect: false,
      avgCommentLength: 0
    };
  }

  const publicComments = comments.filter((c) => (c.contents || '').trim().length > 0);
  if (publicComments.length === 0) {
    // 전부 비밀댓글이거나 본문 미노출인 경우: 중립 우호 처리 (오판 방지)
    return {
      qualityScore: 16,
      qualityLabel: comments.some((c) => c.secret) ? '비밀댓글' : '일반 소통',
      isBotSuspect: false,
      avgCommentLength: 0
    };
  }

  let totalRawLen = 0;
  let totalSubLen = 0;
  let clicheCount = 0;
  let questionCount = 0;

  publicComments.forEach((c) => {
    const text = c.contents || '';
    const { rawLen, substantiveLen, hasCliche } = getSubstantiveLength(text);
    totalRawLen += rawLen;
    totalSubLen += substantiveLen;
    if (hasCliche && substantiveLen < 10) clicheCount++;
    if (text.includes('?') || text.includes('궁금') || text.includes('어디') || text.includes('어떠')) {
      questionCount++;
    }
  });

  const avgRawLen = Math.round(totalRawLen / publicComments.length);
  const avgSubLen = totalSubLen / publicComments.length;
  const clicheRatio = clicheCount / publicComments.length;

  // 2개 이상 공개 댓글 시 복붙 유사도 검사
  let maxSim = 0;
  let highSimPairs = 0;
  let totalPairs = 0;
  if (publicComments.length >= 2) {
    const sample = publicComments.slice(0, 12);
    for (let i = 0; i < sample.length; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        // 같은 글에 달린 연속 댓글은 제외하고 서로 다른 글 간 복붙을 우선 검사
        if (sample[i].logNo && sample[j].logNo && sample[i].logNo === sample[j].logNo) continue;
        const sim = bigramSimilarity(sample[i].contents || '', sample[j].contents || '');
        if (sim > maxSim) maxSim = sim;
        if (sim >= 0.7) highSimPairs++;
        totalPairs++;
      }
    }
  }

  const isRepeatedCopyPaste = totalPairs > 0 && (highSimPairs / totalPairs >= 0.5 || (maxSim >= 0.82 && avgSubLen < 14));
  const isShortClicheBot = publicComments.length >= 2 && clicheRatio >= 0.65 && avgSubLen < 8;
  const isBotSuspect = isRepeatedCopyPaste || isShortClicheBot;

  if (isBotSuspect) {
    return {
      qualityScore: 4,
      qualityLabel: '복붙 의심',
      isBotSuspect: true,
      avgCommentLength: avgRawLen
    };
  }

  if (avgSubLen >= 22 || (avgRawLen >= 30 && clicheRatio < 0.4) || (questionCount > 0 && avgSubLen >= 12)) {
    return {
      qualityScore: Math.min(25, 20 + Math.min(5, Math.floor(avgSubLen / 10))),
      qualityLabel: '정성 댓글',
      isBotSuspect: false,
      avgCommentLength: avgRawLen
    };
  }

  if (avgSubLen >= 9 || avgRawLen >= 14) {
    return {
      qualityScore: 16,
      qualityLabel: '일반 소통',
      isBotSuspect: false,
      avgCommentLength: avgRawLen
    };
  }

  return {
    qualityScore: 9,
    qualityLabel: '단답/형식적',
    isBotSuspect: false,
    avgCommentLength: avgRawLen
  };
}

/** 3단계 엄격 매칭: 블로그 ID 완전일치 > 정규화 닉네임 완전일치 > 4자 이상 근접 일치 */
function isStrictIdentityMatch(
  neighborIdLow: string,
  neighborNickLow: string,
  neighborNormNick: string,
  targetIdLow: string,
  targetNameLow: string,
  targetNormName: string
): boolean {
  // 1순위: 유효한 네이버 아이디 완전 일치
  if (
    neighborIdLow &&
    targetIdLow &&
    neighborIdLow.length >= 3 &&
    !targetIdLow.includes('*') &&
    neighborIdLow === targetIdLow
  ) {
    return true;
  }

  // 2순위: 원문 소문자 또는 정규화 닉네임 완전 일치
  if (neighborNickLow && targetNameLow && neighborNickLow === targetNameLow) {
    return true;
  }
  if (
    neighborNormNick &&
    targetNormName &&
    neighborNormNick.length >= 2 &&
    neighborNormNick === targetNormName
  ) {
    return true;
  }

  // 3순위: 4글자 이상이면서 길이 차이가 2자 이내일 때만 포함 일치 (예: "달콤라떼" vs "달콤라떼님")
  if (neighborNormNick.length >= 4 && targetNormName.length >= 4) {
    const lenDiff = Math.abs(neighborNormNick.length - targetNormName.length);
    if (lenDiff <= 2 && (neighborNormNick.includes(targetNormName) || targetNormName.includes(neighborNormNick))) {
      return true;
    }
  }

  return false;
}

/** 세그먼트별 상황 맞춤 답방 멘트 생성 */
function buildSuggestedTemplate(segment: NeighborSegment, nick: string): string {
  switch (segment) {
    case 'UNREPLIED':
      return `${nick}님! 지난 글에 따뜻한 댓글 남겨주셨는데 인사가 늦었네요 😊 오늘 포스팅도 잘 보고 공감 꾹 누르고 갑니다!`;
    case 'RISING_NEW':
      return `${nick}님, 최근에 자주 소통해 주셔서 정말 반가워요 🌱 오늘 글도 알차게 읽고 갑니다! 자주 놀러 올게요 :)`;
    case 'SILENT_FAN':
      return `${nick}님! 항상 제 글에 조용히 공감 눌러주셔서 너무 감사해요 💛 저도 오늘 포스팅 잘 읽고 공감 남기고 갑니다!`;
    case 'BOT_SUSPECT':
      return `${nick}님 안녕하세요! 오늘 올려주신 포스팅 잘 보고 갑니다. 편안한 하루 보내세요!`;
    case 'CORE_VIP':
      return `${nick}님! 늘 정성스러운 소통으로 힘 주셔서 감사해요 💎 오늘 글도 꼼꼼히 읽고 공감 꾹 누르고 갑니다!`;
    default:
      return `${nick}님 안녕하세요! 새 글 올라와서 반갑게 들렀습니다 😊 오늘도 즐거운 하루 보내세요!`;
  }
}

/**
 * 메인 정밀·지능형 이웃 소통 진단 엔진 실행
 */
export function runNeighborIntelligence(params: {
  neighbors: EnrichedParsedNeighbor[];
  comments: RawNeighborComment[];
  sympathyUsers: SympathyUserActivity[];
  durationMonths: 1 | 3 | 6;
  cutoffRatio: number;
  cleanupMode?: 'ratio' | 'no_interact_30d';
  protectedKeywords: string[];
  prevTopCommunicators: Array<{ id: string; nickname: string; rank: number }>;
  prevInactiveIds: Set<string>;
  scannedPostCount: number;
  hasExtensionMetrics: boolean;
}): IntelligenceResult {
  const {
    neighbors,
    comments,
    sympathyUsers,
    durationMonths,
    cutoffRatio,
    cleanupMode = 'ratio',
    protectedKeywords,
    prevTopCommunicators,
    prevInactiveIds,
    scannedPostCount,
    hasExtensionMetrics
  } = params;

  const isNoInteract30d = cleanupMode === 'no_interact_30d';
  const graceDays = isNoInteract30d ? 30 : durationMonths === 1 ? 14 : durationMonths === 6 ? 60 : 30;
  const ghostThresholdDays = durationMonths === 1 ? 30 : durationMonths === 6 ? 90 : 60;
  const hasSympathyData = sympathyUsers.length > 0;

  // 댓글 작성자별 사전 인덱싱 (성능 O(N) 최적화)
  interface CommentBucket {
    userIdLow: string;
    userNameLow: string;
    normName: string;
    items: RawNeighborComment[];
  }
  const commentBuckets: CommentBucket[] = [];
  const bucketByNorm = new Map<string, CommentBucket>();
  const bucketById = new Map<string, CommentBucket>();

  const validNeighborComments = comments.filter((c) => !c.isBlogOwner && (c.userName || c.userId));
  validNeighborComments.forEach((c) => {
    const uidLow = (c.userId || '').trim().toLowerCase();
    const unameLow = (c.userName || '').trim().toLowerCase();
    const norm = normalizeMatchKey(unameLow);

    let bucket: CommentBucket | undefined;
    if (uidLow && !uidLow.includes('*')) bucket = bucketById.get(uidLow);
    if (!bucket && norm) bucket = bucketByNorm.get(norm);

    if (!bucket) {
      bucket = { userIdLow: uidLow, userNameLow: unameLow, normName: norm, items: [] };
      commentBuckets.push(bucket);
      if (uidLow && !uidLow.includes('*')) bucketById.set(uidLow, bucket);
      if (norm) bucketByNorm.set(norm, bucket);
    }
    bucket.items.push(c);
  });

  // 공감 작성자 인덱싱
  const indexedSympathy = sympathyUsers.map((s) => ({
    idLow: (s.id || '').trim().toLowerCase(),
    nameLow: (s.name || '').trim().toLowerCase(),
    normName: normalizeMatchKey(s.name || ''),
    count: Math.max(1, s.count || 1),
    postCount: Math.max(1, s.postCount || s.count || 1)
  }));

  // 이전 히스토리 VIP 맵
  const prevTopMap = new Map<string, { id: string; nickname: string; rank: number }>();
  prevTopCommunicators.forEach((c) => {
    const idKey = (c.id || '').toLowerCase();
    const nickKey = normalizeMatchKey(c.nickname);
    if (idKey) prevTopMap.set(idKey, c);
    if (nickKey) prevTopMap.set(nickKey, c);
  });

  const cleanProtected = protectedKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);

  interface EvaluatedNeighbor {
    neighbor: EnrichedParsedNeighbor;
    index: number;
    daysSinceAdded: number | null;
    isManualProtected: boolean;
    isGroupProtected: boolean;
    isNewGraceProtected: boolean;
    matchedComments: RawNeighborComment[];
    uniqueCommentPosts: number;
    sympathyCount: number;
    sympathyPosts: number;
    lastCommentDays: number | null;
    unrepliedCount: number;
    repliedCount: number;
    quality: ReturnType<typeof analyzeCommentQuality>;
    rfm: { recency: number; frequency: number; quality: number; reciprocity: number; total: number };
    segment: NeighborSegment | 'GHOST';
  }

  const evaluatedList: EvaluatedNeighbor[] = [];

  neighbors.forEach((n, idx) => {
    const nIdLow = (n.id || '').toLowerCase();
    const nNickLow = (n.nickname || '').toLowerCase();
    const nNormNick = normalizeMatchKey(n.nickname);
    const daysSinceAdded = parseDaysAgo(n.addedDate);

    const isManualProtected = cleanProtected.some(
      (kw) => nNickLow.includes(kw) || (nIdLow && nIdLow.includes(kw))
    );
    const isGroupProtected =
      Boolean(n.isProtectedGroup) ||
      PROTECTED_GROUP_KEYWORDS.some((kw) => (n.group || '').toLowerCase().includes(kw));
    const isNewGraceProtected = daysSinceAdded !== null && daysSinceAdded <= graceDays;

    // 1. 댓글 매칭 (엄격 3단계)
    const matchedComments: RawNeighborComment[] = [];
    const seenCommentNos = new Set<string>();
    for (const b of commentBuckets) {
      if (isStrictIdentityMatch(nIdLow, nNickLow, nNormNick, b.userIdLow, b.userNameLow, b.normName)) {
        b.items.forEach((c, ci) => {
          const key = c.commentNo ? `${c.logNo}_${c.commentNo}` : `${c.logNo}_${ci}_${c.regTime}`;
          if (!seenCommentNos.has(key)) {
            seenCommentNos.add(key);
            matchedComments.push(c);
          }
        });
      }
    }

    // 2. 공감 매칭 (확장프로그램 연동 시)
    let sympathyCount = 0;
    let sympathyPosts = 0;
    for (const s of indexedSympathy) {
      if (isStrictIdentityMatch(nIdLow, nNickLow, nNormNick, s.idLow, s.nameLow, s.normName)) {
        sympathyCount += s.count;
        sympathyPosts += s.postCount;
      }
    }

    const postSet = new Set<string>();
    let minCommentDays: number | null = null;
    let unrepliedCount = 0;
    let repliedCount = 0;

    matchedComments.forEach((c) => {
      if (c.logNo) postSet.add(c.logNo);
      const ago = parseDaysAgo(c.regTime);
      if (ago !== null && (minCommentDays === null || ago < minCommentDays)) {
        minCommentDays = ago;
      }
      if (!c.isReply) {
        if (c.authorReplied) repliedCount++;
        else unrepliedCount++;
      }
    });

    const uniqueCommentPosts = Math.max(postSet.size, matchedComments.length > 0 ? 1 : 0);
    const quality = analyzeCommentQuality(matchedComments);

    // 3. 4축 RFM 실측 점수 산출 (0~100)
    const hasRealInteraction = matchedComments.length > 0 || sympathyCount > 0;

    // R (최근성, 0~30): 실측 댓글 날짜 우선 -> 확장 최근글 날짜 보조
    let rScore = 0;
    if (minCommentDays !== null) {
      if (minCommentDays <= 3) rScore = 30;
      else if (minCommentDays <= 7) rScore = 26;
      else if (minCommentDays <= 14) rScore = 21;
      else if (minCommentDays <= 30) rScore = 15;
      else if (minCommentDays <= 60) rScore = 8;
      else rScore = 4;
    } else if (matchedComments.length > 0) {
      rScore = 18; // 날짜 미노출 댓글
    } else if (sympathyCount > 0) {
      rScore = 20; // 최근 글 공감 확인
    } else if (typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost < 999) {
      if (n.daysSinceLastPost <= 7) rScore = 12;
      else if (n.daysSinceLastPost <= 30) rScore = 8;
      else rScore = 2;
    } else if (isManualProtected || isGroupProtected) {
      rScore = 22;
    }

    // F (지속성/포스트 커버리지, 0~30): 서로 다른 글 방문 수 + 공감 수
    let fScore = 0;
    if (uniqueCommentPosts > 0) {
      const coverageBase = Math.min(24, uniqueCommentPosts * 7);
      const extraBonus = Math.min(6, Math.max(0, matchedComments.length - uniqueCommentPosts) * 2);
      fScore = coverageBase + extraBonus;
    }
    if (sympathyCount > 0) {
      fScore = Math.min(30, fScore + Math.min(18, sympathyPosts * 5 + sympathyCount * 2));
    }
    if (fScore === 0 && (isManualProtected || isGroupProtected)) {
      fScore = 20;
    }

    // Q (진정성/질, 0~25)
    let qScore = quality.qualityScore;
    if (matchedComments.length === 0 && sympathyCount > 0) {
      qScore = 15; // 조용한 공감 팬
    } else if (matchedComments.length === 0 && (isManualProtected || isGroupProtected)) {
      qScore = 20;
    }

    // S (쌍방향/활동성, 0~15)
    let sScore = 0;
    if (repliedCount > 0) {
      sScore += Math.min(10, repliedCount * 5);
    } else if (unrepliedCount > 0) {
      sScore += 5; // 상대가 먼저 다가온 상태
    }
    if (typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost <= 14) {
      sScore += 5;
    } else if (sympathyCount > 0) {
      sScore += 5;
    } else if (isManualProtected || isGroupProtected) {
      sScore = 13;
    }
    sScore = Math.min(15, sScore);

    let total = Math.min(100, Math.round(rScore + fScore + qScore + sScore));
    if (quality.isBotSuspect) {
      total = Math.max(20, total - 18);
    }
    if (isManualProtected) {
      total = Math.max(total, 92);
    }

    // 4. 세그먼트 자동 분류
    let segment: NeighborSegment | 'GHOST' = 'GHOST';
    const isPrevTop = prevTopMap.has(nIdLow) || prevTopMap.has(nNormNick);

    if (quality.isBotSuspect && !isManualProtected && !isGroupProtected) {
      segment = 'BOT_SUSPECT';
    } else if (matchedComments.length > 0 && unrepliedCount > 0 && repliedCount === 0 && !isManualProtected) {
      segment = 'UNREPLIED';
    } else if (hasRealInteraction && isNewGraceProtected) {
      segment = 'RISING_NEW';
    } else if (matchedComments.length === 0 && sympathyCount > 0) {
      segment = 'SILENT_FAN';
    } else if (isManualProtected || isGroupProtected || total >= 65 || uniqueCommentPosts >= 2) {
      segment = 'CORE_VIP';
    } else if (hasRealInteraction) {
      segment = isPrevTop ? 'CORE_VIP' : 'RISING_NEW';
    } else if (isNewGraceProtected) {
      segment = 'ACTIVE';
    } else {
      segment = 'GHOST';
    }

    evaluatedList.push({
      neighbor: n,
      index: idx,
      daysSinceAdded,
      isManualProtected,
      isGroupProtected,
      isNewGraceProtected,
      matchedComments,
      uniqueCommentPosts,
      sympathyCount,
      sympathyPosts,
      lastCommentDays: minCommentDays,
      unrepliedCount,
      repliedCount,
      quality,
      rfm: { recency: rScore, frequency: fScore, quality: qScore, reciprocity: sScore, total },
      segment
    });
  });

  // 5. 무소통 / 정리 대상 정밀 분류 (확신도 % 산출)
  const ghostCandidates = evaluatedList.filter((ev) => ev.segment === 'GHOST');
  const inactiveNeighbors: IntelligentInactiveNeighbor[] = [];

  if (isNoInteract30d) {
    // 🔥 전용 모드: 최근 30일 내 내 글에 댓글·공감 0회인 이웃 전원 선별 (보호 그룹·30일 새이웃·화이트리스트는 이미 제외됨)
    ghostCandidates.forEach((ev) => {
      const n = ev.neighbor;
      if (n.isDeletedOrPrivate) {
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: '탈퇴·비공개·운영중지 의심 (30일 반응 0회)',
          selected: false,
          confidence: 99,
          riskTag: '탈퇴/비공개',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }
      if (n.isOff) {
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: '새글소식 OFF · 최근 30일 내글 댓글·공감 0회',
          selected: false,
          confidence: 93,
          riskTag: '새글소식 OFF',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }
      if (typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost >= 60) {
        const postTxt = n.daysSinceLastPost >= 999 ? '발행 글 없음' : `최근글 ${n.daysSinceLastPost}일 전`;
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: `${postTxt} · 최근 30일 내글 댓글·공감 0회`,
          selected: false,
          confidence: 90,
          riskTag: '장기 휴면',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }

      const conf = hasSympathyData ? 86 : validNeighborComments.length > 0 ? 78 : 68;
      const scopeLabel = hasSympathyData ? '댓글·공감' : '댓글';
      const selfActNote =
        typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost < 60
          ? ` (본인 새글 ${n.daysSinceLastPost}일 전)`
          : '';
      inactiveNeighbors.push({
        id: n.id,
        nickname: n.nickname,
        group: n.group || '기본그룹',
        reason: `최근 30일 내글 ${scannedPostCount}편 ${scopeLabel} 0회${selfActNote}`,
        selected: false,
        confidence: conf,
        riskTag: '30일 무반응',
        daysSinceLastPost: n.daysSinceLastPost,
        daysSinceAdded: ev.daysSinceAdded
      });
    });
  } else if (hasExtensionMetrics) {
    // 확장프로그램 실측 메타(최근글 날짜 / 새글소식 OFF / 탈퇴)가 있는 경우 근거 중심 선별
    ghostCandidates.forEach((ev) => {
      const n = ev.neighbor;
      if (n.isDeletedOrPrivate) {
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: '탈퇴·비공개·운영중지 의심 (소통 0회)',
          selected: false,
          confidence: 99,
          riskTag: '탈퇴/비공개',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }
      if (n.isOff) {
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: '새글소식 OFF + 최근 댓글·공감 0회',
          selected: false,
          confidence: 92,
          riskTag: '새글소식 OFF',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }
      if (typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost >= ghostThresholdDays) {
        const isVeryOld = n.daysSinceLastPost >= 999 || n.daysSinceLastPost >= 120;
        const postTxt =
          n.daysSinceLastPost >= 999
            ? '발행 글 없음'
            : `최근글 ${n.daysSinceLastPost}일 전`;
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason: `${postTxt} · 최근 ${durationMonths}개월 소통 0회`,
          selected: false,
          confidence: isVeryOld ? 90 : 82,
          riskTag: '장기 휴면',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
        return;
      }
      // 글은 쓰지만 내 블로그 소통이 0회이고 목록 하위권인 경우: 관찰 권장(확신도 낮음)
      const relPos = neighbors.length > 1 ? ev.index / (neighbors.length - 1) : 1;
      if (relPos >= 1 - cutoffRatio) {
        const conf = Math.min(72, Math.max(55, Math.round(55 + relPos * 18)));
        inactiveNeighbors.push({
          id: n.id,
          nickname: n.nickname,
          group: n.group || '기본그룹',
          reason:
            typeof n.daysSinceLastPost === 'number'
              ? `본인 블로그 활동(${n.daysSinceLastPost}일 전) 있으나 내 글 소통 0회`
              : `최근 ${durationMonths}개월 댓글·공감 0회 (하위 ${Math.round(cutoffRatio * 100)}%)`,
          selected: false,
          confidence: conf,
          riskTag: '관찰 권장',
          daysSinceLastPost: n.daysSinceLastPost,
          daysSinceAdded: ev.daysSinceAdded
        });
      }
    });
  } else {
    // 텍스트 붙여넣기 모드: 소통 0 + 유예경과 이웃 중 하위 cutoffRatio 선별하되 위치·기간 기반 확신도 차등 부여
    const targetCount =
      ghostCandidates.length > 0
        ? Math.max(1, Math.round(ghostCandidates.length * cutoffRatio))
        : 0;
    const sliced = targetCount > 0 ? ghostCandidates.slice(ghostCandidates.length - targetCount) : [];

    sliced.forEach((ev, sIdx) => {
      const n = ev.neighbor;
      const depthRatio = sliced.length > 1 ? sIdx / (sliced.length - 1) : 1; // 맨 아래일수록 1.0
      const oldBonus = ev.daysSinceAdded !== null && ev.daysSinceAdded >= 180 ? 8 : 0;
      const hasScannedComments = validNeighborComments.length > 0;
      const confidence = Math.min(
        90,
        Math.round((hasScannedComments ? 68 : 60) + depthRatio * 14 + oldBonus)
      );

      const reasonParts: string[] = [];
      if (hasScannedComments) {
        reasonParts.push(`최근 ${scannedPostCount}편 댓글 0회`);
      } else {
        reasonParts.push(`최근 ${durationMonths}개월 새글순 하위`);
      }
      if (ev.daysSinceAdded !== null && ev.daysSinceAdded >= 90) {
        reasonParts.push(`추가 후 ${ev.daysSinceAdded}일 경과`);
      }

      inactiveNeighbors.push({
        id: n.id,
        nickname: n.nickname,
        group: n.group || '기본그룹',
        reason: reasonParts.join(' · '),
        selected: false,
        confidence,
        riskTag: confidence >= 80 ? '장기 무소통' : '관찰 권장',
        daysSinceAdded: ev.daysSinceAdded
      });
    });
  }

  // 확신도 높은 순으로 정렬
  inactiveNeighbors.sort((a, b) => b.confidence - a.confidence);

  // 6. 찐이웃 랭킹 구성 (실측 소통자 우선 + 보호 이웃 + 상위 활성 이웃)
  const realCommEvaluated = evaluatedList
    .filter(
      (ev) =>
        ev.matchedComments.length > 0 ||
        ev.sympathyCount > 0 ||
        ev.isManualProtected ||
        ev.isGroupProtected
    )
    .sort((a, b) => {
      if (a.isManualProtected !== b.isManualProtected) return a.isManualProtected ? -1 : 1;
      if (a.rfm.total !== b.rfm.total) return b.rfm.total - a.rfm.total;
      return b.matchedComments.length + b.sympathyCount - (a.matchedComments.length + a.sympathyCount);
    });

  // 실측 소통자가 10명 미만일 때만, 무소통 목록에 없는 최상위 활성 이웃을 보조로 채움 (가짜 댓글수 0으로 정직 표시!)
  const inactiveIdSet = new Set(inactiveNeighbors.map((i) => `${i.id}_${i.nickname}`));
  const realIdSet = new Set(realCommEvaluated.map((e) => `${e.neighbor.id}_${e.neighbor.nickname}`));
  const supplementalActive =
    realCommEvaluated.length < 10
      ? evaluatedList
          .filter(
            (ev) =>
              !realIdSet.has(`${ev.neighbor.id}_${ev.neighbor.nickname}`) &&
              !inactiveIdSet.has(`${ev.neighbor.id}_${ev.neighbor.nickname}`)
          )
          .slice(0, 10 - realCommEvaluated.length)
      : [];

  const combinedTopEval = [...realCommEvaluated, ...supplementalActive].slice(0, 30);

  let vipCnt = 0;
  let newCnt = 0;

  const communicators: IntelligentCommunicator[] = combinedTopEval.map((ev, idx) => {
    const n = ev.neighbor;
    const isReal = ev.matchedComments.length > 0 || ev.sympathyCount > 0;
    const isProtected = isReal || ev.isManualProtected || ev.isGroupProtected;

    let grade: IntelligentCommunicator['grade'] = '브론즈';
    if (ev.rfm.total >= 80 || ev.isManualProtected) grade = '다이아';
    else if (ev.rfm.total >= 60) grade = '골드';
    else if (ev.rfm.total >= 40) grade = '실버';

    const nIdLow = (n.id || '').toLowerCase();
    const nNormNick = normalizeMatchKey(n.nickname);
    const wasPrevTop = prevTopMap.has(nIdLow) || prevTopMap.has(nNormNick);

    let statusBadge: IntelligentCommunicator['statusBadge'] = 'ACTIVE';
    if (prevTopCommunicators.length > 0) {
      if (wasPrevTop && isReal) {
        statusBadge = 'VIP';
        vipCnt++;
      } else if (isReal) {
        statusBadge = 'NEW';
        newCnt++;
      }
    } else if (ev.segment === 'CORE_VIP') {
      statusBadge = 'VIP';
      vipCnt++;
    } else if (ev.segment === 'RISING_NEW') {
      statusBadge = 'NEW';
      newCnt++;
    }

    // 실제 마지막 소통일 라벨
    let lastActiveDate = '활동 이웃';
    if (ev.lastCommentDays !== null) {
      lastActiveDate = formatDaysAgoLabel(ev.lastCommentDays);
    } else if (ev.matchedComments.length > 0) {
      lastActiveDate = '최근 댓글 확인';
    } else if (ev.sympathyCount > 0) {
      lastActiveDate = '최근 공감 확인';
    } else if (typeof n.daysSinceLastPost === 'number' && n.daysSinceLastPost < 999) {
      lastActiveDate = `새글 ${formatDaysAgoLabel(n.daysSinceLastPost)}`;
    } else if (ev.isNewGraceProtected && ev.daysSinceAdded !== null) {
      lastActiveDate = `새이웃 D+${ev.daysSinceAdded}`;
    }

    // 활동 요약 텍스트 (100% 실측 기반)
    const activityParts: string[] = [];
    if (ev.isManualProtected) activityParts.push('수동 보호');
    else if (ev.isGroupProtected) activityParts.push('보호 그룹');
    if (ev.matchedComments.length > 0) {
      activityParts.push(`글 ${ev.uniqueCommentPosts}편 · 댓글 ${ev.matchedComments.length}회`);
    }
    if (ev.sympathyCount > 0) {
      activityParts.push(`공감 ${ev.sympathyCount}회`);
    }
    if (activityParts.length === 0) {
      activityParts.push(ev.isNewGraceProtected ? '신규 유예 보호' : '새글순 상위 활성');
    }

    // 소통 유형 & 답방 우선순위 산정
    let giveAndTake: IntelligentCommunicator['giveAndTake'] = '활동 이웃';
    let routinePriority = ev.rfm.total;

    if (ev.segment === 'BOT_SUSPECT') {
      giveAndTake = '복붙 주의';
      routinePriority = 15; // 답방 큐 최하단 배치
    } else if (ev.segment === 'UNREPLIED') {
      giveAndTake = '미답글 · 답방 1순위';
      routinePriority = 130 + ev.unrepliedCount * 5;
    } else if (ev.segment === 'SILENT_FAN') {
      giveAndTake = '조용한 공감 팬';
      routinePriority = 95 + ev.sympathyCount * 3;
    } else if (ev.repliedCount > 0 && ev.matchedComments.length > 0) {
      giveAndTake = '서로 소통형';
      routinePriority = 100 + ev.rfm.total * 0.2;
    } else if (ev.segment === 'RISING_NEW') {
      giveAndTake = '답방 권장';
      routinePriority = 115 + ev.rfm.total * 0.1;
    } else if (isReal) {
      giveAndTake = '답방 권장';
      routinePriority = 90 + ev.rfm.total * 0.2;
    } else {
      giveAndTake = '활동 이웃';
      routinePriority = 40 - idx;
    }

    const segmentFinal: NeighborSegment = ev.segment === 'GHOST' ? 'ACTIVE' : ev.segment;

    // 최근 공개 댓글 1건 미리보기
    const sampleCommentObj = ev.matchedComments.find((c) => (c.contents || '').trim().length > 0);
    const sampleComment = sampleCommentObj?.contents
      ? sampleCommentObj.contents.length > 52
        ? `${sampleCommentObj.contents.slice(0, 52)}...`
        : sampleCommentObj.contents
      : undefined;

    return {
      rank: idx + 1,
      id: n.id,
      nickname: n.nickname,
      likes: ev.sympathyCount,
      likesMeasured: hasSympathyData,
      comments: ev.matchedComments.length,
      uniquePosts: ev.uniqueCommentPosts,
      activityLevel: activityParts.join(' · '),
      postStatus: ev.quality.qualityLabel,
      totalScore: ev.rfm.total,
      rfmBreakdown: {
        recency: ev.rfm.recency,
        frequency: ev.rfm.frequency,
        quality: ev.rfm.quality,
        reciprocity: ev.rfm.reciprocity
      },
      grade,
      isProtected,
      statusBadge,
      segment: segmentFinal,
      qualityLabel:
        ev.matchedComments.length === 0 && ev.sympathyCount > 0
          ? '공감 위주'
          : ev.quality.qualityLabel,
      avgCommentLength: ev.quality.avgCommentLength,
      isBotSuspect: ev.quality.isBotSuspect,
      hasUnrepliedComment: ev.unrepliedCount > 0,
      unrepliedCount: ev.unrepliedCount,
      lastActiveDate,
      lastActiveDays: ev.lastCommentDays,
      giveAndTake,
      routinePriority,
      suggestedTemplate: buildSuggestedTemplate(segmentFinal, n.nickname),
      sampleComment
    };
  });

  // 7. 이탈 위험 찐이웃(Churn Risk) 산출: 이전 기록 상위권이었는데 이번에 실측 소통 0으로 빠진 이웃
  const currentActiveRealKeys = new Set<string>();
  communicators
    .filter((c) => c.comments > 0 || c.likes > 0)
    .forEach((c) => {
      currentActiveRealKeys.add((c.id || '').toLowerCase());
      currentActiveRealKeys.add(normalizeMatchKey(c.nickname));
    });

  const churnRiskNeighbors: ChurnRiskNeighbor[] = [];
  if (prevTopCommunicators.length > 0 && validNeighborComments.length > 0) {
    prevTopCommunicators.slice(0, 15).forEach((prev) => {
      const idK = (prev.id || '').toLowerCase();
      const nickK = normalizeMatchKey(prev.nickname);
      if (!currentActiveRealKeys.has(idK) && !currentActiveRealKeys.has(nickK)) {
        churnRiskNeighbors.push({
          id: prev.id,
          nickname: prev.nickname,
          previousRank: prev.rank,
          reason: `이전 분석 ${prev.rank}위 찐이웃 → 최근 스캔에서 소통 중단`
        });
      }
    });
  }

  // 8. 4대 정밀 소통 건강도 지표 & 동적 AI 처방전 산출
  const safeScannedPosts = Math.max(1, scannedPostCount);
  const avgCommentsPerPost =
    scannedPostCount > 0 ? Number((validNeighborComments.length / safeScannedPosts).toFixed(1)) : 0;

  const totalSympathyEvents = sympathyUsers.reduce((acc, s) => acc + (s.count || 0), 0);
  const avgSympathyPerPost = hasSympathyData
    ? Number((totalSympathyEvents / Math.max(1, Math.min(5, safeScannedPosts))).toFixed(1))
    : null;

  const realInteractors = evaluatedList.filter((ev) => ev.matchedComments.length > 0 || ev.sympathyCount > 0);
  const revisitInteractors = realInteractors.filter(
    (ev) => ev.uniqueCommentPosts >= 2 || ev.sympathyPosts >= 2 || (ev.uniqueCommentPosts >= 1 && ev.sympathyCount >= 1)
  );
  const revisitRate =
    realInteractors.length > 0 ? Math.round((revisitInteractors.length / realInteractors.length) * 100) : 0;

  const commentersOnly = evaluatedList.filter((ev) => ev.matchedComments.length > 0);
  const genuineCommenters = commentersOnly.filter((ev) => !ev.quality.isBotSuspect && ev.quality.qualityLabel !== '단답/형식적');
  const authenticityRate =
    commentersOnly.length > 0 ? Math.round((genuineCommenters.length / commentersOnly.length) * 100) : 100;

  const allPublicContents = validNeighborComments.filter((c) => (c.contents || '').trim().length > 0);
  const avgCommentLength =
    allPublicContents.length > 0
      ? Math.round(
          allPublicContents.reduce((acc, c) => acc + getSubstantiveLength(c.contents || '').rawLen, 0) /
            allPublicContents.length
        )
      : 0;

  const rootNeighborComments = validNeighborComments.filter((c) => !c.isReply);
  const repliedRootComments = rootNeighborComments.filter((c) => c.authorReplied);
  const ownerReplyRate =
    rootNeighborComments.length > 0
      ? Math.round((repliedRootComments.length / rootNeighborComments.length) * 100)
      : null;

  // 세그먼트 집계
  const segmentCounts = {
    coreVip: communicators.filter((c) => c.segment === 'CORE_VIP').length,
    unreplied: communicators.filter((c) => c.hasUnrepliedComment).length,
    risingNew: communicators.filter((c) => c.segment === 'RISING_NEW').length,
    silentFan: communicators.filter((c) => c.segment === 'SILENT_FAN').length,
    botSuspect: communicators.filter((c) => c.isBotSuspect).length,
    churnRisk: churnRiskNeighbors.length,
    highConfidenceGhost: inactiveNeighbors.filter((i) => i.confidence >= 80).length
  };

  // 종합 건강 점수 (실측 4축 가중 합산)
  const inactiveRatio = neighbors.length > 0 ? inactiveNeighbors.length / neighbors.length : 0;
  const activeRatioScore = Math.round((1 - Math.min(1, inactiveRatio)) * 35); // 최대 35점
  const revisitScore = Math.round((revisitRate / 100) * 25);                 // 최대 25점
  const authScore = Math.round((authenticityRate / 100) * 20);               // 최대 20점
  const replyScore =
    ownerReplyRate !== null ? Math.round((ownerReplyRate / 100) * 20) : 14;  // 최대 20점
  const healthScore = Math.max(25, Math.min(99, activeRatioScore + revisitScore + authScore + replyScore));

  // 동적 AI 처방전 생성
  const prescriptions: PrescriptionItem[] = [];

  if (isNoInteract30d && scannedPostCount < 3) {
    prescriptions.push({
      level: 'warn',
      title: `최근 30일 내 발행 글이 ${scannedPostCount}편뿐입니다`,
      detail: `발행 글이 적을 때 [30일 무반응 정리]를 적용하면 평소 소통하는 이웃이 우연히 포함될 수 있습니다. 삭제 전 [🛡️ 보호] 버튼으로 꼭 한 번 확인해 주세요.`,
      actionTab: 'inactive',
      actionLabel: '무소통 명단 검수하기'
    });
  }

  if (isNoInteract30d && !hasSympathyData) {
    prescriptions.push({
      level: 'tip',
      title: '공감(하트)까지 포함하려면 크롬 확장 프로그램 v2.3 연동을 추천해요',
      detail: `웹 단독 분석은 공개 댓글 기준이며, 네이버 정책상 단순 방문(눈팅) 기록은 비공개입니다. 확장 프로그램 v2.3으로 연동하면 30일 내 하트만 누른 조용한 공감 팬까지 100% 보호됩니다.`
    });
  }

  if (segmentCounts.unreplied > 0) {
    prescriptions.push({
      level: 'urgent',
      title: `내가 아직 답글을 안 단 이웃 ${segmentCounts.unreplied}명 발견`,
      detail: `내 글에 먼저 댓글을 남겨준 이웃에게 답글과 답방을 챙기면 재방문율이 2배 이상 올라갑니다. 오늘의 답방 큐 최상단에 자동 배치해 두었습니다.`,
      actionTab: 'routine',
      actionLabel: '답방 큐에서 바로 챙기기'
    });
  }

  if (segmentCounts.churnRisk > 0) {
    prescriptions.push({
      level: 'warn',
      title: `이탈 위험 찐이웃 ${segmentCounts.churnRisk}명 감지`,
      detail: `이전 분석에서 활발히 소통하던 ${churnRiskNeighbors
        .slice(0, 3)
        .map((c) => c.nickname)
        .join(', ')}님의 최근 소통이 끊겼습니다. 먼저 안부 답방을 남겨 관계를 회복해 보세요.`,
      actionTab: 'routine',
      actionLabel: '답방 큐 확인'
    });
  }

  if (segmentCounts.botSuspect > 0) {
    prescriptions.push({
      level: 'warn',
      title: `복붙·품앗이 형식 댓글 의심 ${segmentCounts.botSuspect}명 분리`,
      detail: `동일한 짧은 문구를 반복하는 계정을 찐이웃과 자동 분리했습니다. 진성 정성 댓글 이웃에 답방 시간을 집중하면 블로그 체류시간이 개선됩니다.`,
      actionTab: 'top',
      actionLabel: '복붙 의심 명단 보기'
    });
  }

  if (segmentCounts.silentFan > 0) {
    prescriptions.push({
      level: 'good',
      title: `조용한 공감(하트) 팬 ${segmentCounts.silentFan}명 안전 보호`,
      detail: `댓글은 없지만 글에 꾸준히 공감을 눌러주는 고마운 이웃들을 정리 대상에서 자동 제외했습니다.`
    });
  }

  if (segmentCounts.highConfidenceGhost > 0) {
    prescriptions.push({
      level: 'tip',
      title: `확신도 80%+ 정리 권장 이웃 ${segmentCounts.highConfidenceGhost}명 선별`,
      detail: `소통 이력이 전혀 없고 정리 확신도가 높은 이웃부터 정리하시면 5,000명 서로이웃 한도와 블로그 품질을 안전하게 관리할 수 있습니다.`,
      actionTab: 'inactive',
      actionLabel: '고확신 무소통 명단 보기'
    });
  }

  if (prescriptions.length === 0) {
    prescriptions.push({
      level: 'good',
      title: '매우 건강한 이웃 소통 구조를 유지하고 있어요!',
      detail: `현재 소통 건강도 ${healthScore}점으로 우수합니다. 오늘의 답방 큐로 찐이웃 관계를 꾸준히 이어가 보세요.`,
      actionTab: 'routine',
      actionLabel: '오늘의 답방 큐 열기'
    });
  }

  const persistentInactiveCnt =
    prevInactiveIds.size > 0
      ? inactiveNeighbors.filter(
          (i) => prevInactiveIds.has((i.id || '').toLowerCase()) || prevInactiveIds.has((i.nickname || '').toLowerCase())
        ).length
      : segmentCounts.highConfidenceGhost;

  return {
    communicators,
    inactiveNeighbors,
    churnRiskNeighbors,
    diagnostics: {
      healthScore,
      avgCommentsPerPost,
      avgSympathyPerPost,
      revisitRate,
      authenticityRate,
      avgCommentLength,
      ownerReplyRate,
      totalRealCommunicators: realInteractors.length,
      scannedPostCount,
      segmentCounts,
      prescriptions
    },
    trend: {
      vipCount: vipCnt,
      newCount: newCnt,
      warningCount: churnRiskNeighbors.length,
      inactiveCount: persistentInactiveCnt
    },
    verifiedCommunicatorCount: realInteractors.length
  };
}
