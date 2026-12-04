export interface OgBannerPreset {
  id: string;
  path: string;
  categoryName: string;
  emoji: string;
  badge: string;
  headlineLine1: string;
  headlineLine2: string;
  subtitle: string;
  chips: [string, string, string];
  ctaText: string;
  highlightLabel: string;
  highlightValue: string;
  bgFrom: string;
  bgVia: string;
  bgTo: string;
  accentColor: string;
  glowColor: string;
  ogImageFile: string; // public/og/{file}
  promoCopies: {
    kakao: string;
    blog: string;
    sns: string;
  };
}

export const SITE_ORIGIN = 'https://gifty.run';
const OG_CUSTOM_STORAGE_KEY = 'gifty_og_banner_custom_v1';

export const DEFAULT_OG_BANNER_PRESETS: OgBannerPreset[] = [
  {
    id: 'home',
    path: '/',
    categoryName: '홈 (GIF 움짤 변환기)',
    emoji: '🎬',
    badge: '100% 무료 · 설치/가입 없음',
    headlineLine1: '동영상을 마법처럼',
    headlineLine2: '초고화질 GIF 움짤로!',
    subtitle: '블로그 체류시간 2배 올려주는 10MB 최적화 · 자막 · 스티커 원클릭 제작',
    chips: ['화질 손실 최소화', '네이버 10MB 자동맞춤', '모바일·PC 즉시변환'],
    ctaText: '무료로 움짤 만들기 →',
    highlightLabel: '블로거 필수 도구',
    highlightValue: '3초 변환',
    bgFrom: '#1e1b4b',
    bgVia: '#312e81',
    bgTo: '#4c1d95',
    accentColor: '#818cf8',
    glowColor: '#ec4899',
    ogImageFile: 'og-home.png',
    promoCopies: {
      kakao:
        '🎬 블로그 움짤 아직도 어렵게 만드시나요?\n설치·가입 없이 브라우저에서 3초 만에 초고화질 GIF로 변환!\n네이버 블로그 10MB 용량 자동 맞춤 + 자막/스티커까지 100% 무료 ✨\n👉 https://gifty.run/?utm_source=kakao',
      blog:
        '맛집·제품 리뷰 포스팅에 생동감 넘치는 고화질 움짤을 넣으면 블로그 체류시간이 눈에 띄게 올라갑니다.\nGifty는 별도 프로그램 설치나 회원가입 없이 스마트폰·PC 브라우저에서 바로 동영상을 고화질 GIF로 변환하고, 자막과 내돈내산 도장 스티커까지 한 번에 입힐 수 있는 100% 무료 도구입니다.\n▶ 바로 사용하기: https://gifty.run/?utm_source=naver',
      sns:
        '동영상 → 초고화질 움짤 3초 컷 🎬✨\n가입 X / 설치 X / 워터마크 X\n블로그 체류시간 치트키 무료 툴 Gifty!\n링크 👉 https://gifty.run/?utm_source=sns\n#블로그움짤 #GIF변환 #블로그꿀팁 #Gifty',
    },
  },
  {
    id: 'neighbor',
    path: '/neighbor',
    categoryName: '이웃 소통 지표 (무소통 이웃 정리)',
    emoji: '📊',
    badge: '네이버 블로그 이웃 관리 혁신',
    headlineLine1: '유령·무소통 이웃',
    headlineLine2: '데이터로 1초 만에 정리!',
    subtitle: '최근 댓글·공감 소통 점수를 자동 분석해 진짜 소통 이웃만 남기세요',
    chips: ['소통 지수 자동 채점', '무소통 이웃 선별', '원클릭 크롬 확장연동'],
    ctaText: '내 이웃 소통 지표 보기 →',
    highlightLabel: '이웃 관리 자동화',
    highlightValue: 'TOP 1%',
    bgFrom: '#022c22',
    bgVia: '#064e3b',
    bgTo: '#0f766e',
    accentColor: '#34d399',
    glowColor: '#2dd4bf',
    ogImageFile: 'og-neighbor.png',
    promoCopies: {
      kakao:
        '📊 네이버 블로그 서로이웃, 누가 진짜 소통 이웃인지 궁금하셨죠?\n최근 댓글·공감 기준으로 무소통 유령 이웃을 자동 판별하고 깔끔하게 정리해 주는 무료 도구!\n👉 https://gifty.run/neighbor?utm_source=kakao',
      blog:
        '서로이웃이 늘어나면 실제로 소통하는 이웃과 유령 계정을 구분하기가 정말 어렵습니다.\nGifty [이웃 소통 지표]를 활용하면 내 블로그 최근 포스팅의 댓글·공감 데이터를 분석해 소통 점수를 매기고, 무소통 이웃을 한눈에 정리할 수 있습니다.\n▶ 무료 진단 바로가기: https://gifty.run/neighbor?utm_source=naver',
      sns:
        '네이버 블로그 무소통 이웃 아직도 수동으로 찾으세요? 📊\n댓글·공감 기반 소통 점수 자동 분석 + 원클릭 정리!\n👉 https://gifty.run/neighbor?utm_source=sns\n#네이버블로그 #서로이웃정리 #블로그관리 #이웃소통',
    },
  },
  {
    id: 'bloglab',
    path: '/blog-lab',
    categoryName: '블로그 연구소 (네이버·구글 SEO 진단)',
    emoji: '🔬',
    badge: '네이버·구글 SEO 정밀 진단',
    headlineLine1: '내 블로그 지수 & SEO',
    headlineLine2: '30초 정밀 건강검진!',
    subtitle: '카테고리 일관성·검색 노출 순위·구글 색인까지 한 번에 진단하는 무료 연구소',
    chips: ['네이버 검색 순위 체크', '구글 색인·SEO 정밀감사', '카테고리 전문성 진단'],
    ctaText: '내 블로그 무료 진단 →',
    highlightLabel: 'SEO 종합 진단',
    highlightValue: 'A+ 리포트',
    bgFrom: '#082f49',
    bgVia: '#0c4a6e',
    bgTo: '#1d4ed8',
    accentColor: '#38bdf8',
    glowColor: '#6366f1',
    ogImageFile: 'og-bloglab.png',
    promoCopies: {
      kakao:
        '🔬 내 블로그, 네이버·구글에서 제대로 노출되고 있을까요?\n아이디/URL만 넣으면 카테고리 전문성, 검색 순위, 구글 색인 상태까지 30초 무료 정밀 진단!\n👉 https://gifty.run/blog-lab?utm_source=kakao',
      blog:
        '열심히 글을 쓰는데 방문자가 늘지 않는다면 블로그 구조와 SEO 상태를 점검해 볼 시점입니다.\nGifty [블로그 연구소]에서는 네이버 블로그 카테고리 전문성 분석부터 키워드 검색 순위 확인, 구글 색인·페이지 심층 감사까지 무료로 한눈에 확인할 수 있습니다.\n▶ 내 블로그 진단하기: https://gifty.run/blog-lab?utm_source=naver',
      sns:
        '블로그 저품질 걱정 끝 🔬\n네이버 검색 순위 + 카테고리 전문성 + 구글 SEO까지 무료 정밀 진단!\n👉 https://gifty.run/blog-lab?utm_source=sns\n#블로그SEO #블로그지수 #네이버블로그 #구글SEO',
    },
  },
  {
    id: 'community',
    path: '/community',
    categoryName: '블로그 커뮤니티',
    emoji: '💬',
    badge: '실전 블로거 소통 광장',
    headlineLine1: '체험단·애드포스트·꿀팁',
    headlineLine2: '블로거 실전 노하우 공유!',
    subtitle: '방문자 늘리는 법부터 체험단 선정 후기까지 자유롭게 묻고 나누는 공간',
    chips: ['블로그 운영 꿀팁 Q&A', '체험단 리얼 후기', '가입 없이 간편 참여'],
    ctaText: '커뮤니티 둘러보기 →',
    highlightLabel: '블로거 라운지',
    highlightValue: '실시간 소통',
    bgFrom: '#2e1065',
    bgVia: '#4c1d95',
    bgTo: '#4338ca',
    accentColor: '#a78bfa',
    glowColor: '#f472b6',
    ogImageFile: 'og-community.png',
    promoCopies: {
      kakao:
        '💬 혼자 블로그 운영하기 막막할 땐?\n체험단 선정 노하우, 방문자 떡상 팁, 솔직 Q&A가 모이는 Gifty 블로거 커뮤니티에 놀러오세요!\n👉 https://gifty.run/community?utm_source=kakao',
      blog:
        '블로그를 키우다 보면 애드포스트 수익, 체험단 선정 팁, SEO 변화 등 궁금한 점이 끊이지 않습니다.\nGifty 블로그 커뮤니티에서 실제 운영 중인 블로거들과 생생한 후기와 꿀팁을 자유롭게 나눠 보세요!\n▶ 커뮤니티 바로가기: https://gifty.run/community?utm_source=naver',
      sns:
        '블로거들만 아는 체험단 선정 & 방문자 떡상 꿀팁 모음 💬✨\n지금 바로 확인하고 고민도 물어보세요!\n👉 https://gifty.run/community?utm_source=sns\n#블로그커뮤니티 #블로그육성 #체험단후기 #블로거소통',
    },
  },
  {
    id: 'diary',
    path: '/experience-diary',
    categoryName: '체험단 다이어리',
    emoji: '📓',
    badge: '체험단 블로거 전용 가계부·일정표',
    headlineLine1: '체험단 일정·마감·수익',
    headlineLine2: '캘린더 하나로 완벽 관리!',
    subtitle: '방문일·리뷰 마감 D-Day 알림부터 월간 절약 식비·혜택 금액 자동 합산까지',
    chips: ['리뷰 마감 D-Day 관리', '월간 절약 혜택 자동계산', 'QR 모바일↔PC 1초연동'],
    ctaText: '체험단 다이어리 열기 →',
    highlightLabel: '마감 노쇼 방지',
    highlightValue: '스마트 일정',
    bgFrom: '#0f172a',
    bgVia: '#1e3a8a',
    bgTo: '#0369a1',
    accentColor: '#60a5fa',
    glowColor: '#38bdf8',
    ogImageFile: 'og-diary.png',
    promoCopies: {
      kakao:
        '📓 체험단 당첨 문자 여기저기 흩어져서 마감 놓칠 뻔하셨죠?\n당첨 일정·리뷰 마감 D-Day·이번 달 방어한 식비/혜택 총액까지 한눈에 정리하는 무료 체험단 다이어리!\n👉 https://gifty.run/experience-diary?utm_source=kakao',
      blog:
        '리뷰노트, 레뷰, 강남맛집 등 여러 플랫폼 체험단을 동시에 진행하다 보면 방문일과 리뷰 마감일을 헷갈리기 쉽습니다.\nGifty [체험단 다이어리]는 캘린더 일정 관리부터 월별 혜택 금액 자동 집계, PC↔모바일 QR 연동까지 무료로 지원합니다.\n▶ 무료 다이어리 쓰기: https://gifty.run/experience-diary?utm_source=naver',
      sns:
        '체험단 마감 노쇼 원천 차단 📓✨\n당첨 일정 + 마감 D-Day + 이번 달 방어한 식비 자동 계산까지 무료!\n👉 https://gifty.run/experience-diary?utm_source=sns\n#체험단다이어리 #블로그체험단 #리뷰노트 #레뷰',
    },
  },
  {
    id: 'sticker',
    path: '/sticker',
    categoryName: '블로그 스티커 제작',
    emoji: '🎨',
    badge: '나만의 블로그 시그니처 스튜디오',
    headlineLine1: '내돈내산 도장·인장·배지',
    headlineLine2: '3초 만에 투명 PNG 제작!',
    subtitle: '글의 신뢰도와 브랜딩을 확 높여주는 고퀄리티 블로그 전용 스티커를 무료로',
    chips: ['배경 투명 PNG 저장', '폰트·컬러 자유 커스텀', '내돈내산·맛집 도장 템플릿'],
    ctaText: '무료 스티커 만들기 →',
    highlightLabel: '투명 PNG 즉시저장',
    highlightValue: '100% 무료',
    bgFrom: '#500724',
    bgVia: '#9d174d',
    bgTo: '#be185d',
    accentColor: '#f472b6',
    glowColor: '#fb7185',
    ogImageFile: 'og-sticker.png',
    promoCopies: {
      kakao:
        '🎨 내 블로그만의 감성 도장·내돈내산 스티커 필요하셨죠?\n포토샵 없이 3초 만에 배경 투명 PNG 스티커를 무료로 만들어 바로 포스팅에 써보세요!\n👉 https://gifty.run/sticker?utm_source=kakao',
      blog:
        '포스팅 사진 위에 나만의 시그니처 도장이나 내돈내산 인증 배지를 얹으면 블로그 브랜딩과 신뢰도가 확 살아납니다.\nGifty [블로그 스티커 제작기]로 디자인 툴 없이도 깔끔한 투명 PNG 스티커를 무료로 만들어 보세요.\n▶ 스티커 제작하기: https://gifty.run/sticker?utm_source=naver',
      sns:
        '포토샵 없이 3초 만에 블로그 도장·스티커 완성 🎨✨\n배경 투명 PNG로 바로 저장해서 사진·움짤에 쏙!\n👉 https://gifty.run/sticker?utm_source=sns\n#블로그스티커 #내돈내산도장 #블로그꾸미기 #투명PNG',
    },
  },
  {
    id: 'removebg',
    path: '/remove-bg',
    categoryName: 'AI 무료 누끼따기 (이미지 스튜디오)',
    emoji: '✂️',
    badge: '서버 전송 없는 브라우저 AI 누끼',
    headlineLine1: '사진 배경 1초 컷!',
    headlineLine2: 'AI 초정밀 무료 누끼따기',
    subtitle: '화질 저하·유료 결제 없이 상품·음식·인물 사진 배경을 깔끔하게 투명 제거',
    chips: ['무제한 100% 무료', '원본 고화질 PNG 저장', '개인정보 안심 로컬 AI'],
    ctaText: '지금 바로 누끼따기 →',
    highlightLabel: '결제·워터마크 ZERO',
    highlightValue: 'AI 1초 컷',
    bgFrom: '#3b0764',
    bgVia: '#6b21a8',
    bgTo: '#a21caf',
    accentColor: '#e879f9',
    glowColor: '#c084fc',
    ogImageFile: 'og-removebg.png',
    promoCopies: {
      kakao:
        '✂️ 유료 누끼 사이트 이제 결제하지 마세요!\n가입 없이, 횟수 제한 없이, 화질 저하 없이 1초 만에 배경을 지워주는 100% 무료 AI 누끼따기!\n👉 https://gifty.run/remove-bg?utm_source=kakao',
      blog:
        '블로그 썸네일이나 스마트스토어 상품 이미지를 만들 때 꼭 필요한 누끼따기!\nGifty [AI 무료 누끼따기]는 이미지를 외부 서버에 업로드하지 않고 브라우저 AI로 안전하고 깔끔하게 배경을 투명 제거해 줍니다.\n▶ 무료 누끼따기 바로가기: https://gifty.run/remove-bg?utm_source=naver',
      sns:
        '유료 누끼 사이트 결제 그만 ✂️✨\n가입 X / 횟수 제한 X / 고화질 투명 PNG 무제한 무료 AI 누끼따기!\n👉 https://gifty.run/remove-bg?utm_source=sns\n#무료누끼따기 #배경제거 #AI누끼 #블로그썸네일',
    },
  },
  {
    id: 'guide',
    path: '/guide',
    categoryName: '움짤 꿀팁 가이드',
    emoji: '📚',
    badge: '블로그 상위노출 실전 백과사전',
    headlineLine1: '상위노출 블로거의',
    headlineLine2: '움짤·이미지 SEO 완벽 가이드',
    subtitle: '아이폰 라이브포토 변환, 네이버 10MB 용량 공략, 맛집 썸네일 비법까지 총정리',
    chips: ['15편 실전 노하우 수록', '네이버·티스토리 SEO', '초보자 맞춤 스텝 가이드'],
    ctaText: '꿀팁 가이드 정독하기 →',
    highlightLabel: '핵심 가이드북',
    highlightValue: '15편 수록',
    bgFrom: '#451a03',
    bgVia: '#92400e',
    bgTo: '#b45309',
    accentColor: '#fbbf24',
    glowColor: '#f97316',
    ogImageFile: 'og-guide.png',
    promoCopies: {
      kakao:
        '📚 네이버 블로그 움짤 올릴 때 용량 초과·화질 깨짐 겪으셨나요?\n아이폰/갤럭시 변환법부터 체류시간 2배 올리는 맛집 움짤 비법 15편을 무료로 정리했습니다!\n👉 https://gifty.run/guide?utm_source=kakao',
      blog:
        '같은 사진과 영상이라도 어떻게 편집해서 올리느냐에 따라 블로그 체류시간과 검색 노출 결과가 달라집니다.\nGifty [움짤 꿀팁 가이드]에서 네이버 10MB 제한 최적화, 고화질 프레임 설정, 이미지 SEO까지 실전 노하우를 확인해 보세요.\n▶ 가이드 전체 보기: https://gifty.run/guide?utm_source=naver',
      sns:
        '블로그 움짤 화질 깨짐·용량 초과 해결 백과사전 📚✨\n상위노출 블로거들이 쓰는 이미지 SEO 꿀팁 15편 무료 공개!\n👉 https://gifty.run/guide?utm_source=sns\n#블로그꿀팁 #움짤만들기 #블로그상위노출 #이미지SEO',
    },
  },
  {
    id: 'about',
    path: '/about',
    categoryName: '서비스 소개 (Gifty 브랜드)',
    emoji: 'ℹ️',
    badge: '서버 업로드 ZERO · 프라이버시 안심 설계',
    headlineLine1: '블로거를 위한 모든 무료 도구',
    headlineLine2: 'Gifty 올인원 크리에이터 툴킷',
    subtitle: '움짤 변환·이웃 관리·SEO 진단·누끼따기·체험단 다이어리까지 평생 무료로',
    chips: ['100% 브라우저 로컬처리', '가입·설치·워터마크 無', '블로거 필수 9대 도구'],
    ctaText: 'Gifty 서비스 소개 보기 →',
    highlightLabel: '올인원 무료 플랫폼',
    highlightValue: '9대 도구',
    bgFrom: '#0f172a',
    bgVia: '#1e293b',
    bgTo: '#334155',
    accentColor: '#38bdf8',
    glowColor: '#818cf8',
    ogImageFile: 'og-about.png',
    promoCopies: {
      kakao:
        '✨ 블로거라면 북마크 필수! 무료 올인원 툴킷 Gifty를 소개합니다.\n움짤 변환·AI 누끼따기·무소통 이웃 정리·블로그 SEO 진단·체험단 다이어리까지 가입 없이 100% 무료!\n👉 https://gifty.run/about?utm_source=kakao',
      blog:
        '블로그 운영에 필요한 움짤 제작, 배경 제거(누끼), 스티커 제작, 이웃 소통 지표, 블로그 SEO 진단, 체험단 다이어리를 한곳에 모은 100% 무료 웹 플랫폼 Gifty를 소개합니다.\n모든 파일 변환이 브라우저 내에서 안전하게 처리되어 개인정보 유출 걱정 없이 바로 사용할 수 있습니다.\n▶ Gifty 자세히 보기: https://gifty.run/about?utm_source=naver',
      sns:
        '블로거 필수 무료 툴 9가지를 한 번에 ✨\n움짤·누끼·스티커·이웃관리·SEO진단·체험단가계부 전부 무료!\n👉 https://gifty.run/about?utm_source=sns\n#Gifty #블로그필수사이트 #무료웹툴 #블로거추천',
    },
  },
];

