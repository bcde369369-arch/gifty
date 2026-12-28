import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import { MICRO_TOOLS } from '@/lib/microToolsData';
import { Sparkles, ArrowRight, LayoutDashboard, Wand2 } from 'lucide-react';

export const metadata: Metadata = {
  title: '목적별 무료 움짤·GIF 변환기 모음 (10종) | Gifty',
  description:
    'MP4·MOV·라이브포토 GIF 변환, 네이버 블로그 20MB 최적화, 디시·펨코 10MB 압축, 카카오톡 5MB 자동재생, 부메랑·자막·WebP까지 10가지 전용 프리셋 무료 도구.',
  alternates: { canonical: 'https://gifty.run/tools' },
  openGraph: {
    title: '목적별 무료 움짤·GIF 변환기 모음 (10종) | Gifty',
    description:
      '플랫폼과 포맷에 딱 맞춘 10가지 무료 GIF·WebP 전용 변환기를 설치 없이 바로 사용해 보세요.',
    url: 'https://gifty.run/tools',
    siteName: 'Gifty',
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: '/og/og-home.png', width: 1200, height: 630, alt: 'Gifty 목적별 전용 변환기' }],
  },
};

const COLLECTION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Gifty 목적별 무료 움짤·GIF 변환기 모음',
  url: 'https://gifty.run/tools',
  inLanguage: 'ko-KR',
  hasPart: MICRO_TOOLS.map((t) => ({
    '@type': 'SoftwareApplication',
    name: `Gifty ${t.shortName}`,
    url: `https://gifty.run/tools/${t.slug}`,
    applicationCategory: 'MultimediaApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  })),
};

export default function ToolsHubPage() {
  const categories = ['포맷 변환', '플랫폼 최적화', '편집·효과'] as const;

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <JsonLd data={COLLECTION_SCHEMA} />

      <nav className="w-full bg-white/85 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-xl transform rotate-3">
              <Sparkles className="text-white" size={18} />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-800">
              Gifty<span className="text-indigo-600">.</span>
            </span>
          </a>
          <div className="flex items-center gap-2 text-xs font-bold">
            <a
              href="/"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              메인 홈
            </a>
            <a
              href="/workspace"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
            >
              <LayoutDashboard size={13} />
              내 작업실
            </a>
          </div>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-extrabold mb-3">
            <Wand2 size={13} /> 100% 무료 · 설치 없음 · 서버 전송 ZERO
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-3">
            목적별 전용 움짤·GIF 변환기 10종
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            네이버 블로그 20MB, 디시·펨코 10MB, 카카오톡 5MB, 아이폰 MOV HDR 복원까지
            상황에 딱 맞는 프리셋이 미리 세팅된 전용 도구를 선택해 바로 변환하세요.
          </p>
        </div>

        <div className="space-y-10">
          {categories.map((cat) => {
            const items = MICRO_TOOLS.filter((t) => t.category === cat);
            return (
              <div key={cat}>
                <h2 className="text-lg font-black text-slate-900 mb-4 flex items-center gap-2">
                  <span className="w-2 h-6 rounded-full bg-indigo-600 inline-block" />
                  <span>{cat}</span>
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((tool) => (
                    <a
                      key={tool.slug}
                      href={`/tools/${tool.slug}`}
                      className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-400 hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-2xl">{tool.emoji}</span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {tool.preset.badgeLabel}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors mb-1.5">
                          {tool.shortName}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {tool.seoDescription}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-600">
                        <span>바로 변환하기</span>
                        <ArrowRight
                          size={14}
                          className="group-hover:translate-x-1 transition-transform"
                        />
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
