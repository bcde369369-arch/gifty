import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Gifty 네이버 블로그 이웃 소통 지표',
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/neighbor',
  inLanguage: 'ko-KR',
  description: '최근 댓글·공감 소통 점수를 자동 분석해 진짜 소통 이웃만 남기는 네이버 블로그 이웃 관리 무료 도구.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: '이웃 소통 지표 (무소통 이웃 정리) | Gifty',
  description: '최근 댓글·공감 소통 점수를 자동 분석해 진짜 소통 이웃만 남기는 네이버 블로그 이웃 관리 무료 도구.',
  openGraph: {
    title: '유령·무소통 이웃 데이터로 1초 만에 정리! | Gifty',
    description: '최근 댓글·공감 소통 점수를 자동 분석해 진짜 소통 이웃만 남기세요.',
    url: 'https://gifty.run/neighbor',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-neighbor.png', width: 1200, height: 630, alt: 'Gifty 이웃 소통 지표' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '유령·무소통 이웃 데이터로 1초 만에 정리! | Gifty',
    description: '최근 댓글·공감 소통 점수를 자동 분석해 진짜 소통 이웃만 남기세요.',
    images: ['/og/og-neighbor.png'],
  },
};

export default function NeighborLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