/** 저장된 커스텀 OG 프리셋 불러오기 (없으면 기본값 반환) */
export function loadOgBannerPresets(): OgBannerPreset[] {
  if (typeof window === 'undefined') return DEFAULT_OG_BANNER_PRESETS;
  try {
    const raw = localStorage.getItem(OG_CUSTOM_STORAGE_KEY);
    if (!raw) return DEFAULT_OG_BANNER_PRESETS;
    const savedMap = JSON.parse(raw) as Record<string, Partial<OgBannerPreset>>;
    return DEFAULT_OG_BANNER_PRESETS.map((preset) => {
      const custom = savedMap[preset.id];
      if (!custom) return preset;
      return {
        ...preset,
        ...custom,
        chips: Array.isArray(custom.chips) && custom.chips.length === 3
          ? (custom.chips as [string, string, string])
          : preset.chips,
        promoCopies: {
          ...preset.promoCopies,
          ...(custom.promoCopies || {}),
        },
      };
    });
  } catch {
    return DEFAULT_OG_BANNER_PRESETS;
  }
}

/** 특정 카테고리 OG 프리셋 커스터마이징 저장 */
export function saveOgBannerPreset(updated: OgBannerPreset): OgBannerPreset[] {
  const current = loadOgBannerPresets();
  const next = current.map((p) => (p.id === updated.id ? updated : p));
  if (typeof window !== 'undefined') {
    try {
      const map: Record<string, OgBannerPreset> = {};
      next.forEach((p) => {
        map[p.id] = p;
      });
      localStorage.setItem(OG_CUSTOM_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }
  return next;
}

/** 특정 카테고리 또는 전체 OG 프리셋 기본값 복원 */
export function resetOgBannerPresets(id?: string): OgBannerPreset[] {
  if (typeof window === 'undefined') return DEFAULT_OG_BANNER_PRESETS;
  if (!id) {
    localStorage.removeItem(OG_CUSTOM_STORAGE_KEY);
    return DEFAULT_OG_BANNER_PRESETS;
  }
  const def = DEFAULT_OG_BANNER_PRESETS.find((p) => p.id === id);
  if (!def) return loadOgBannerPresets();
  return saveOgBannerPreset(def);
}

/** 둥근 사각형 패스 헬퍼 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** 텍스트 말줄임 자동 처리 */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + '…').width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + '…';
}

