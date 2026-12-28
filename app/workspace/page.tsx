'use client';

import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  LayoutDashboard,
  CalendarClock,
  Users,
  FlaskConical,
  Scissors,
  Sticker,
  Film,
  Cloud,
  Trash2,
  ArrowRight,
  Clock,
  CheckCircle2,
  UserCircle2,
  Wand2,
} from 'lucide-react';
import {
  getWorkspaceHistory,
  clearWorkspaceHistory,
  WorkspaceHistoryItem,
} from '@/lib/workspaceHistory';
import { getSavedSyncCode, formatSyncCode } from '@/lib/syncService';
import QuickAuthModal, { QuickAuthUser, AuthProviderStatus } from '@/components/QuickAuthModal';

interface SchedulePreview {
  id: string;
  title: string;
  deadline?: string;
  status?: string;
  dDay: number | null;
}

export default function WorkspacePage() {
  const [user, setUser] = useState<QuickAuthUser | null>(null);
  const [providers, setProviders] = useState<AuthProviderStatus>({ kakao: false, google: false });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [history, setHistory] = useState<WorkspaceHistoryItem[]>([]);
  const [schedules, setSchedules] = useState<SchedulePreview[]>([]);
  const [totalScheduleCount, setTotalScheduleCount] = useState(0);
  const [neighborCount, setNeighborCount] = useState(0);
  const [visitedToday, setVisitedToday] = useState(0);
  const [auditedBlogs, setAuditedBlogs] = useState<string[]>([]);
  const [syncCode, setSyncCode] = useState<string | null>(null);

  useEffect(() => {
    setHistory(getWorkspaceHistory());
    setSyncCode(getSavedSyncCode());

    try {
      const schedulesRaw = localStorage.getItem('gifty_schedules');
      if (schedulesRaw) {
        const parsed = JSON.parse(schedulesRaw);
        if (Array.isArray(parsed)) {
          setTotalScheduleCount(parsed.length);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const upcoming: SchedulePreview[] = parsed
            .filter((item) => (!item?.entryType || item.entryType === 'campaign') && item?.status !== 'completed')
            .map((item) => {
              const dl = item.reviewDeadline || item.deadline || item.visitDate;
              let dDay: number | null = null;
              if (dl) {
                const dt = new Date(dl);
                if (!isNaN(dt.getTime())) {
                  dDay = Math.ceil((dt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                }
              }
              return {
                id: String(item.id || Math.random()),
                title: item.title || item.placeName || item.name || '체험단 일정',
                deadline: dl,
                status: item.status,
                dDay,
              };
            })
            .sort((a, b) => (a.dDay ?? 999) - (b.dDay ?? 999))
            .slice(0, 5);
          setSchedules(upcoming);
        }
      }

      const neighborRaw = localStorage.getItem('gifty_neighbor_records_v1');
      if (neighborRaw) {
        const parsed = JSON.parse(neighborRaw);
        if (Array.isArray(parsed)) setNeighborCount(parsed.length);
        else if (parsed && typeof parsed === 'object') setNeighborCount(Object.keys(parsed).length);
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const visitedRaw = localStorage.getItem(`gifty_visited_${todayStr}`);
      if (visitedRaw) {
        const parsed = JSON.parse(visitedRaw);
        if (Array.isArray(parsed)) setVisitedToday(parsed.length);
      }

      const blogs: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('gifty_audit_')) {
          blogs.push(k.replace('gifty_audit_', ''));
        }
      }
      setAuditedBlogs(blogs.slice(0, 5));
    } catch {
      // ignore
    }

    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
        if (data?.providers) setProviders(data.providers);
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      setIsAuthModalOpen(false);
    } catch {
      // ignore
    }
  };

  const handleClearHistory = () => {
    if (!confirm('최근 작업 기록을 모두 비울까요?')) return;
    clearWorkspaceHistory();
    setHistory([]);
  };

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <nav className="w-full bg-white/85 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-2">
              <div className="bg-indigo-600 p-1.5 rounded-xl transform rotate-3">
                <Sparkles className="text-white" size={18} />
              </div>
              <span className="text-xl font-black tracking-tight text-slate-800">
                Gifty<span className="text-indigo-600">.</span>
              </span>
            </a>
            <span className="text-slate-300">/</span>
            <span className="text-xs sm:text-sm font-extrabold text-indigo-700 flex items-center gap-1">
              <LayoutDashboard size={15} /> 내 블로그 작업실
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors border ${
                user
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
              }`}
            >
              <UserCircle2 size={15} />
              <span>{user ? user.name : '1초 로그인 · 동기화'}</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Hero Status Banner */}
        <section className="bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-extrabold mb-3">
                <Cloud size={13} />
                <span>
                  {user
                    ? `${user.provider === 'kakao' ? '카카오' : '구글'} 클라우드 동기화 활성`
                    : syncCode
                      ? `6자리 동기화 코드 연동됨 (${formatSyncCode(syncCode)})`
                      : '로컬 브라우저 저장 중 · 로그인 시 PC·모바일 자동 연동'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black mb-2">
                {user ? `${user.name}님의 블로그 작업실` : '오늘의 블로그 작업실'}
              </h1>
              <p className="text-sm text-indigo-100 max-w-xl leading-relaxed">
                체험단 마감 D-Day, 이웃 소통 기록, 블로그 SEO 진단, 최근 제작한 움짤·누끼·스티커까지
                블로그 운영의 모든 흐름을 한 화면에서 이어서 관리하세요.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 font-extrabold text-xs shadow-md hover:bg-indigo-50 transition-colors"
              >
                {user ? '클라우드 계정 관리' : '☁️ 클라우드 동기화 시작'}
              </button>
              <a
                href="/tools"
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs border border-white/25 transition-colors inline-flex items-center gap-1"
              >
                <Wand2 size={14} /> 목적별 변환기 10종
              </a>
            </div>
          </div>
        </section>

        {/* Quick Launch 6-Tool Grid */}
        <section>
          <h2 className="text-base font-black text-slate-900 mb-3">⚡ 빠른 작업 실행</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { href: '/', icon: Film, label: '움짤 변환', sub: 'GIF·WebP', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
              { href: '/blog-lab', icon: FlaskConical, label: '블로그 연구소', sub: 'SEO·지수', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
              { href: '/experience-diary', icon: CalendarClock, label: '체험단 매니저', sub: '마감·가계부', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
              { href: '/neighbor', icon: Users, label: '이웃 소통', sub: '답방·정리', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { href: '/sticker', icon: Sticker, label: '스티커 제작', sub: '내돈내산 PNG', cls: 'bg-pink-50 text-pink-700 border-pink-200' },
              { href: '/remove-bg', icon: Scissors, label: 'AI 누끼따기', sub: '배경제거', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`p-3.5 rounded-2xl border hover:shadow-md transition-all flex flex-col items-start gap-1.5 ${item.cls}`}
                >
                  <Icon size={20} />
                  <div>
                    <p className="text-xs font-black">{item.label}</p>
                    <p className="text-[10px] opacity-75 font-semibold">{item.sub}</p>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* 2-Column Live Data Cards */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Upcoming Experience Campaigns */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarClock size={18} className="text-blue-600" />
                <h2 className="text-base font-black text-slate-900">체험단 마감 임박 일정</h2>
              </div>
              <a
                href="/experience-diary"
                className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                전체 관리 <ArrowRight size={13} />
              </a>
            </div>

            {schedules.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
                <p className="text-xs font-bold text-slate-600 mb-2">
                  아직 등록된 진행 중 체험단 일정이 없습니다.
                </p>
                <a
                  href="/experience-diary"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  첫 체험단 일정 등록하기
                </a>
              </div>
            ) : (
              <div className="space-y-2.5">
                {schedules.map((s) => (
                  <a
                    key={s.id}
                    href="/experience-diary"
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-100 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">{s.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.deadline ? `마감: ${s.deadline}` : '마감일 미지정'}
                      </p>
                    </div>
                    {s.dDay !== null && (
                      <span
                        className={`text-[11px] font-black px-2.5 py-1 rounded-full shrink-0 ${
                          s.dDay <= 1
                            ? 'bg-rose-100 text-rose-700'
                            : s.dDay <= 3
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {s.dDay === 0 ? 'D-Day' : s.dDay > 0 ? `D-${s.dDay}` : `D+${Math.abs(s.dDay)}`}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            )}
          </section>

          {/* Neighbor & Blog Lab Status */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Users size={18} className="text-emerald-600" />
                  <h2 className="text-base font-black text-slate-900">이웃 소통 현황</h2>
                </div>
                <a
                  href="/neighbor"
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  이웃 관리 <ArrowRight size={13} />
                </a>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <p className="text-[11px] font-bold text-emerald-700">분석된 이웃</p>
                  <p className="text-xl font-black text-slate-900 mt-0.5">{neighborCount}명</p>
                </div>
                <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-100">
                  <p className="text-[11px] font-bold text-teal-700">오늘 답방 완료</p>
                  <p className="text-xl font-black text-slate-900 mt-0.5">{visitedToday}명</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FlaskConical size={18} className="text-sky-600" />
                  <h2 className="text-base font-black text-slate-900">최근 진단한 블로그</h2>
                </div>
                <a
                  href="/blog-lab"
                  className="text-xs font-bold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1"
                >
                  새로 진단 <ArrowRight size={13} />
                </a>
              </div>
              {auditedBlogs.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  아직 블로그 지수 진단 기록이 없습니다. <a href="/blog-lab" className="text-sky-600 font-bold underline">블로그 연구소</a>에서 내 블로그 SEO를 30초 만에 점검해 보세요!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {auditedBlogs.map((blogId) => (
                    <a
                      key={blogId}
                      href="/blog-lab"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-extrabold text-sky-800 hover:bg-sky-100"
                    >
                      <CheckCircle2 size={13} /> @{blogId}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Recent Tool Activity History */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-indigo-600" />
              <h2 className="text-base font-black text-slate-900">최근 작업 히스토리</h2>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-rose-600 transition-colors"
              >
                <Trash2 size={13} /> 기록 비우기
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
              <p className="text-xs font-bold text-slate-600 mb-3">
                움짤 변환, AI 누끼따기, 스티커 제작을 완료하면 이곳에 작업 기록이 자동으로 쌓입니다.
              </p>
              <a
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold hover:bg-indigo-700"
              >
                첫 움짤 만들러 가기 <ArrowRight size={13} />
              </a>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        {item.tool}
                      </span>
                      <p className="text-xs font-extrabold text-slate-900 truncate">{item.label}</p>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.detail}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(item.createdAt).toLocaleString('ko-KR', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>

      <QuickAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        user={user}
        providers={providers}
        localScheduleCount={totalScheduleCount}
        onLogout={handleLogout}
      />
    </main>
  );
}
