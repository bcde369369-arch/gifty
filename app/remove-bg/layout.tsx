import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Gifty AI 무료 누끼따기',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/remove-bg',
  inLanguage: 'ko-KR',
  description: '화질 저하·유료 결제 없이 상품·음식·인물 사진 배경을 브라우저에서 1초 만에 투명 제거하는 무료 AI 누끼따기.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: 'AI 무료 누끼따기 (이미지 스튜디오) | Gifty',
  description: '화질 저하·유료 결제 없이 상품·음식·인물 사진 배경을 1초 만에 투명 제거하는 무료 AI 누끼따기.',
  openGraph: {
    title: '사진 배경 1초 컷! AI 초정밀 무료 누끼따기 | Gifty',
    description: '화질 저하·유료 결제 없이 상품·음식·인물 사진 배경을 깔끔하게 투명 제거.',
    url: 'https://gifty.run/remove-bg',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-removebg.png', width: 1200, height: 630, alt: 'Gifty AI 무료 누끼따기' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '사진 배경 1초 컷! AI 초정밀 무료 누끼따기 | Gifty',
    description: '화질 저하·유료 결제 없이 상품·음식·인물 사진 배경을 깔끔하게 투명 제거.',
    images: ['/og/og-removebg.png'],
  },
};

export default function RemoveBgLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