/**
 * 1200 x 630 표준 Open Graph 고화질 홍보 배너 Canvas 렌더링
 */
export function renderOgBannerToCanvas(
  canvas: HTMLCanvasElement,
  preset: OgBannerPreset
): void {
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontStack =
    '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';

  // 1. 배경 3단 대각선 그라디언트
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, preset.bgFrom);
  bgGrad.addColorStop(0.55, preset.bgVia);
  bgGrad.addColorStop(1, preset.bgTo);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. 우측 상단 & 좌측 하단 글로우 오브
  const glow1 = ctx.createRadialGradient(980, 120, 20, 980, 120, 420);
  glow1.addColorStop(0, preset.glowColor + '55');
  glow1.addColorStop(1, preset.glowColor + '00');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(180, 560, 20, 180, 560, 380);
  glow2.addColorStop(0, preset.accentColor + '40');
  glow2.addColorStop(1, preset.accentColor + '00');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 3. 미세한 도트 패턴 (프리미엄 질감)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let gx = 40; gx < W; gx += 36) {
    for (let gy = 40; gy < H; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. 외곽 프레임 글래스 테두리
  drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5. 좌상단 브랜드 로고 + 카테고리 배지
  const leftX = 76;
  drawRoundedRect(ctx, leftX, 66, 134, 44, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `900 24px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText('✨ Gifty.', leftX + 18, 89);

  // 카테고리 홍보 배지
  ctx.font = `800 18px ${fontStack}`;
  const badgeText = fitText(ctx, preset.badge, 420);
  const badgeW = Math.min(460, ctx.measureText(badgeText).width + 38);
  drawRoundedRect(ctx, leftX + 148, 66, badgeW, 44, 22);
  ctx.fillStyle = preset.accentColor + '33';
  ctx.fill();
  ctx.strokeStyle = preset.accentColor + 'aa';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillText(badgeText, leftX + 167, 89);

  // 6. 메인 헤드라인 (2줄)
  ctx.font = `900 58px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fitText(ctx, preset.headlineLine1, 700), leftX, 184);

  const line2Grad = ctx.createLinearGradient(leftX, 230, leftX + 640, 290);
  line2Grad.addColorStop(0, '#ffffff');
  line2Grad.addColorStop(1, preset.accentColor);
  ctx.fillStyle = line2Grad;
  ctx.fillText(fitText(ctx, preset.headlineLine2, 700), leftX, 256);

  // 7. 서브 카피
  ctx.font = `600 24px ${fontStack}`;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.fillText(fitText(ctx, preset.subtitle, 690), leftX, 326);

  // 8. 핵심 특징 3칩
  let chipX = leftX;
  const chipY = 374;
  ctx.font = `700 18px ${fontStack}`;
  for (const chip of preset.chips) {
    const label = `✓ ${chip}`;
    const chipW = ctx.measureText(label).width + 30;
    if (chipX + chipW > 790) break;
    drawRoundedRect(ctx, chipX, chipY, chipW, 42, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, chipX + 15, chipY + 22);
    chipX += chipW + 12;
  }

  // 9. 좌하단 CTA 버튼 + 도메인 주소
  ctx.font = `900 22px ${fontStack}`;
  const ctaLabel = fitText(ctx, preset.ctaText, 340);
  const ctaW = Math.max(240, ctx.measureText(ctaLabel).width + 54);
  drawRoundedRect(ctx, leftX, 468, ctaW, 66, 20);
  const ctaGrad = ctx.createLinearGradient(leftX, 468, leftX + ctaW, 534);
  ctaGrad.addColorStop(0, '#ffffff');
  ctaGrad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.fillStyle = preset.bgFrom;
  ctx.fillText(ctaLabel, leftX + 27, 502);

  // URL 표기
  const displayUrl = `gifty.run${preset.path === '/' ? '' : preset.path}`;
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(displayUrl, leftX + ctaW + 24, 502);

  // 10. 우측 글래스모피즘 비주얼 쇼케이스 카드
  const cardX = 830;
  const cardY = 116;
  const cardW = 304;
  const cardH = 398;

  // 카드 그림자 + 반투명 유리 배경
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 카드 상단 미니 윈도우 도트
  const dotColors = ['#fb7185', '#fbbf24', '#34d399'];
  dotColors.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(cardX + 34 + i * 20, cardY + 32, 6, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  // 중앙 이모지 서클 배지
  const circleCx = cardX + cardW / 2;
  const circleCy = cardY + 158;
  ctx.beginPath();
  ctx.arc(circleCx, circleCy, 74, 0, Math.PI * 2);
  ctx.fillStyle = preset.accentColor + '33';
  ctx.fill();
  ctx.strokeStyle = preset.accentColor + 'aa';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '76px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(preset.emoji, circleCx, circleCy + 5);

  // 하이라이트 수치 & 카테고리명
  ctx.font = `800 17px ${fontStack}`;
  ctx.fillStyle = preset.accentColor;
  ctx.fillText(fitText(ctx, preset.highlightLabel, cardW - 40), circleCx, cardY + 266);

  ctx.font = `900 36px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fitText(ctx, preset.highlightValue, cardW - 40), circleCx, cardY + 312);

  // 카드 하단 미니 바
  drawRoundedRect(ctx, cardX + 28, cardY + 346, cardW - 56, 30, 15);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fill();
  ctx.font = `700 14px ${fontStack}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillText('FREE · NO SIGNUP', circleCx, cardY + 362);

  // 정렬 원복
  ctx.textAlign = 'left';
}
