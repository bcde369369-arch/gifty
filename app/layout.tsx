import './globals.css';
import Analytics from '@/components/Analytics';
import JsonLd from '@/components/JsonLd';

const SITE_SCHEMA = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Gifty',
    alternateName: ['기프티', 'Gifty 움짤 변환기', 'Gifty 블로그 도구'],
    url: 'https://gifty.run',
    inLanguage: 'ko-KR',
    description:
      '가입 없이 브라우저에서 바로 동영상을 고화질 GIF·WebP로 변환하고, AI 누끼따기·블로그 SEO 진단·이웃 소통·체험단 일정을 무료로 관리하는 블로거 올인원 웹 도구.',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Gifty',
    url: 'https://gifty.run',
    logo: 'https://gifty.run/og/og-home.png',
  },
];

export const metadata = {
  metadataBase: new URL('https://gifty.run'),
  title: 'Gifty - 마법처럼 움짤로!',
  description: '가입 없이 브라우저에서 바로 동영상을 고화질 GIF로 변환해 보세요. 100% 무료입니다!',
  manifest: '/manifest.json',
  openGraph: {
    title: 'Gifty - 마법처럼 움짤로!',
    description: '설치 없이 브라우저에서 바로 고화질 GIF를 만들어 보세요.',
    url: 'https://gifty.run',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [
      {
        url: '/og/og-home.png',
        width: 1200,
        height: 630,
        alt: 'Gifty - 동영상을 마법처럼 초고화질 GIF 움짤로!',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gifty - 마법처럼 움짤로!',
    description: '설치 없이 브라우저에서 바로 고화질 GIF를 만들어 보세요.',
    images: ['/og/og-home.png'],
  },
  other: {
    'google-adsense-account': 'ca-pub-7186754693915211'
  }
}

import PWAInstallPrompt from '@/components/PWAInstallPrompt';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Do+Hyeon&family=Gaegu:wght@700&family=Jua&family=Nanum+Pen+Script&family=Noto+Serif+KR:wght@600;900&display=swap"
          rel="stylesheet"
        />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7186754693915211"
          crossOrigin="anonymous"
        ></script>
      </head>
      <body>
        <JsonLd data={SITE_SCHEMA} />
        {children}
        <PWAInstallPrompt />
        <Analytics />
      </body>
    </html>
  )
}
