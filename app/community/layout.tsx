import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '블로그 커뮤니티 | Gifty',
  description: '체험단·애드포스트·방문자 늘리는 법까지 실전 블로거들이 자유롭게 묻고 나누는 소통 광장.',
  openGraph: {
    title: '체험단·애드포스트·꿀팁 블로거 실전 노하우 공유! | Gifty',
    description: '방문자 늘리는 법부터 체험단 선정 후기까지 자유롭게 묻고 나누는 공간.',
    url: 'https://gifty.run/community',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-community.png', width: 1200, height: 630, alt: 'Gifty 블로그 커뮤니티' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '체험단·애드포스트·꿀팁 블로거 실전 노하우 공유! | Gifty',
    description: '방문자 늘리는 법부터 체험단 선정 후기까지 자유롭게 묻고 나누는 공간.',
    images: ['/og/og-community.png'],
  },
};

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
