import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Gifty 내 블로그 작업실',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/workspace',
  inLanguage: 'ko-KR',
  description:
    '움짤 변환 히스토리, 체험단 마감 일정, 이웃 소통 현황, 블로그 SEO 진단 기록과 클라우드 동기화를 한 화면에서 관리하는 블로거 올인원 대시보드.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: '내 블로그 작업실 (올인원 대시보드 · 클라우드 동기화) | Gifty',
  description:
    '움짤 변환 기록, 체험단 D-Day 마감 일정, 이웃 소통 현황, 블로그 지수 진단과 카카오·구글 클라우드 동기화를 한눈에 관리하세요.',
  alternates: { canonical: 'https://gifty.run/workspace' },
  openGraph: {
    title: '내 블로그 작업실 | Gifty 블로거 올인원 대시보드',
    description:
      '체험단 마감·이웃 소통·블로그 SEO·최근 움짤 작업 내역을 한 곳에서 확인하고 이어서 작업하세요.',
    url: 'https://gifty.run/workspace',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-home.png', width: 1200, height: 630, alt: 'Gifty 내 블로그 작업실' }],
  },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
