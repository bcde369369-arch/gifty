/**
 * 네이버 블로그 발행 전 원고 정밀 검수 엔진 (Pre-Publish Studio)
 * - 100% 클라이언트 실시간(0ms) 분석: 제목 SEO · 형태소 과반복 · 금칙어 검출 · 홈피드 가독성 · 체류시간 시뮬레이터
 */

export interface PrePublishRiskWord {
  word: string;
  category: '스팸/금융위험' | '의료/과장광고' | '비속어/선정성';
  count: number;
}

export interface VisualDesertSection {
  paragraphIndex: number;
  charLength: number;
  preview: string;
}

export interface PrePublishAnalysisResult {
  totalScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  titleScore: number;
  readabilityScore: number;
  safetyScore: number;
  homefeedScore: number;

  // 제목 분석
  titleLength: number;
  keywordInTitle: boolean;
  keywordAtFront: boolean; // 앞 14자 이내 전진 배치
  titleIssues: string[];
  titleStrengths: string[];

  // 본문 기본 실측
  charWithSpaces: number;
  charWithoutSpaces: number;
  paragraphCount: number;
  avgParagraphLen: number;
  longParagraphCount: number;
  visualDeserts: VisualDesertSection[]; // 320자 이상 빽빽한 구간 (움짤/스티커 추천 지점)

  // 형태소 & 키워드 밀도
  targetKeywordCount: number;
  targetKeywordDensity: number;
  topKeywords: Array<{ word: string; count: number; isOverused: boolean }>;
  overusedKeywords: Array<{ word: string; count: number }>;

  // 안전도 & 링크 & 공정위
  detectedRisks: PrePublishRiskWord[];
  externalLinksCount: number;
  riskyLinks: string[];
  hasDisclosure: boolean;
  hashtagCount: number;

  // 예상 체류시간 (초)
  baseDwellSeconds: number;
  boostedDwellSeconds: number; // 움짤 2개 추가 시 예상 체류시간

  // 체크리스트
  checklist: Array<{
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }>;
}

