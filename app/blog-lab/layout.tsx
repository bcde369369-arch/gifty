import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Gifty 블로그 연구소 (네이버·구글 SEO 진단)',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/blog-lab',
  inLanguage: 'ko-KR',
  description: '네이버 블로그 지수·검색 노출 순위·카테고리 일관성·구글 색인까지 30초 만에 무료로 진단하는 블로그 연구소.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: '블로그 연구소 (네이버·구글 SEO 진단) | Gifty',
  description: '카테고리 일관성·검색 노출 순위·구글 색인까지 30초 만에 무료로 진단하는 블로그 연구소.',
  openGraph: {
    title: '내 블로그 지수 & SEO 30초 정밀 건강검진! | Gifty',
    description: '카테고리 일관성·검색 노출 순위·구글 색인까지 한 번에 진단하는 무료 연구소.',
    url: 'https://gifty.run/blog-lab',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-bloglab.png', width: 1200, height: 630, alt: 'Gifty 블로그 연구소 SEO 진단' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '내 블로그 지수 & SEO 30초 정밀 건강검진! | Gifty',
    description: '카테고리 일관성·검색 노출 순위·구글 색인까지 한 번에 진단하는 무료 연구소.',
    images: ['/og/og-bloglab.png'],
  },
};

export default function BlogLabLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
