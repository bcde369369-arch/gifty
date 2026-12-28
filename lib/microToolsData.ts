export interface MicroToolPreset {
  quality: 'high' | 'normal' | 'community' | 'low';
  smart20mb: boolean;
  boomerang: boolean;
  hdrToneMap: 'auto' | 'force' | 'off';
  badgeLabel: string;
}

export interface MicroToolSpec {
  slug: string;
  shortName: string;
  category: '포맷 변환' | '플랫폼 최적화' | '편집·효과';
  emoji: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  badge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  preset: MicroToolPreset;
  recommendedSpec: {
    width: string;
    fps: string;
    maxSize: string;
    tip: string;
  };
  highlights: Array<{ title: string; desc: string }>;
  steps: Array<{ title: string; desc: string }>;
  faqs: Array<{ q: string; a: string }>;
  relatedSlugs: string[];
}

export const MICRO_TOOLS: MicroToolSpec[] = [
  {
    slug: 'mp4-to-gif',
    shortName: 'MP4 → GIF 변환기',
    category: '포맷 변환',
    emoji: '🎬',
    seoTitle: 'MP4 GIF 변환 무료 · 무설치 고화질 움짤 만들기 | Gifty',
    seoDescription:
      'MP4 동영상을 회원가입·워터마크 없이 브라우저에서 1초 만에 초고화질 GIF 움짤로 변환하세요. 서버 업로드 없는 100% 로컬 처리.',
    keywords: ['MP4 GIF 변환', 'MP4 움짤 만들기', '동영상 GIF 변환 무료', '고화질 GIF 변환기'],
    badge: 'MP4 → GIF 전용 프리셋 적용됨',
    heroTitle: 'MP4 동영상을',
    heroHighlight: '초고화질 GIF 움짤로',
    heroSubtitle:
      '설치나 회원가입 없이 브라우저에서 즉시 변환합니다. 256색 스마트 팔레트로 계단 현상 없이 선명한 MP4→GIF 결과물을 받아보세요.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: 'MP4 고화질 표준 프리셋',
    },
    recommendedSpec: {
      width: '480px ~ 640px',
      fps: '10 ~ 15 fps',
      maxSize: '20MB 이하 자동 최적화',
      tip: '3~6초 핵심 동작 구간만 잘라내면 화질은 선명하고 용량은 5MB 이하로 가볍게 완성됩니다.',
    },
    highlights: [
      { title: '100% 브라우저 로컬 변환', desc: '동영상이 외부 서버로 전송되지 않아 개인 영상도 안심하고 변환할 수 있습니다.' },
      { title: '워터마크 ZERO · 평생 무료', desc: '결과물에 강제 로고나 워터마크가 전혀 남지 않는 깔끔한 원본을 제공합니다.' },
      { title: 'GIF + WebP 동시 생성', desc: '표준 GIF와 용량이 1/5 수준인 트루컬러 애니메이션 WebP를 한 번에 다운로드할 수 있습니다.' },
    ],
    steps: [
      { title: 'MP4 파일 드래그 또는 선택', desc: 'PC나 스마트폰에 저장된 MP4 영상을 위 업로드 영역에 끌어다 놓으세요.' },
      { title: '원하는 구간 슬라이더로 자르기', desc: '타임라인 양방향 슬라이더로 움짤로 만들 3~15초 구간을 정확히 지정합니다.' },
      { title: '고화질 GIF 즉시 다운로드', desc: '[마법처럼 움짤 만들기]를 누르면 256색 최적 팔레트로 변환 후 바로 저장됩니다.' },
    ],
    faqs: [
      {
        q: 'MP4를 GIF로 변환할 때 화질 저하를 줄이는 방법은?',
        a: 'Gifty는 일반 단일 팔레트 대신 프레임별 256색 스마트 팔레트(palettegen/paletteuse)를 적용해 원본 색감을 최대한 유지합니다. 구간을 5초 이내로 줄이고 고화질 옵션을 선택하면 더욱 선명합니다.',
      },
      {
        q: '큰 용량의 MP4 파일도 변환할 수 있나요?',
        a: '네, 브라우저 메모리에서 직접 처리되므로 수백 MB의 MP4 영상도 서버 업로드 대기 시간 없이 바로 불러와 원하는 구간만 잘라 변환할 수 있습니다.',
      },
      {
        q: '아이폰·안드로이드 모바일에서도 MP4→GIF 변환이 되나요?',
        a: '네, Safari와 Chrome 기본 브라우저에서 별도 앱 설치 없이 동일하게 변환 및 저장이 가능합니다.',
      },
    ],
    relatedSlugs: ['mov-to-gif', 'gif-compressor', 'naver-blog-gif'],
  },
  {
    slug: 'mov-to-gif',
    shortName: '아이폰 MOV → GIF 변환기',
    category: '포맷 변환',
    emoji: '📱',
    seoTitle: 'MOV GIF 변환 · 아이폰 HDR 영상 색감 복원 움짤 만들기 | Gifty',
    seoDescription:
      '아이폰에서 찍은 MOV 동영상이 하얗게 뜨는 HDR 색감 깨짐을 자동 보정해 선명한 GIF 움짤로 무료 변환합니다.',
    keywords: ['MOV GIF 변환', '아이폰 동영상 움짤', '아이폰 HDR 색감 보정', 'MOV 움짤 만들기'],
    badge: '아이폰 MOV · HDR 색감 자동 복원 활성화',
    heroTitle: '아이폰 MOV 영상을',
    heroHighlight: '색감 깨짐 없이 GIF로',
    heroSubtitle:
      '아이폰 4K·HDR MOV 영상을 변환할 때 화면이 하얗게 날아가는 현상을 자동 감지해 원본 색감 그대로 선명한 움짤로 만들어 드립니다.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'force',
      badgeLabel: '아이폰 MOV HDR 색감 복원 ON',
    },
    recommendedSpec: {
      width: '480px ~ 600px',
      fps: '12 fps',
      maxSize: '20MB 이하 자동 세이프',
      tip: '아이폰 HDR 영상은 기본 변환기에서 물 빠진 색감으로 나오기 쉽습니다. 본 페이지에서는 HDR 톤매핑 보정이 기본 적용됩니다.',
    },
    highlights: [
      { title: 'HDR 색감 자동 복원 엔진', desc: '아이폰 Dolby Vision·HDR10 MOV 영상의 과노출/물빠짐을 자동으로 자연스럽게 보정합니다.' },
      { title: '코덱 변환 없이 바로 업로드', desc: 'MOV를 MP4로 미리 바꿀 필요 없이 원본 MOV 파일을 그대로 올려 바로 GIF로 만듭니다.' },
      { title: '네이버 블로그 20MB 자동 맞춤', desc: '4K MOV로 촬영한 영상도 블로그 업로드 제한에 걸리지 않게 스마트 압축합니다.' },
    ],
    steps: [
      { title: '아이폰 MOV 영상 불러오기', desc: '사진 보관함이나 에어드랍으로 옮긴 MOV 파일을 선택하세요.' },
      { title: 'HDR 색감 복원 확인 및 구간 지정', desc: 'HDR 자동 보정이 켜진 상태에서 핵심 3~5초 구간을 선택합니다.' },
      { title: '선명한 GIF 다운로드', desc: '변환 완료 후 원본 색감이 살아있는 GIF를 기기에 바로 저장하세요.' },
    ],
    faqs: [
      {
        q: '아이폰 영상을 GIF로 바꾸면 왜 하얗게 뜨나요?',
        a: '최신 아이폰은 10비트 HDR(HLG/Dolby Vision)로 촬영되는데, 일반 GIF 변환기가 이를 SDR로 톤매핑하지 못해 색이 날아갑니다. Gifty는 HDR 톤매핑 보정 기능을 기본 제공합니다.',
      },
      {
        q: '아이폰 라이브포토(Live Photo)도 변환할 수 있나요?',
        a: '아이폰 사진 앱에서 라이브포토를 열고 [공유] → [비디오로 저장]을 누르면 MOV 파일이 생성됩니다. 해당 파일을 바로 올리시면 됩니다.',
      },
      {
        q: '카카오톡 인앱 브라우저에서 저장이 안 될 때는?',
        a: '오른쪽 아래 [Safari로 열기]를 눌러 기본 브라우저에서 접속하시면 사진 앱에 정상 저장됩니다.',
      },
    ],
    relatedSlugs: ['iphone-livephoto-gif', 'mp4-to-gif', 'naver-blog-gif'],
  },
  {
    slug: 'naver-blog-gif',
    shortName: '네이버 블로그 20MB 움짤',
    category: '플랫폼 최적화',
    emoji: '💚',
    seoTitle: '네이버 블로그 움짤 만들기 · 20MB 용량 제한 자동 최적화 | Gifty',
    seoDescription:
      '네이버 블로그 20MB 업로드 실패 걱정 끝! 480px·10~12fps·스마트 20MB 자동 압축으로 맛집·제품 리뷰 고화질 움짤을 1초 만에 제작하세요.',
    keywords: ['네이버 블로그 움짤 만들기', '네이버 블로그 GIF 용량', '블로그 20MB 움짤', '맛집 블로그 움짤'],
    badge: '네이버 블로그 20MB 세이프 프리셋 적용',
    heroTitle: '네이버 블로그용',
    heroHighlight: '20MB 컷 고화질 움짤',
    heroSubtitle:
      '업로드 튕김 없는 20MB 이하 스마트 자동 압축! 음식 지글지글 샷부터 제품 언박싱까지 블로그 체류시간을 2배 높이는 움짤을 만들어 보세요.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '네이버 블로그 20MB 세이프',
    },
    recommendedSpec: {
      width: '480px ~ 600px',
      fps: '10 ~ 12 fps',
      maxSize: '20MB 이하 엄수 (권장 5~10MB)',
      tip: '모바일 네이버 블로그 로딩 속도를 위해 1개당 5~10MB 이내로 제작하면 이탈률이 크게 줄어듭니다.',
    },
    highlights: [
      { title: '20MB 초과 자동 방어', desc: '변환 결과가 20MB를 넘지 않도록 해상도와 프레임을 자동 조율해 업로드 실패를 막습니다.' },
      { title: '맛집·리뷰 HDR 색감 보정', desc: '조명이 강한 식당·카페에서 찍은 음식 영상의 먹음직스러운 색감을 그대로 살립니다.' },
      { title: '블로그 생태계 원스톱 연동', desc: '움짤 제작 후 내돈내산 스티커 제작, 블로그 SEO 지수 진단, 체험단 일정 관리까지 바로 이어집니다.' },
    ],
    steps: [
      { title: '촬영한 리뷰·맛집 영상 올리기', desc: '스마트폰으로 찍은 짧은 음식·제품 영상을 업로드하세요.' },
      { title: '가장 맛있는 3~5초 하이라이트 선택', desc: '치즈가 늘어나는 순간, 국물이 끓는 순간 등 핵심 3~5초만 자릅니다.' },
      { title: '20MB 세이프 움짤 다운로드', desc: '완성된 GIF를 네이버 스마트에디터 ONE에 사진 첨부로 바로 올리세요.' },
    ],
    faqs: [
      {
        q: '네이버 블로그 GIF 최대 용량 제한은 얼마인가요?',
        a: '네이버 블로그는 이미지/GIF 1개당 최대 20MB까지 업로드를 허용합니다. 20MB를 1KB라도 초과하면 업로드 오류가 발생하므로 Gifty의 스마트 20MB 압축 옵션을 켜두는 것이 안전합니다.',
      },
      {
        q: '블로그 대표 썸네일도 움짤로 설정할 수 있나요?',
        a: '네, 네이버 블로그에 GIF를 올린 뒤 [대표]로 지정하면 검색 결과와 피드에서 움직이는 썸네일로 노출되어 클릭률(CTR)을 크게 높일 수 있습니다.',
      },
      {
        q: '글 하나에 움짤은 몇 개 넣는 게 좋나요?',
        a: '모바일 로딩 속도와 체류시간 밸런스를 고려해 포스팅 1편당 2~4개(각 5MB 내외)의 핵심 움짤을 배치하는 것이 가장 효과적입니다.',
      },
    ],
    relatedSlugs: ['gif-compressor', 'mov-to-gif', 'gif-subtitle-maker'],
  },
  {
    slug: 'gif-compressor',
    shortName: 'GIF 용량 줄이기 · 압축',
    category: '플랫폼 최적화',
    emoji: '⚡',
    seoTitle: 'GIF 용량 줄이기 · 화질 유지 무료 움짤 압축기 (20MB/10MB) | Gifty',
    seoDescription:
      '용량이 커서 업로드 안 되는 동영상·움짤을 화질 저하 없이 20MB·10MB·5MB 이하로 가볍게 압축하세요. 100% 무료·무설치.',
    keywords: ['GIF 용량 줄이기', '움짤 용량 줄이기', 'GIF 압축 무료', '움짤 10MB 이하'],
    badge: '스마트 용량 다이어트 압축 모드 활성화',
    heroTitle: '화질은 지키면서',
    heroHighlight: 'GIF 용량 절반으로 압축',
    heroSubtitle:
      '네이버 블로그(20MB), 디시·펨코(10MB), 카카오톡(5MB) 제한 때문에 업로드가 막혔나요? 스마트 팔레트와 최적 프레임으로 가볍게 줄여드립니다.',
    preset: {
      quality: 'community',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '스마트 경량 압축 (10MB 타겟)',
    },
    recommendedSpec: {
      width: '400px ~ 480px',
      fps: '10 fps',
      maxSize: '5MB ~ 10MB 이하',
      tip: '해상도를 480px로 맞추고 재생 길이를 4초 이내로 줄이면 화질 체감 손실 없이 용량이 60~70% 줄어듭니다.',
    },
    highlights: [
      { title: '용량 대비 최고 화질 알고리즘', desc: '불필요한 색상 데이터를 정리하는 2-pass 팔레트 압축으로 용량은 줄이고 선명도는 지킵니다.' },
      { title: 'WebP 초경량 보너스 제공', desc: '동일 화질 대비 용량이 1/5 수준인 애니메이션 WebP 파일도 함께 내려받을 수 있습니다.' },
      { title: '실시간 용량 배지 확인', desc: '변환 직후 MB 용량과 플랫폼 통과 여부를 한눈에 바로 확인할 수 있습니다.' },
    ],
    steps: [
      { title: '용량을 줄일 영상 업로드', desc: '용량 초과가 뜨는 원본 동영상 파일을 올려주세요.' },
      { title: '불필요한 앞뒤 구간 트리밍', desc: '핵심 구간만 남기면 압축률이 가장 크게 올라갑니다.' },
      { title: '경량화된 GIF/WebP 저장', desc: '10MB 미만으로 깔끔하게 압축된 파일을 바로 다운로드합니다.' },
    ],
    faqs: [
      {
        q: 'GIF 용량을 가장 효과적으로 줄이는 3가지 요소는?',
        a: '① 재생 길이(3~5초 권장), ② 가로 해상도(480px 이하), ③ 초당 프레임(10~12fps) 순서로 용량에 큰 영향을 줍니다.',
      },
      {
        q: '10MB 이하로 맞추려면 어떤 프리셋을 써야 하나요?',
        a: '본 페이지에 기본 설정된 [디시·커뮤니티 10MB] 프리셋을 그대로 사용하시면 10MB 이하로 안전하게 압축됩니다.',
      },
      {
        q: '압축 시 서버에 파일이 남나요?',
        a: '아니요. 모든 압축 연산은 사용자의 브라우저 내부(WebAssembly)에서만 실행되므로 서버에 파일이 저장되지 않습니다.',
      },
    ],
    relatedSlugs: ['naver-blog-gif', 'dcinside-gif', 'kakaotalk-gif'],
  },
  {
    slug: 'dcinside-gif',
    shortName: '디시·펨코 10MB 움짤',
    category: '플랫폼 최적화',
    emoji: '🔥',
    seoTitle: '디시인사이드·펨코·더쿠 10MB 이하 움짤 만들기 무료 | Gifty',
    seoDescription:
      '디시인사이드, 에펨코리아, 더쿠, 루리웹 등 커뮤니티 10MB 업로드 규격을 100% 통과하는 고화질 움짤 변환기.',
    keywords: ['디시 움짤 만들기', '펨코 움짤 용량', '더쿠 GIF 10MB', '커뮤니티 움짤 변환기'],
    badge: '커뮤니티 10MB 규격 프리셋 기본 적용',
    heroTitle: '디시·펨코·더쿠',
    heroHighlight: '10MB 컷 고화질 움짤',
    heroSubtitle:
      '커뮤니티 업로드 용량 제한(10MB)에 딱 맞춘 전용 프리셋! 스포츠 하이라이트, 방송 짤, 게임 클립을 끊김 없이 깔끔하게 변환하세요.',
    preset: {
      quality: 'community',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '커뮤니티 10MB 컷 프리셋',
    },
    recommendedSpec: {
      width: '480px',
      fps: '12 fps',
      maxSize: '10MB 이하 엄수',
      tip: '역동적인 스포츠·게임 장면은 480px, 12fps에 4~6초 길이가 10MB 이내에서 가장 부드럽습니다.',
    },
    highlights: [
      { title: '10MB 통과 여부 자동 판정', desc: '변환 완료 시 10MB 규격 통과 배지를 즉시 띄워 업로드 실패를 원천 차단합니다.' },
      { title: '예능 자막·모자이크 지원', desc: '방송 짤에 예능 스타일 노란 자막을 넣거나 민감한 부분을 AI 모자이크로 가릴 수 있습니다.' },
      { title: '모바일 데이터 친화적 압축', desc: '커뮤니티 모바일 이용자도 버벅임 없이 바로 재생되는 최적 용량으로 인코딩합니다.' },
    ],
    steps: [
      { title: '영상 클립 업로드', desc: '녹화한 방송·스포츠·게임 MP4/MOV 영상을 올려주세요.' },
      { title: '핵심 짤 구간 & 자막 편집', desc: '원하는 3~6초 구간을 자르고 필요시 드립 자막이나 모자이크를 추가합니다.' },
      { title: '10MB 통과 확인 후 저장', desc: '초록색 10MB 통과 배지를 확인하고 바로 커뮤니티에 업로드하세요.' },
    ],
    faqs: [
      {
        q: '디시인사이드·에펨코리아 움짤 최대 용량은 몇 MB인가요?',
        a: '대부분의 국내 커뮤니티는 GIF 1개당 10MB(일부 게시판 15~20MB)를 상한으로 둡니다. 10MB 이하로 만들면 거의 모든 커뮤니티에 문제없이 올라갑니다.',
      },
      {
        q: '움짤에 모자이크나 자막도 바로 넣을 수 있나요?',
        a: '네! 별도 편집 프로그램 없이 에디터 안에서 AI 얼굴 모자이크와 예능 자막 프리셋을 바로 적용할 수 있습니다.',
      },
      {
        q: '워터마크가 찍히나요?',
        a: '절대 찍히지 않습니다. 100% 깨끗한 원본 움짤로 저장됩니다.',
      },
    ],
    relatedSlugs: ['gif-compressor', 'gif-subtitle-maker', 'mp4-to-gif'],
  },
  {
    slug: 'kakaotalk-gif',
    shortName: '카카오톡 5MB 자동재생 움짤',
    category: '플랫폼 최적화',
    emoji: '💬',
    seoTitle: '카카오톡 움짤 만들기 · 5MB 이하 자동재생 GIF 변환 무료 | Gifty',
    seoDescription:
      '카카오톡 채팅방에서 클릭 없이 바로 자동재생되는 5MB 이하 가벼운 GIF 움짤을 1초 만에 만들어 보세요.',
    keywords: ['카카오톡 움짤 만들기', '카톡 GIF 자동재생', '카톡 5MB 움짤', '카톡 짤 만들기'],
    badge: '카카오톡 5MB 자동재생 초경량 프리셋',
    heroTitle: '카카오톡 채팅방',
    heroHighlight: '5MB 자동재생 움짤',
    heroSubtitle:
      '카톡에서 5MB가 넘으면 눌러야 재생됩니다. 5MB 이하 초경량 프리셋으로 단톡방에서 바로 움직이는 찰진 짤을 만들어 보세요!',
    preset: {
      quality: 'low',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '카톡 5MB 자동재생 프리셋',
    },
    recommendedSpec: {
      width: '360px ~ 420px',
      fps: '10 fps',
      maxSize: '5MB 이하 (자동재생 조건)',
      tip: '카카오톡 대화창은 화면 폭이 좁아 360~420px로 만들어도 매우 선명하며, 3~4초 길이면 2~3MB로 쾌적합니다.',
    },
    highlights: [
      { title: '카톡 자동재생 5MB 최적화', desc: '단톡방에서 클릭 없이 즉시 움직이는 5MB 이하 경량 설정이 기본 적용되어 있습니다.' },
      { title: '예능 드립 자막 원클릭 추가', desc: '친구들에게 보낼 웃긴 짤에 예능 옐로우·동글 민트 자막을 1초 만에 얹을 수 있습니다.' },
      { title: '초고속 모바일 변환', desc: '가벼운 해상도로 인코딩되어 스마트폰에서도 몇 초 만에 빠르게 완성됩니다.' },
    ],
    steps: [
      { title: '영상 선택하기', desc: '반려동물, 친구 영상, 재미있는 클립을 업로드하세요.' },
      { title: '2~4초 핵심 리액션 자르기', desc: '가장 웃긴 표정이나 동작 2~4초를 선택하고 자막을 추가합니다.' },
      { title: '저장 후 카톡 전송', desc: '5MB 이하로 완성된 GIF를 저장해 카카오톡 사진으로 바로 보내세요.' },
    ],
    faqs: [
      {
        q: '카카오톡에서 GIF가 자동재생되지 않는 이유는?',
        a: '카카오톡은 데이터 절약을 위해 일정 용량(약 5MB)을 초과하는 GIF는 사용자가 직접 터치해야 재생되도록 제한합니다. 본 페이지의 경량 프리셋을 쓰면 자동재생 조건을 쉽게 맞출 수 있습니다.',
      },
      {
        q: '카톡 인앱 브라우저에서 열었는데 다운로드가 안 돼요.',
        a: '카카오톡 내부 브라우저는 파일 다운로드를 막아두었습니다. 상단 빨간 안내 배너의 [기본 브라우저로 이동하기] 버튼을 누르시면 바로 저장됩니다.',
      },
      {
        q: '개인 영상이 유출될 걱정은 없나요?',
        a: '네, 서버로 업로드되지 않고 내 휴대폰/PC 브라우저 안에서만 변환되므로 100% 안전합니다.',
      },
    ],
    relatedSlugs: ['gif-compressor', 'gif-subtitle-maker', 'boomerang-gif'],
  },
  {
    slug: 'boomerang-gif',
    shortName: '부메랑(역재생) 움짤 메이커',
    category: '편집·효과',
    emoji: '🔁',
    seoTitle: '부메랑 움짤 만들기 · 무한 반복 역재생 GIF 무료 제작기 | Gifty',
    seoDescription:
      '일반 동영상을 인스타그램 부메랑처럼 앞으로 갔다가 뒤로 돌아오는 무한 반복(핑퐁) GIF 움짤로 무료 변환하세요.',
    keywords: ['부메랑 움짤 만들기', '역재생 GIF', '무한반복 움짤', '인스타 부메랑 변환'],
    badge: '부메랑(정재생+역재생) 모드 기본 ON',
    heroTitle: '일반 동영상을',
    heroHighlight: '마법 같은 부메랑 움짤로',
    heroSubtitle:
      '부메랑 앱으로 따로 찍지 않아도 괜찮습니다. 이미 찍어둔 일반 동영상에 정재생+역재생 핑퐁 루프를 자동 적용해 시선을 사로잡으세요.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: true,
      hdrToneMap: 'auto',
      badgeLabel: '부메랑(핑퐁 역재생) ON',
    },
    recommendedSpec: {
      width: '480px ~ 600px',
      fps: '12 ~ 15 fps',
      maxSize: '10MB 이하 권장',
      tip: '부메랑은 정재생+역재생으로 길이가 2배가 되므로 원본 구간을 1.5~2.5초로 짧게 잡는 것이 가장 리듬감 있고 예쁩니다!',
    },
    highlights: [
      { title: '정재생 + 역재생 완벽 루프', desc: '끊김 없는 핑퐁 반복 재생으로 음식 짠! 건배 샷, 점프 샷, 언박싱에 찰떡입니다.' },
      { title: '배속 조절(1.2x / 1.5x) 결합', desc: '약간 빠르게(1.2x~1.5x) 설정하면 인스타그램 부메랑 특유의 통통 튀는 느낌을 살릴 수 있습니다.' },
      { title: '인스타 스토리·블로그 겸용', desc: 'GIF와 초고화질 WebP를 동시에 뽑아 블로그와 SNS 어디에나 바로 활용하세요.' },
    ],
    steps: [
      { title: '일반 동영상 업로드', desc: '평소처럼 찍어둔 2~5초짜리 짧은 영상을 올립니다.' },
      { title: '1.5~2.5초 동작 구간 지정', desc: '부메랑 옵션이 자동으로 켜져 있으니 가장 역동적인 2초 구간만 잡아주세요.' },
      { title: '무한 루프 부메랑 GIF 저장', desc: '변환 버튼을 누르면 매끄러운 왕복 부메랑 움짤이 완성됩니다.' },
    ],
    faqs: [
      {
        q: '부메랑 움짤은 몇 초 구간이 제일 자연스럽나요?',
        a: '1.5초에서 2.5초 사이가 가장 리듬감이 좋습니다. 길이가 2배(정방향+역방향)가 되기 때문에 3초 이하로 잡아야 용량도 가볍고 지루하지 않습니다.',
      },
      {
        q: '부메랑 속도를 더 경쾌하게 바꿀 수 있나요?',
        a: '네, 에디터의 재생 속도 옵션에서 1.25x 또는 1.5x를 선택하면 인스타그램 부메랑과 똑같은 경쾌한 템포가 만들어집니다.',
      },
      {
        q: '워터마크나 앱 설치가 필요한가요?',
        a: '별도 앱 설치나 워터마크 없이 웹 브라우저에서 바로 무료로 제작됩니다.',
      },
    ],
    relatedSlugs: ['naver-blog-gif', 'kakaotalk-gif', 'gif-subtitle-maker'],
  },
  {
    slug: 'video-to-webp',
    shortName: '동영상 → WebP 변환기',
    category: '포맷 변환',
    emoji: '✨',
    seoTitle: '동영상 WebP 변환 · GIF보다 5배 가벼운 트루컬러 움짤 | Gifty',
    seoDescription:
      '256색 제한이 있는 GIF 대신 1,670만 트루컬러와 1/5 초경량 용량을 제공하는 애니메이션 WebP로 동영상을 무료 변환하세요.',
    keywords: ['동영상 WebP 변환', 'MP4 WebP 변환', '애니메이션 WebP 만들기', '티스토리 WebP 움짤'],
    badge: '트루컬러 초경량 WebP 동시 추출',
    heroTitle: 'GIF보다 5배 가벼운',
    heroHighlight: '초고화질 애니메이션 WebP',
    heroSubtitle:
      '티스토리·워드프레스·쇼핑몰 상세페이지 SEO 속도를 높이고 싶다면? 256색 색깨짐 없는 트루컬러 애니메이션 WebP로 변환하세요.',
    preset: {
      quality: 'high',
      smart20mb: false,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '고화질 WebP + GIF 동시 생성',
    },
    recommendedSpec: {
      width: '600px ~ 720px',
      fps: '15 fps',
      maxSize: '1MB ~ 3MB (GIF 대비 1/5)',
      tip: '티스토리·워드프레스 운영자는 GIF 대신 WebP를 쓰면 구글 Core Web Vitals(LCP) 점수가 크게 개선됩니다.',
    },
    highlights: [
      { title: '1,670만 트루컬러 선명도', desc: 'GIF의 256색 디더링(점박이 노이즈) 없이 원본 영상에 가까운 매끄러운 그라데이션을 유지합니다.' },
      { title: '압도적인 용량 절감 (최대 80%)', desc: '같은 화질에서 GIF보다 3~5배 가벼워 블로그와 쇼핑몰 로딩 속도를 극적으로 높입니다.' },
      { title: 'GIF 백업 파일까지 한 번에', desc: '변환 한 번으로 애니메이션 WebP와 표준 GIF 두 가지를 모두 내려받을 수 있습니다.' },
    ],
    steps: [
      { title: '고화질 동영상 파일 업로드', desc: 'MP4, MOV, WebM 영상을 업로드합니다.' },
      { title: '구간 및 고화질 옵션 확인', desc: '원하는 3~10초 구간을 지정합니다.' },
      { title: '[WebP 다운로드] 버튼 클릭', desc: '변환 완료 화면에서 초록색 [WebP 다운로드 (용량 1/5 · 고화질)] 버튼을 눌러 저장합니다.' },
    ],
    faqs: [
      {
        q: '애니메이션 WebP는 어디서 사용할 수 있나요?',
        a: 'Chrome, Safari, Edge, Firefox 등 모든 최신 브라우저와 티스토리, 워드프레스, 스마트스토어, 노션 등에서 완벽하게 자동재생됩니다.',
      },
      {
        q: '구글 SEO(애드센스)에 WebP가 더 유리한가요?',
        a: '네! 구글 페이지스피드(PageSpeed Insights)는 무거운 GIF 대신 차세대 포맷인 WebP 사용을 공식 권장하며, 로딩 속도가 빨라져 검색 순위와 애드센스 수익에 긍정적입니다.',
      },
      {
        q: '네이버 블로그에서도 WebP가 되나요?',
        a: '네이버 블로그는 표준 GIF 호환성이 가장 안정적이므로, 함께 생성되는 GIF 파일을 사용하시는 것을 권장합니다.',
      },
    ],
    relatedSlugs: ['mp4-to-gif', 'gif-compressor', 'naver-blog-gif'],
  },
  {
    slug: 'iphone-livephoto-gif',
    shortName: '아이폰 라이브포토 → GIF',
    category: '포맷 변환',
    emoji: '🍎',
    seoTitle: '아이폰 라이브포토 GIF 변환 · 화질 저하 없는 무료 움짤 | Gifty',
    seoDescription:
      '아이폰 기본 변환 시 화질이 깨지는 라이브포토(Live Photo)를 선명한 고화질 GIF 움짤로 무료 변환하는 가장 쉬운 방법.',
    keywords: ['아이폰 라이브포토 GIF', '라이브포토 움짤 변환', '아이폰 움짤 화질 저하', 'Live Photo to GIF'],
    badge: '아이폰 라이브포토 · HDR 색감 보정 최적화',
    heroTitle: '아이폰 라이브포토를',
    heroHighlight: '화질 깨짐 없는 GIF로',
    heroSubtitle:
      '단축어나 기본 앱으로 바꾸면 뭉개지던 라이브포토 화질! 비디오로 저장한 뒤 Gifty에 올리면 HDR 색감까지 살려 선명하게 변환합니다.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'force',
      badgeLabel: '라이브포토 HDR 고화질 프리셋',
    },
    recommendedSpec: {
      width: '480px ~ 600px',
      fps: '12 ~ 15 fps',
      maxSize: '5MB ~ 15MB',
      tip: '아이폰 사진 앱에서 라이브포토 선택 → 우측 상단(···) → [비디오로 저장] 후 해당 영상을 업로드하세요!',
    },
    highlights: [
      { title: '라이브포토 특화 1.5초~3초 최적화', desc: '짧은 라이브포토 클립의 디테일을 살려주는 고밀도 256색 팔레트를 생성합니다.' },
      { title: '아이폰 HDR 물빠짐 자동 교정', desc: '최신 아이폰에서 찍은 라이브포토가 하얗게 뜨는 현상을 자동으로 보정합니다.' },
      { title: '부메랑·자막 추가까지 한 번에', desc: '1.5초 라이브포토에 부메랑 옵션을 켜면 3초짜리 자연스러운 반복 움짤이 됩니다.' },
    ],
    steps: [
      { title: '아이폰에서 [비디오로 저장]', desc: '사진 앱에서 라이브포토를 열고 메뉴(···) → [비디오로 저장]을 눌러 MOV로 만듭니다.' },
      { title: '저장된 비디오 업로드', desc: '방금 저장된 짧은 영상을 위 영역에 업로드하세요.' },
      { title: '고화질 GIF 다운로드', desc: 'HDR 보정이 적용된 선명한 GIF를 받아 블로그나 카톡에 바로 쓰세요.' },
    ],
    faqs: [
      {
        q: '아이폰 라이브포토를 바로 올릴 수 없나요?',
        a: '웹 브라우저 보안 정책상 라이브포토 원본을 선택하면 정지 사진(JPG/HEIC)만 넘어오는 경우가 많습니다. 사진 앱에서 1초 만에 [비디오로 저장] 후 올리시면 움직이는 원본 그대로 변환됩니다.',
      },
      {
        q: '단축어 앱으로 변환하는 것보다 뭐가 좋은가요?',
        a: '아이폰 기본 단축어는 해상도와 색상이 크게 뭉개지고 용량 조절이 어렵습니다. Gifty는 HDR 보정, 20MB 스마트 압축, 자막·부메랑까지 정밀하게 제어할 수 있습니다.',
      },
      {
        q: '여러 장의 라이브포토를 이어붙일 수 있나요?',
        a: '아이폰 사진 앱에서 여러 라이브포토를 선택한 뒤 [비디오로 저장]을 누르면 하나의 영상으로 합쳐집니다. 그 영상을 올리시면 연속 움짤이 됩니다!',
      },
    ],
    relatedSlugs: ['mov-to-gif', 'boomerang-gif', 'naver-blog-gif'],
  },
  {
    slug: 'gif-subtitle-maker',
    shortName: '움짤 자막·텍스트 넣기',
    category: '편집·효과',
    emoji: '✍️',
    seoTitle: '움짤 자막 넣기 · GIF 텍스트·예능 폰트 무료 편집기 | Gifty',
    seoDescription:
      '동영상 움짤에 예능 옐로우·손글씨·주아체 한글 폰트 자막과 테두리를 1초 만에 넣고 고화질 GIF로 무료 저장하세요.',
    keywords: ['움짤 자막 넣기', 'GIF 텍스트 추가', '움짤 글씨 넣기', '예능 자막 움짤'],
    badge: '한글 예능 폰트 4종 · 5가지 자막 프리셋 탑재',
    heroTitle: '움짤에 찰진',
    heroHighlight: '한글 예능 자막 넣기',
    heroSubtitle:
      '포토샵이나 프리미어 없이도 OK! 예능 옐로우, 감성 손글씨, 긴급 속보 스타일까지 클릭 한 번으로 완벽한 한글 자막 움짤을 만들어 보세요.',
    preset: {
      quality: 'normal',
      smart20mb: true,
      boomerang: false,
      hdrToneMap: 'auto',
      badgeLabel: '한글 자막 편집 추천 프리셋',
    },
    recommendedSpec: {
      width: '480px ~ 600px',
      fps: '10 ~ 12 fps',
      maxSize: '10MB ~ 20MB',
      tip: '자막 가독성을 높이려면 외곽선(테두리)을 굵게 설정하고, 1줄당 12자 이내로 짧게 적는 것이 가장 깔끔합니다.',
    },
    highlights: [
      { title: '인기 한글 폰트 4종 내장', desc: '검은고딕(예능), 주아체(귀여움), 개구체(손글씨), 나눔고딕(깔끔)을 설치 없이 바로 씁니다.' },
      { title: '원클릭 예능 프리셋 5종', desc: '색상·외곽선·위치를 고민할 필요 없이 예능 옐로우·긴급 충격 등 검증된 스타일을 클릭하세요.' },
      { title: '블로그 워터마크 동시 삽입', desc: '자막과 별도로 내 블로그 아이디·로고 워터마크를 구석에 깔끔하게 넣을 수 있습니다.' },
    ],
    steps: [
      { title: '자막을 넣을 영상 업로드', desc: '동영상을 업로드하고 원하는 구간을 지정하세요.' },
      { title: '자막 입력 & 스타일 프리셋 클릭', desc: '에디터의 자막 칸에 문구를 적고 예능 옐로우 등 원하는 프리셋을 고릅니다.' },
      { title: '자막 합성 GIF 다운로드', desc: '영상이 깨지지 않고 또렷한 한글 자막이 박힌 고화질 움짤이 완성됩니다.' },
    ],
    faqs: [
      {
        q: '한글 폰트가 깨지지 않나요?',
        a: '네! Gifty는 검증된 상업적 무료 한글 폰트(검은고딕, 주아, 개구, 나눔고딕)를 엔진에 직접 내장해 깨짐 없이 선명하게 렌더링합니다.',
      },
      {
        q: '자막 위치(상단/중앙/하단)나 크기도 바꿀 수 있나요?',
        a: '네, 자막 상세 설정을 열면 글자 크기, 색상, 테두리 두께, 상단/중앙/하단 위치를 자유롭게 커스텀할 수 있습니다.',
      },
      {
        q: '내 블로그 출처 워터마크도 같이 넣을 수 있나요?',
        a: '네, 자막 기능 아래의 [워터마크] 옵션에서 내 블로그 이름이나 로고 PNG를 함께 넣을 수 있습니다.',
      },
    ],
    relatedSlugs: ['dcinside-gif', 'kakaotalk-gif', 'naver-blog-gif'],
  },
];

export function getMicroToolBySlug(slug: string): MicroToolSpec | undefined {
  return MICRO_TOOLS.find((t) => t.slug === slug);
}
