import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = [
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Gifty 인스타 언팔 확인 · 맞팔 안한 사람 찾기',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web',
    url: 'https://gifty.run/insta-unfollow',
    inLanguage: 'ko-KR',
    description:
      '인스타그램 로그인·비밀번호 입력 없이 공식 내 정보 다운로드(ZIP/JSON/HTML) 파일로 맞팔 안 한 사람(언팔로우)을 1초 만에 안전하게 찾는 무료 웹 도구.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: '로그인 없이 인스타그램 맞팔 안한 사람 찾는 3단계 방법',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: '인스타 앱에서 팔로워·팔로잉 정보 내보내기',
        text: '인스타그램 설정 맨 위 Meta 계정 센터 > 내 정보 및 권한 > 내 정보 내보내기 > 기기로 내보내기에서 팔로워 및 팔로잉만 선택하고 기간은 전체 기간으로 요청합니다.',
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'ZIP 파일 그대로 업로드',
        text: '다운로드한 ZIP 파일을 압축 해제 없이 Gifty 인스타 언팔 확인기에 올립니다. JSON과 HTML 형식을 모두 자동 지원합니다.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: '맞팔 안한 계정 확인 및 안전 정리',
        text: '나만 팔로우 중인 계정 목록에서 프로필을 바로 열어 직접 언팔로우하고, 연예인·브랜드는 유지 목록으로 제외합니다.',
      },
    ],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: '인스타 계정이 정지되거나 해킹될 위험은 없나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '전혀 없습니다. 인스타그램 아이디나 비밀번호를 입력하지 않으며, 올린 파일도 서버로 전송되지 않고 사용자의 브라우저 안에서만 100% 로컬 처리됩니다.',
        },
      },
      {
        '@type': 'Question',
        name: '아이폰이나 갤럭시 모바일에서도 사용할 수 있나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '네, 가능합니다. 인스타 앱에서 받은 ZIP 파일을 압축을 풀지 않고 사파리나 크롬에서 바로 선택하면 1초 만에 분석되며, 계정을 누르면 인스타 앱으로 바로 연결됩니다.',
        },
      },
      {
        '@type': 'Question',
        name: 'JSON 대신 HTML로 잘못 다운받았는데 다시 받아야 하나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '다시 받지 않으셔도 됩니다. Gifty 인스타 언팔 확인기는 JSON과 HTML 내보내기 형식을 모두 자동으로 인식해 분석합니다.',
        },
      },
    ],
  },
];

export const metadata: Metadata = {
  title: '인스타 맞팔 안한 사람 찾기 · 로그인 없는 안전한 언팔 확인 | Gifty',
  description:
    '비밀번호 입력 X, 계정 정지 위험 0%! 인스타그램 공식 ZIP 파일로 나만 팔로우 중인 계정(언팔 후보)을 모바일·PC에서 1초 만에 찾고 안전하게 정리하세요.',
  keywords: [
    '인스타 언팔 확인',
    '인스타 맞팔 안한 사람 찾기',
    '인스타 팔로잉 정리',
    '인스타 언팔 앱 정지',
    '로그인 없이 인스타 언팔',
    '인스타그램 내 정보 다운로드 언팔',
  ],
  openGraph: {
    title: '로그인 없는 100% 안전 인스타 맞팔 안한 사람 찾기 | Gifty',
    description:
      '비밀번호 입력 없이 인스타 ZIP 파일만 올리면 1초 만에 언팔 후보·요청 대기·팬을 자동 분류합니다.',
    url: 'https://gifty.run/insta-unfollow',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-home.png', width: 1200, height: 630, alt: 'Gifty 인스타 언팔 확인기' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '로그인 없는 100% 안전 인스타 맞팔 안한 사람 찾기 | Gifty',
    description:
      '비밀번호 입력 없이 인스타 ZIP 파일만 올리면 1초 만에 언팔 후보를 분류하고 모바일에서 바로 정리하세요.',
    images: ['/og/og-home.png'],
  },
};

export default function InstaUnfollowLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
