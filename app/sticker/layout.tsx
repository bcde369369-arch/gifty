import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Gifty 블로그 스티커 제작기',
  applicationCategory: 'DesignApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/sticker',
  inLanguage: 'ko-KR',
  description: '글의 신뢰도와 브랜딩을 높여주는 내돈내산 도장·인장·배지 투명 PNG 스티커 무료 제작기.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: '블로그 스티커 제작 (내돈내산 도장·투명 PNG) | Gifty',
  description: '글의 신뢰도와 브랜딩을 높여주는 내돈내산 도장·인장·배지 투명 PNG 스티커 무료 제작기.',
  openGraph: {
    title: '내돈내산 도장·인장·배지 3초 만에 투명 PNG 제작! | Gifty',
    description: '글의 신뢰도와 브랜딩을 확 높여주는 고퀄리티 블로그 전용 스티커를 무료로.',
    url: 'https://gifty.run/sticker',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-sticker.png', width: 1200, height: 630, alt: 'Gifty 블로그 스티커 제작' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '내돈내산 도장·인장·배지 3초 만에 투명 PNG 제작! | Gifty',
    description: '글의 신뢰도와 브랜딩을 확 높여주는 고퀄리티 블로그 전용 스티커를 무료로.',
    images: ['/og/og-sticker.png'],
  },
};

export default function StickerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