const BANNED_GROUPS: Array<{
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

const RISKY_LINK_DOMAINS = [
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

const DISCLOSURE_KEYWORDS = [
  '소정의 원고료',
  '제품을 제공받',
  '무상으로 제공',
  '협찬을 받아',
  '협찬받아',
  '내돈내산',
  '직접 구매',
  '직접 결제',
  '쿠팡 파트너스',
  '경제적 대가',
];

const STOP_WORDS = new Set([
  '그리고', '하지만', '그러나', '그래서', '또한', '정말', '너무', '진짜', '아주',
  '있는', '있습니다', '합니다', '하는', '했다', '했습니다', '되는', '됩니다', '같은',
  '통해', '대한', '위한', '에서', '으로', '입니다', '것입니다', '이번', '오늘',
  '제가', '저는', '우리', '여기', '때문', '정도', '부분', '경우', '바로', '가장',
  '안녕하세요', '감사합니다', '여러분', '추천', '후기', '리뷰'
]);

export function analyzePrePublishDraft(params: {
  keyword: string;
  title: string;
  body: string;
  plannedImages: number;
  plannedGifs: number;
  plannedVideos?: number;
}): PrePublishAnalysisResult {
  const keyword = params.keyword.trim();
  const title = params.title.trim();
  const body = params.body.trim();
  const plannedImages = Math.max(0, params.plannedImages || 0);
  const plannedGifs = Math.max(0, params.plannedGifs || 0);
  const plannedVideos = Math.max(0, params.plannedVideos || 0);

  // 1. 제목 분석
  const titleLength = title.length;
  const titleIssues: string[] = [];
  const titleStrengths: string[] = [];
  let titleScore = 60;

  if (titleLength >= 20 && titleLength <= 40) {
    titleScore += 18;
    titleStrengths.push(`제목 길이(${titleLength}자)가 모바일 1~2줄 최적화 구간(20~40자)입니다.`);
  } else if (titleLength > 40) {
    titleScore -= 8;
    titleIssues.push(`제목이 ${titleLength}자로 길어 모바일 스마트블록에서 뒷부분이 잘릴 수 있습니다.`);
  } else if (titleLength > 0) {
    titleScore -= 10;
    titleIssues.push(`제목이 ${titleLength}자로 짧습니다. 세부 키워드나 혜택을 보강해 22~38자로 맞추세요.`);
  }

  const lowerTitle = title.toLowerCase();
  const lowerKw = keyword.toLowerCase();
  const kwPos = keyword ? lowerTitle.indexOf(lowerKw) : -1;
  const keywordInTitle = keyword ? kwPos >= 0 : false;
  const keywordAtFront = keyword ? kwPos >= 0 && kwPos <= 14 : false;

  if (keyword) {
    if (keywordAtFront) {
      titleScore += 16;
      titleStrengths.push(`핵심 키워드 '${keyword}'가 제목 앞쪽(${kwPos + 1}번째 글자)에 전진 배치되었습니다.`);
    } else if (keywordInTitle) {
      titleScore += 8;
      titleIssues.push(`핵심 키워드가 제목 뒤쪽(${kwPos + 1}번째)에 있습니다. 앞 14자 안으로 당기면 클릭률이 올라갑니다.`);
    } else {
      titleScore -= 18;
      titleIssues.push(`제목에 타겟 키워드 '${keyword}'가 정확히 포함되지 않았습니다.`);
    }
  }

  // 제목 클릭 유도(CTR) 패턴 검사 (숫자, 비교, 솔직/정리 등)
  if (/\d+|BEST|비교|총정리|꿀팁|방법|장단점|실사용|솔직/.test(title)) {
    titleScore += 6;
    titleStrengths.push('구체적 숫자 또는 클릭 유도(CTR) 트리거 단어가 포함되어 있습니다.');
  }
  if (/[!?]{3,}/.test(title)) {
    titleScore -= 8;
    titleIssues.push('특수문자(!!!, ???) 과다 사용은 스팸 필터 및 홈피드 추천 제외 요인입니다.');
  }
  titleScore = Math.max(0, Math.min(100, titleScore));

  // 2. 본문 문단 및 텍스트 벽(Visual Desert) 분석
  const paragraphs = body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const charWithSpaces = body.length;
  const charWithoutSpaces = body.replace(/\s+/g, '').length;
  const paragraphCount = paragraphs.length;
  const avgParagraphLen = paragraphCount > 0 ? Math.round(charWithSpaces / paragraphCount) : 0;
  const longParagraphCount = paragraphs.filter((p) => p.length >= 140).length;

  const visualDeserts: VisualDesertSection[] = [];
  let consecutiveTextLen = 0;
  let desertStartIdx = 0;
  paragraphs.forEach((p, idx) => {
    // 단일 문단 자체가 180자 이상 빽빽한 경우 즉시 시각 피로 구간으로 감지
    if (p.length >= 180) {
      visualDeserts.push({
        paragraphIndex: idx + 1,
        charLength: p.length,
        preview: p.slice(0, 48) + (p.length > 48 ? '...' : ''),
      });
      consecutiveTextLen = 0;
      return;
    }

    if (consecutiveTextLen === 0) desertStartIdx = idx + 1;
    consecutiveTextLen += p.length;
    // 이미지/구분 없이 연속 텍스트가 450자 이상 쌓일 때 시작 문단 기준으로 추천 지점 표기
    if (consecutiveTextLen >= 450) {
      const startParagraph = paragraphs[desertStartIdx - 1] || p;
      visualDeserts.push({
        paragraphIndex: desertStartIdx,
        charLength: consecutiveTextLen,
        preview: startParagraph.slice(0, 48) + (startParagraph.length > 48 ? '...' : ''),
      });
      consecutiveTextLen = 0;
    }
  });

  // 3. 형태소 빈도 & 타겟 키워드 밀도
  const tokens = body
    .replace(/[^가-힣a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const freq: Record<string, number> = {};
  for (const t of tokens) {
    freq[t] = (freq[t] || 0) + 1;
  }

  const topKeywords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({
      word,
      count,
      isOverused: count >= 8,
    }));

  const overusedKeywords = topKeywords.filter((k) => k.isOverused).map(({ word, count }) => ({ word, count }));

  let targetKeywordCount = 0;
  if (keyword && body) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = body.match(new RegExp(escaped, 'gi'));
    targetKeywordCount = m ? m.length : 0;
  }
  const targetKeywordDensity =
    tokens.length > 0 ? Number(((targetKeywordCount / tokens.length) * 100).toFixed(2)) : 0;

  // 4. 금칙어 · 외부링크 · 해시태그 · 공정위 문구
  const combined = `${title}\n${body}`;
  const detectedRisks: PrePublishRiskWord[] = [];
  for (const group of BANNED_GROUPS) {
    for (const word of group.words) {
      const regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const m = combined.match(regex);
      if (m && m.length > 0) {
        detectedRisks.push({ word, category: group.category, count: m.length });
      }
    }
  }

  const urlMatches = combined.match(/https?:\/\/[^\s)]+/gi) || [];
  const externalLinks = urlMatches.filter((u) => !u.includes('blog.naver.com'));
  const riskyLinks = externalLinks.filter((u) =>
    RISKY_LINK_DOMAINS.some((d) => u.toLowerCase().includes(d))
  );

  const hasDisclosure = DISCLOSURE_KEYWORDS.some((d) => combined.includes(d));
  const hashtagMatches = body.match(/#[가-힣a-zA-Z0-9_]{2,20}/g) || [];
  const hashtagCount = new Set(hashtagMatches).size;

  // 5. 가독성 / 홈피드 / 안전도 점수 산출
  let readabilityScore = 50;
  if (charWithoutSpaces >= 1200) readabilityScore += 20;
  else if (charWithoutSpaces >= 700) readabilityScore += 10;
  if (avgParagraphLen > 0 && avgParagraphLen <= 95) readabilityScore += 15;
  else if (longParagraphCount >= 3) readabilityScore -= 12;
  if (plannedImages >= 6) readabilityScore += 10;
  if (plannedGifs >= 1) readabilityScore += 10;
  readabilityScore = Math.max(0, Math.min(100, readabilityScore));

  let safetyScore = 100;
  safetyScore -= detectedRisks.length * 18;
  safetyScore -= overusedKeywords.length * 7;
  safetyScore -= riskyLinks.length * 12;
  if (targetKeywordCount >= 10) safetyScore -= 10;
  safetyScore = Math.max(0, Math.min(100, safetyScore));

  // 네이버 홈피드(추천 피드) 적합도
  let homefeedScore = 55;
  if (titleLength >= 18 && titleLength <= 36) homefeedScore += 12;
  if (plannedImages >= 5) homefeedScore += 10;
  if (plannedGifs >= 1 || plannedVideos >= 1) homefeedScore += 12;
  if (paragraphs[0] && paragraphs[0].length <= 120) homefeedScore += 8; // 훅 도입부 간결성
  if (detectedRisks.length > 0) homefeedScore -= 25;
  if (riskyLinks.length > 0) homefeedScore -= 15;
  homefeedScore = Math.max(0, Math.min(100, homefeedScore));

  // 예상 체류시간 시뮬레이터
  const baseDwellSeconds = Math.round(
    (charWithoutSpaces / 100) * 3.8 + plannedImages * 2.6 + plannedGifs * 18 + plannedVideos * 22
  );
  const boostedDwellSeconds = baseDwellSeconds + (plannedGifs < 2 ? (2 - plannedGifs) * 18 : 18);

  const isBlankDraft = !title && !body;
  const totalScore = isBlankDraft
    ? 0
    : Math.round(
        titleScore * 0.28 + readabilityScore * 0.28 + safetyScore * 0.24 + homefeedScore * 0.2
      );
  const grade: PrePublishAnalysisResult['grade'] =
    totalScore >= 90 ? 'S' : totalScore >= 80 ? 'A' : totalScore >= 68 ? 'B' : totalScore >= 55 ? 'C' : 'D';

  const checklist = [
    {
      id: 'kw-title',
      label: '타겟 키워드 제목 앞배치',
      passed: keyword ? keywordAtFront : titleLength >= 20,
      detail: keyword
        ? keywordAtFront
          ? `'${keyword}' 전진 배치 완료`
          : '제목 앞 14자 안에 키워드를 배치하세요'
        : '타겟 키워드를 입력하면 정밀 검사합니다',
    },
    {
      id: 'body-len',
      label: '권장 본문 분량 (공백 제외 1,200자+)',
      passed: charWithoutSpaces >= 1200,
      detail: `현재 ${charWithoutSpaces.toLocaleString()}자`,
    },
    {
      id: 'kw-repeat',
      label: '타겟 키워드 적정 빈도 (3~7회)',
      passed: keyword ? targetKeywordCount >= 3 && targetKeywordCount <= 7 : overusedKeywords.length === 0,
      detail: keyword ? `본문 내 ${targetKeywordCount}회 출현` : `과반복 단어 ${overusedKeywords.length}건`,
    },
    {
      id: 'safety',
      label: '금칙어·스팸 필터 클린',
      passed: detectedRisks.length === 0 && riskyLinks.length === 0,
      detail:
        detectedRisks.length === 0 && riskyLinks.length === 0
          ? '위험어·단축링크 0건'
          : `위험어 ${detectedRisks.length}건 / 주의링크 ${riskyLinks.length}건`,
    },
    {
      id: 'gif-dwell',
      label: '체류시간 부스터 (움짤/동영상 1개+)',
      passed: plannedGifs >= 1 || plannedVideos >= 1,
      detail: `움짤 ${plannedGifs}개 · 예상 체류 ${baseDwellSeconds}초`,
    },
    {
      id: 'tags',
      label: '해시태그 적정 개수 (5~10개)',
      passed: hashtagCount >= 5 && hashtagCount <= 10,
      detail: `현재 ${hashtagCount}개 감지`,
    },
  ];

  return {
    totalScore,
    grade,
    titleScore,
    readabilityScore,
    safetyScore,
    homefeedScore,
    titleLength,
    keywordInTitle,
    keywordAtFront,
    titleIssues,
    titleStrengths,
    charWithSpaces,
    charWithoutSpaces,
    paragraphCount,
    avgParagraphLen,
    longParagraphCount,
    visualDeserts,
    targetKeywordCount,
    targetKeywordDensity,
    topKeywords,
    overusedKeywords,
    detectedRisks,
    externalLinksCount: externalLinks.length,
    riskyLinks,
    hasDisclosure,
    hashtagCount,
    baseDwellSeconds,
    boostedDwellSeconds,
    checklist,
  };
}
