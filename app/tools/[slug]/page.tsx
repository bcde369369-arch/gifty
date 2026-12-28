import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import MicroToolLanding from '@/components/MicroToolLanding';
import { MICRO_TOOLS, getMicroToolBySlug } from '@/lib/microToolsData';

export function generateStaticParams() {
  return MICRO_TOOLS.map((tool) => ({ slug: tool.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const tool = getMicroToolBySlug(params.slug);
  if (!tool) {
    return { title: '도구를 찾을 수 없습니다 | Gifty' };
  }

  const url = `https://gifty.run/tools/${tool.slug}`;

  return {
    title: tool.seoTitle,
    description: tool.seoDescription,
    keywords: tool.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: tool.seoTitle,
      description: tool.seoDescription,
      url,
      siteName: 'Gifty',
      locale: 'ko_KR',
      type: 'website',
      images: [{ url: '/og/og-home.png', width: 1200, height: 630, alt: tool.seoTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: tool.seoTitle,
      description: tool.seoDescription,
      images: ['/og/og-home.png'],
    },
  };
}

export default function MicroToolPage({ params }: { params: { slug: string } }) {
  const tool = getMicroToolBySlug(params.slug);
  if (!tool) notFound();

  const url = `https://gifty.run/tools/${tool.slug}`;

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: `Gifty ${tool.shortName}`,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      url,
      inLanguage: 'ko-KR',
      description: tool.seoDescription,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `${tool.shortName} 사용 방법`,
      description: tool.seoDescription,
      step: tool.steps.map((s, i) => ({
        '@type': 'HowToStep',
        position: i + 1,
        name: s.title,
        text: s.desc,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: tool.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    },
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <MicroToolLanding tool={tool} />
    </>
  );
}
