'use client';

import React from 'react';
import { ArrowRight, Sparkles, LayoutDashboard } from 'lucide-react';
import { WorkspaceToolType } from '@/lib/workspaceHistory';

interface NextStepCard {
  id: WorkspaceToolType;
  href: string;
  emoji: string;
  title: string;
  desc: string;
  badge: string;
  colorClass: string;
}

const ALL_TOOL_CARDS: NextStepCard[] = [
  {
    id: 'blog-lab',
    href: '/blog-lab',
    emoji: '🔬',
    title: '블로그 연구소 SEO 진단',
    desc: '포스팅 올리기 전 내 블로그 지수·검색 노출 상태 30초 점검',
    badge: '인기',
    colorClass: 'bg-sky-50 border-sky-200 hover:border-sky-400 text-sky-900',
  },
  {
    id: 'sticker',
    href: '/sticker',
    emoji: '🎨',
    title: '내돈내산·블로그 스티커',
    desc: '포스팅 신뢰도를 확 높이는 투명 PNG 도장·배지 3초 제작',
    badge: '추천',
    colorClass: 'bg-pink-50 border-pink-200 hover:border-pink-400 text-pink-900',
  },
  {
    id: 'remove-bg',
    href: '/remove-bg',
    emoji: '✂️',
    title: 'AI 무료 누끼따기',
    desc: '대표 썸네일·제품 사진 배경을 1초 만에 투명 제거',
    badge: '무료 AI',
    colorClass: 'bg-purple-50 border-purple-200 hover:border-purple-400 text-purple-900',
  },
  {
    id: 'diary',
    href: '/experience-diary',
    emoji: '📋',
    title: '체험단 마감 일정 체크',
    desc: '방금 만든 결과물로 리뷰 완료 처리하고 월간 혜택 기록',
    badge: 'D-Day',
    colorClass: 'bg-blue-50 border-blue-200 hover:border-blue-400 text-blue-900',
  },
  {
    id: 'neighbor',
    href: '/neighbor',
    emoji: '📊',
    title: '이웃 소통 지표 확인',
    desc: '새 글 발행 후 진짜 소통 이웃 답방·무소통 이웃 관리',
    badge: '확장연동',
    colorClass: 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-900',
  },
  {
    id: 'gif',
    href: '/',
    emoji: '🎬',
    title: '초고화질 움짤(GIF) 변환',
    desc: '동영상을 20MB 블로그 최적화 GIF·WebP로 즉시 변환',
    badge: '로컬변환',
    colorClass: 'bg-indigo-50 border-indigo-200 hover:border-indigo-400 text-indigo-900',
  },
];

interface NextStepWorkflowProps {
  currentTool: WorkspaceToolType;
  headline?: string;
  className?: string;
}

export default function NextStepWorkflow({
  currentTool,
  headline = '작업 완료! 블로그 포스팅 다음 단계로 바로 이어가세요',
  className = '',
}: NextStepWorkflowProps) {
  const recommendations = ALL_TOOL_CARDS.filter((c) => c.id !== currentTool).slice(0, 4);

  return (
    <div className={`w-full rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-white via-indigo-50/40 to-purple-50/40 p-4 sm:p-5 shadow-sm ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles size={15} />
          </span>
          <div>
            <p className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-wide">
              Next Workflow · 블로거 원스톱 연결
            </p>
            <h4 className="text-sm font-black text-slate-900">{headline}</h4>
          </div>
        </div>
        <a
          href="/workspace"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl transition-colors shrink-0 self-start sm:self-auto"
        >
          <LayoutDashboard size={13} />
          내 블로그 작업실 보기
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {recommendations.map((card) => (
          <a
            key={card.id}
            href={card.href}
            className={`group flex items-start justify-between gap-2.5 p-3 rounded-xl border transition-all ${card.colorClass}`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="text-xl leading-none mt-0.5 shrink-0">{card.emoji}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-black truncate">{card.title}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/80 border border-black/5">
                    {card.badge}
                  </span>
                </div>
                <p className="text-[11px] opacity-80 mt-0.5 leading-snug line-clamp-2">
                  {card.desc}
                </p>
              </div>
            </div>
            <ArrowRight
              size={15}
              className="shrink-0 mt-1 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
            />
          </a>
        ))}
      </div>
    </div>
  );
}
