import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '체험단 다이어리 (일정·마감·가계부) | Gifty',
  description: '방문일·리뷰 마감 D-Day 알림부터 월간 절약 식비·혜택 금액 자동 합산까지 무료 체험단 다이어리.',
  openGraph: {
    title: '체험단 일정·마감·수익 캘린더 하나로 완벽 관리! | Gifty',
    description: '방문일·리뷰 마감 D-Day 알림부터 월간 절약 식비·혜택 금액 자동 합산까지.',
    url: 'https://gifty.run/experience-diary',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-diary.png', width: 1200, height: 630, alt: 'Gifty 체험단 다이어리' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '체험단 일정·마감·수익 캘린더 하나로 완벽 관리! | Gifty',
    description: '방문일·리뷰 마감 D-Day 알림부터 월간 절약 식비·혜택 금액 자동 합산까지.',
    images: ['/og/og-diary.png'],
  },
};

export default function ExperienceDiaryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
