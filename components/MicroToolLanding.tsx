'use client';

import React, { useState } from 'react';
import Dropzone from '@/components/Dropzone';
import VideoEditor from '@/components/VideoEditor';
import ScreenCaptureModal from '@/components/ScreenCaptureModal';
import ShareButton from '@/components/ShareButton';
import { MicroToolSpec, MICRO_TOOLS } from '@/lib/microToolsData';
import {
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  Wand2,
  Layers,
  HelpCircle,
  ArrowRight,
  LayoutDashboard,
} from 'lucide-react';

interface MicroToolLandingProps {
  tool: MicroToolSpec;
}

export default function MicroToolLanding({ tool }: MicroToolLandingProps) {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);

  const relatedTools = tool.relatedSlugs
    .map((slug) => MICRO_TOOLS.find((t) => t.slug === slug))
    .filter((t): t is MicroToolSpec => Boolean(t));

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Top Navigation */}
      <nav className="w-full bg-white/85 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className="flex items-center gap-2 shrink-0">
              <div className="bg-indigo-600 p-1.5 rounded-xl transform rotate-3">
                <Sparkles className="text-white" size={18} />
              </div>
              <span className="text-xl font-black tracking-tight text-slate-800">
                Gifty<span className="text-indigo-600">.</span>
              </span>
            </a>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <a
              href="/tools"
              className="text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors hidden sm:inline truncate"
            >
              목적별 전용 변환기
            </a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold">
            <a
              href="/tools"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              전체 툴 10종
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

      {/* Above-the-Fold Hero + Tool Area */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12">
        <div className="text-center max-w-3xl mx-auto mb-7">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-extrabold mb-4">
            <Wand2 size={13} />
            <span>{tool.badge}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 leading-tight mb-3">
            {tool.heroTitle}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-fuchsia-600">
              {tool.heroHighlight}
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
            {tool.heroSubtitle}
          </p>
        </div>

        {/* Main Functional Dropzone / Editor */}
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-tr from-indigo-200 to-fuchsia-200 blur-3xl opacity-35 rounded-full -z-10"></div>
          <div className="bg-white/90 backdrop-blur-xl border border-slate-200/80 p-4 sm:p-6 rounded-3xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.09)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-full">
                <span>{tool.emoji}</span>
                <span>자동 적용 프리셋: {tool.preset.badgeLabel}</span>
              </div>
              <ShareButton />
            </div>

            {!videoFile ? (
              <Dropzone
                onFileSelect={setVideoFile}
                onOpenRecord={() => setIsRecordModalOpen(true)}
              />
            ) : (
              <VideoEditor
                videoFile={videoFile}
                onReset={() => setVideoFile(null)}
                initialPreset={tool.preset}
              />
            )}
          </div>
        </div>

        <ScreenCaptureModal
          isOpen={isRecordModalOpen}
          onClose={() => setIsRecordModalOpen(false)}
          initialTab="movavi"
          onRecordingComplete={(file) => setVideoFile(file)}
        />

        {/* Recommended Spec Strip */}
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Layers size={18} className="text-indigo-600" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {tool.shortName} 권장 스펙 한눈에 보기
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-500">권장 가로 해상도</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">{tool.recommendedSpec.width}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-500">권장 프레임 (FPS)</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">{tool.recommendedSpec.fps}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-500">권장 용량 상한</p>
              <p className="text-sm font-black text-indigo-700 mt-0.5">{tool.recommendedSpec.maxSize}</p>
            </div>
          </div>
          <p className="text-xs text-slate-600 bg-indigo-50/60 border border-indigo-100 rounded-xl p-3 leading-relaxed">
            💡 <strong>실전 꿀팁:</strong> {tool.recommendedSpec.tip}
          </p>
        </div>

        {/* Highlights */}
        <div className="mt-8 grid md:grid-cols-3 gap-4">
          {tool.highlights.map((item, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-sm mb-3">
                0{idx + 1}
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 mb-1.5">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* HowTo Steps */}
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-4">
            {tool.shortName} 3단계 사용 방법
          </h2>
          <div className="grid md:grid-cols-3 gap-4">
            {tool.steps.map((step, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="inline-block text-[11px] font-black text-indigo-600 bg-indigo-100/80 px-2.5 py-0.5 rounded-full mb-2">
                  STEP {idx + 1}
                </span>
                <h3 className="text-sm font-bold text-slate-900 mb-1">{step.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <HelpCircle size={18} className="text-amber-600" />
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">자주 묻는 질문 (FAQ)</h2>
          </div>
          <div className="space-y-3">
            {tool.faqs.map((faq, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-1.5">
                  <CheckCircle2 size={16} className="text-indigo-600 shrink-0" />
                  <span>{faq.q}</span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed pl-6">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Related Micro-Tools Internal Links */}
        <div className="mt-8 bg-slate-100/80 rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              함께 많이 쓰는 전용 변환기
            </h2>
            <a
              href="/tools"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              10개 전체 보기 <ArrowRight size={13} />
            </a>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {relatedTools.map((rel) => (
              <a
                key={rel.slug}
                href={`/tools/${rel.slug}`}
                className="p-4 bg-white rounded-xl border border-slate-200 hover:border-indigo-400 hover:shadow-sm transition-all group"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-lg">{rel.emoji}</span>
                  <span className="text-xs font-black text-slate-900 group-hover:text-indigo-600">
                    {rel.shortName}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2">{rel.seoDescription}</p>
              </a>
            ))}
          </div>
        </div>

        {/* Back to Home */}
        <div className="mt-8 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft size={14} /> Gifty 메인 홈으로 돌아가기
          </a>
        </div>
      </section>
    </main>
  );
}
