'use client';

import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CalendarClock,
  Users,
  FlaskConical,
  Film,
  ArrowRight,
  Cloud,
  Sparkles,
} from 'lucide-react';
import { getWorkspaceHistory, WorkspaceHistoryItem } from '@/lib/workspaceHistory';
import { getSavedSyncCode, formatSyncCode } from '@/lib/syncService';

interface WorkspaceSummary {
  activeSchedules: number;
  urgentSchedules: number;
  neighborCount: number;
  visitedToday: number;
  recentAuditedBlog: string | null;
  recentHistory: WorkspaceHistoryItem[];
  syncCode: string | null;
  userName: string | null;
}

export default function BloggerWorkspaceStrip() {
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);

  useEffect(() => {
    try {
      let activeSchedules = 0;
      let urgentSchedules = 0;
      const schedulesRaw = localStorage.getItem('gifty_schedules');
      if (schedulesRaw) {
        const parsed = JSON.parse(schedulesRaw);
        if (Array.isArray(parsed)) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          for (const item of parsed) {
            if (item?.entryType && item.entryType !== 'campaign') continue;
            if (item?.status === 'completed') continue;
            activeSchedules++;
            const deadlineStr = item?.reviewDeadline || item?.deadline || item?.visitDate;
            if (deadlineStr) {
              const d = new Date(deadlineStr);
              const diffDays = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              if (diffDays <= 3 && diffDays >= -7) urgentSchedules++;
            }
          }
        }
      }

      let neighborCount = 0;
      const neighborRaw = localStorage.getItem('gifty_neighbor_records_v1');
      if (neighborRaw) {
        const parsed = JSON.parse(neighborRaw);
        if (Array.isArray(parsed)) neighborCount = parsed.length;
        else if (parsed && typeof parsed === 'object') neighborCount = Object.keys(parsed).length;
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      let visitedToday = 0;
      const visitedRaw = localStorage.getItem(`gifty_visited_${todayStr}`);
      if (visitedRaw) {
        const parsed = JSON.parse(visitedRaw);
        if (Array.isArray(parsed)) visitedToday = parsed.length;
      }

      let recentAuditedBlog: string | null = null;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('gifty_audit_')) {
          recentAuditedBlog = k.replace('gifty_audit_', '');
          break;
        }
      }

      const recentHistory = getWorkspaceHistory().slice(0, 3);
      const syncCode = getSavedSyncCode();

      setSummary({
        activeSchedules,
        urgentSchedules,
        neighborCount,
        visitedToday,
        recentAuditedBlog,
        recentHistory,
        syncCode,
        userName: null,
      });

      fetch('/api/auth/status')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.user?.name) {
            setSummary((prev) => (prev ? { ...prev, userName: data.user.name } : prev));
          }
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  return (
    <section className="max-w-6xl mx-auto px-6 -mt-6 mb-10 relative z-20">
      <div className="bg-white rounded-3xl border border-indigo-200/80 shadow-[0_12px_36px_-12px_rgba(79,70,229,0.12)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <LayoutDashboard size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-slate-900">
                  {summary?.userName ? `${summary.userName}님의 블로그 작업실` : '내 블로그 올인원 작업실'}
                </h2>
                {summary?.userName ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Cloud size={11} /> 클라우드 연동중
                  </span>
                ) : summary?.syncCode ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Cloud size={11} /> 코드 {formatSyncCode(summary.syncCode)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    <Sparkles size={11} /> 6개 블로거 도구 통합 허브
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                움짤 제작부터 체험단 마감·이웃 소통·SEO 진단까지 내 블로그 기록을 한곳에서 이어가세요.
              </p>
            </div>
          </div>

          <a
            href="/workspace"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm transition-colors shrink-0"
          >
            내 작업실 전체 열기 <ArrowRight size={14} />
          </a>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <a
            href="/experience-diary"
            className="group p-3.5 rounded-2xl bg-blue-50/70 hover:bg-blue-50 border border-blue-100 hover:border-blue-300 transition-all"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-blue-700 flex items-center gap-1">
                <CalendarClock size={14} /> 체험단 매니저
              </span>
              {summary && summary.urgentSchedules > 0 && (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                  마감임박 {summary.urgentSchedules}
                </span>
              )}
            </div>
            <p className="text-lg font-black text-slate-900">
              {summary ? `${summary.activeSchedules}건 진행중` : '일정 관리'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 group-hover:text-blue-700 transition-colors">
              D-Day 마감·가계부 바로가기 &rarr;
            </p>
          </a>

          <a
            href="/neighbor"
            className="group p-3.5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-100 hover:border-emerald-300 transition-all"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-emerald-700 flex items-center gap-1">
                <Users size={14} /> 이웃 소통 지표
              </span>
              {summary && summary.visitedToday > 0 && (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                  오늘 {summary.visitedToday}명
                </span>
              )}
            </div>
            <p className="text-lg font-black text-slate-900">
              {summary && summary.neighborCount > 0
                ? `${summary.neighborCount}명 분석됨`
                : '소통 이웃 관리'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 group-hover:text-emerald-700 transition-colors">
              답방·무소통 이웃 정리 &rarr;
            </p>
          </a>

          <a
            href="/blog-lab"
            className="group p-3.5 rounded-2xl bg-sky-50/70 hover:bg-sky-50 border border-sky-100 hover:border-sky-300 transition-all"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-sky-700 flex items-center gap-1">
                <FlaskConical size={14} /> 블로그 연구소
              </span>
            </div>
            <p className="text-lg font-black text-slate-900 truncate">
              {summary?.recentAuditedBlog ? `@${summary.recentAuditedBlog}` : 'SEO·지수 진단'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 group-hover:text-sky-700 transition-colors">
              네이버·구글 노출 점검 &rarr;
            </p>
          </a>

          <a
            href="/tools"
            className="group p-3.5 rounded-2xl bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-100 hover:border-indigo-300 transition-all"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-indigo-700 flex items-center gap-1">
                <Film size={14} /> 목적별 전용 툴
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
                NEW 10종
              </span>
            </div>
            <p className="text-lg font-black text-slate-900">
              {summary && summary.recentHistory.length > 0
                ? `최근 작업 ${summary.recentHistory.length}건`
                : '10종 원클릭 프리셋'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 group-hover:text-indigo-700 transition-colors">
              MP4·MOV·20MB 압축기 &rarr;
            </p>
          </a>
        </div>
      </div>
    </section>
  );
}
