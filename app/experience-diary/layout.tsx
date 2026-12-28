import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Gifty 체험단 매니저',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'Web',
  url: 'https://gifty.run/experience-diary',
  inLanguage: 'ko-KR',
  description: '당첨부터 예약·방문·리뷰 마감 D-Day 알림, 진행 단계 보드, 가이드라인 체크, 월간 수익 가계부까지 블로거 무료 체험단 매니저.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
};

export const metadata: Metadata = {
  title: '체험단 매니저 (일정·진행보드·마감·가계부) | Gifty',
  description: '당첨부터 예약·방문·리뷰 마감 D-Day 알림, 진행 단계 보드, 가이드라인 체크, 월간 수익 가계부까지 블로거 무료 체험단 매니저.',
  openGraph: {
    title: '체험단 일정·진행보드·마감·수익 하나로 완벽 관리! | Gifty 체험단 매니저',
    description: '당첨부터 예약·방문·리뷰 마감 D-Day 알림, 가이드라인 체크, 월간 절약 식비·혜택 자동 합산까지.',
    url: 'https://gifty.run/experience-diary',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-diary.png', width: 1200, height: 630, alt: 'Gifty 체험단 매니저' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '체험단 일정·진행보드·마감·수익 하나로 완벽 관리! | Gifty 체험단 매니저',
    description: '당첨부터 예약·방문·리뷰 마감 D-Day 알림, 가이드라인 체크, 월간 절약 식비·혜택 자동 합산까지.',
    images: ['/og/og-diary.png'],
  },
};

export default function ExperienceDiaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={SCHEMA} />
      {children}
    </>
  );
}
