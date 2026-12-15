'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Rocket,
  Pin,
  Search,
  Zap,
  CheckCircle2,
  Circle,
  Clock,
  PauseCircle,
  Download,
  Upload,
  Plus,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Trash2,
  X,
  Filter,
  RotateCcw,
} from 'lucide-react';
import {
  GROWTH_ROADMAP_IDEAS,
  PHASE_META,
  GrowthIdea,
  RoadmapPhase,
  RoadmapCategory,
  RoadmapImpact,
  RoadmapEffort,
} from '@/lib/growthRoadmapData';

export type IdeaStatus = 'todo' | 'in_progress' | 'done' | 'hold';

interface IdeaUserState {
  status: IdeaStatus;
  pinned?: boolean;
  note?: string;
  completedAt?: string;
}

interface StoredRoadmapState {
  version: number;
  items: Record<number, IdeaUserState>;
  customIdeas: GrowthIdea[];
}

const STORAGE_KEY = 'gifty_growth_roadmap_v1';

const CATEGORIES: RoadmapCategory[] = [
  '바이럴/공유',
  '커뮤니티/마케팅',
  'SEO/마이크로툴',
  '크롬확장/리텐션',
  '기능/UX',
  '수익화/확장',
];

const STATUS_META: Record<
  IdeaStatus,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  todo: {
    label: '대기',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: <Circle size={15} className="text-slate-400" />,
  },
  in_progress: {
    label: '진행중',
    badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',
    icon: <Clock size={15} className="text-blue-600" />,
  },
  done: {
    label: '완료',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 size={15} className="text-emerald-600" />,
  },
  hold: {
    label: '보류',
    badgeClass: 'bg-amber-100 text-amber-700 border-amber-200',
    icon: <PauseCircle size={15} className="text-amber-600" />,
  },
};

function buildDefaultState(): StoredRoadmapState {
  const items: Record<number, IdeaUserState> = {};
  for (const idea of GROWTH_ROADMAP_IDEAS) {
    if (idea.defaultPinned) {
      items[idea.id] = { status: 'todo', pinned: true };
    }
  }
  return { version: 1, items, customIdeas: [] };
}

export default function AdminGrowthRoadmap() {
  const [state, setState] = useState<StoredRoadmapState>(buildDefaultState);
  const [hydrated, setHydrated] = useState(false);

  // Filters
  const [selectedPhase, setSelectedPhase] = useState<RoadmapPhase | 'all'>(1);
  const [selectedCategory, setSelectedCategory] = useState<RoadmapCategory | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<IdeaStatus | 'all'>('all');
  const [quickWinOnly, setQuickWinOnly] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  // Custom idea form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTip, setNewTip] = useState('');
  const [newPhase, setNewPhase] = useState<RoadmapPhase>(1);
  const [newCategory, setNewCategory] = useState<RoadmapCategory>('바이럴/공유');
  const [newImpact, setNewImpact] = useState<RoadmapImpact>('높음');
  const [newEffort, setNewEffort] = useState<RoadmapEffort>('반나절');
  const [newQuickWin, setNewQuickWin] = useState(false);

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredRoadmapState;
        if (parsed && typeof parsed === 'object' && parsed.items) {
          setState({
            version: 1,
            items: parsed.items,
            customIdeas: Array.isArray(parsed.customIdeas) ? parsed.customIdeas : [],
          });
        }
      }
    } catch (e) {
      console.error('Failed to load growth roadmap state:', e);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to save growth roadmap state:', e);
    }
  }, [state, hydrated]);

  const allIdeas = useMemo<GrowthIdea[]>(() => {
    return [...GROWTH_ROADMAP_IDEAS, ...state.customIdeas];
  }, [state.customIdeas]);

  const getItemState = (id: number): IdeaUserState => {
    return state.items[id] || { status: 'todo', pinned: false, note: '' };
  };

  const updateItemState = (id: number, patch: Partial<IdeaUserState>) => {
    setState((prev) => {
      const current = prev.items[id] || { status: 'todo' };
      const next: IdeaUserState = { ...current, ...patch };
      if (patch.status === 'done' && !current.completedAt) {
        next.completedAt = new Date().toISOString().slice(0, 10);
      } else if (patch.status && patch.status !== 'done') {
        next.completedAt = undefined;
      }
      return {
        ...prev,
        items: {
          ...prev.items,
          [id]: next,
        },
      };
    });
  };

  const cycleStatus = (id: number) => {
    const current = getItemState(id).status;
    const order: IdeaStatus[] = ['todo', 'in_progress', 'done', 'hold'];
    const nextStatus = order[(order.indexOf(current) + 1) % order.length];
    updateItemState(id, { status: nextStatus });
  };

  const togglePin = (id: number) => {
    const current = getItemState(id);
    updateItemState(id, { pinned: !current.pinned });
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddCustomIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const maxId = allIdeas.reduce((acc, cur) => Math.max(acc, cur.id), 100);
    const created: GrowthIdea = {
      id: maxId + 1,
      phase: newPhase,
      category: newCategory,
      title: newTitle.trim(),
      description: newDesc.trim() || '직접 추가한 성장 아이디어입니다.',
      actionTip: newTip.trim() || '실행 후 천리안 통계에서 유입 변화를 체크하세요.',
      impact: newImpact,
      effort: newEffort,
      quickWin: newQuickWin,
    };
    setState((prev) => ({
      ...prev,
      customIdeas: [...prev.customIdeas, created],
      items: {
        ...prev.items,
        [created.id]: { status: 'todo', pinned: true },
      },
    }));
    setNewTitle('');
    setNewDesc('');
    setNewTip('');
    setNewQuickWin(false);
    setShowAddForm(false);
    setSelectedPhase(newPhase);
  };

  const handleDeleteCustomIdea = (id: number) => {
    if (!confirm('직접 추가한 아이디어를 삭제할까요?')) return;
    setState((prev) => {
      const nextItems = { ...prev.items };
      delete nextItems[id];
      return {
        ...prev,
        items: nextItems,
        customIdeas: prev.customIdeas.filter((i) => i.id !== id),
      };
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gifty-growth-roadmap-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result)) as StoredRoadmapState;
        if (!parsed || !parsed.items) throw new Error('Invalid format');
        setState({
          version: 1,
          items: parsed.items,
          customIdeas: Array.isArray(parsed.customIdeas) ? parsed.customIdeas : [],
        });
        alert('로드맵 백업 데이터를 성공적으로 불러왔습니다!');
      } catch {
        alert('올바른 로드맵 JSON 파일이 아닙니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetFilters = () => {
    setSelectedPhase('all');
    setSelectedCategory('all');
    setSelectedStatus('all');
    setQuickWinOnly(false);
    setHideDone(false);
    setSearchQuery('');
  };

  // Stats
  const stats = useMemo(() => {
    let done = 0;
    let inProgress = 0;
    const byPhase: Record<RoadmapPhase, { total: number; done: number }> = {
      1: { total: 0, done: 0 },
      2: { total: 0, done: 0 },
      3: { total: 0, done: 0 },
      4: { total: 0, done: 0 },
    };

    for (const idea of allIdeas) {
      byPhase[idea.phase].total += 1;
      const st = state.items[idea.id]?.status || 'todo';
      if (st === 'done') {
        done += 1;
        byPhase[idea.phase].done += 1;
      } else if (st === 'in_progress') {
        inProgress += 1;
      }
    }

    return {
      total: allIdeas.length,
      done,
      inProgress,
      percent: allIdeas.length ? Math.round((done / allIdeas.length) * 100) : 0,
      byPhase,
    };
  }, [allIdeas, state.items]);

  const pinnedIdeas = useMemo(() => {
    return allIdeas.filter((idea) => state.items[idea.id]?.pinned);
  }, [allIdeas, state.items]);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allIdeas.filter((idea) => {
      const st = state.items[idea.id] || { status: 'todo' };
      if (selectedPhase !== 'all' && idea.phase !== selectedPhase) return false;
      if (selectedCategory !== 'all' && idea.category !== selectedCategory) return false;
      if (selectedStatus !== 'all' && st.status !== selectedStatus) return false;
      if (quickWinOnly && !idea.quickWin) return false;
      if (hideDone && st.status === 'done') return false;
      if (q) {
        const hay = `${idea.id} ${idea.title} ${idea.description} ${idea.actionTip} ${st.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allIdeas, state.items, selectedPhase, selectedCategory, selectedStatus, quickWinOnly, hideDone, searchQuery]);

  return (
    <section
      id="growth-roadmap-section"
      className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6 scroll-mt-20"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-slate-900 font-black text-xl mb-1">
            <span className="p-2 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-sm">
              <Rocket size={20} />
            </span>
            <span>Gifty 100대 성장 로드맵 (Growth Backlog)</span>
            <span className="px-2.5 py-0.5 text-[11px] font-extrabold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
              완료 {stats.done} / {stats.total} ({stats.percent}%)
            </span>
            {stats.inProgress > 0 && (
              <span className="px-2.5 py-0.5 text-[11px] font-extrabold bg-blue-50 text-blue-700 rounded-full border border-blue-200">
                진행중 {stats.inProgress}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            일 방문자 20~40명에서 2,000명+까지 단계별 실행 아이디어 {stats.total}선. 체크·메모는 브라우저에 자동 저장됩니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus size={14} /> 아이디어 추가
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
            title="진행 현황 JSON 백업"
          >
            <Download size={14} /> 백업
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
            title="백업 JSON 복원"
          >
            <Upload size={14} /> 복원
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportJson}
          />
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
          <span>전체 로드맵 달성률</span>
          <span className="text-indigo-700">
            {stats.done} / {stats.total} 완료 ({stats.percent}%)
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${stats.percent}%` }}
          />
        </div>
      </div>

      {/* Add Custom Idea Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomIdea}
          className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-indigo-950 flex items-center gap-1.5">
              <Lightbulb size={16} className="text-indigo-600" />새 성장 아이디어 추가
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="아이디어 제목 (예: 네이버 블로그 제목 AI 추천기)"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="간단 설명 (왜 효과가 있는지)"
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              type="text"
              value={newTip}
              onChange={(e) => setNewTip(e.target.value)}
              placeholder="실행 팁 / 첫 번째 액션"
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={newPhase}
              onChange={(e) => setNewPhase(Number(e.target.value) as RoadmapPhase)}
              className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-slate-700"
            >
              <option value={1}>Phase 1 (일 20→100)</option>
              <option value={2}>Phase 2 (일 100→500)</option>
              <option value={3}>Phase 3 (일 500→2,000)</option>
              <option value={4}>Phase 4 (일 2,000+)</option>
            </select>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as RoadmapCategory)}
              className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-slate-700"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={newImpact}
              onChange={(e) => setNewImpact(e.target.value as RoadmapImpact)}
              className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-slate-700"
            >
              <option value="높음">효과: 높음</option>
              <option value="중간">효과: 중간</option>
              <option value="낮음">효과: 낮음</option>
            </select>
            <select
              value={newEffort}
              onChange={(e) => setNewEffort(e.target.value as RoadmapEffort)}
              className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-slate-700"
            >
              <option value="1시간">난이도: 1시간</option>
              <option value="반나절">난이도: 반나절</option>
              <option value="2~3일">난이도: 2~3일</option>
              <option value="1주+">난이도: 1주+</option>
            </select>
            <label className="flex items-center gap-1.5 font-bold text-amber-700 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={newQuickWin}
                onChange={(e) => setNewQuickWin(e.target.checked)}
                className="rounded"
              />
              ⚡ Quick Win
            </label>
            <button
              type="submit"
              className="ml-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
            >
              등록 & 상단 고정
            </button>
          </div>
        </form>
      )}

      {/* Phase Cards (4단계 구간 선택) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PHASE_META.map((meta) => {
          const pStat = stats.byPhase[meta.phase];
          const pct = pStat.total ? Math.round((pStat.done / pStat.total) * 100) : 0;
          const isActive = selectedPhase === meta.phase;
          return (
            <button
              key={meta.phase}
              type="button"
              onClick={() => setSelectedPhase(isActive ? 'all' : meta.phase)}
              className={`text-left p-4 rounded-2xl border transition-all ${
                isActive
                  ? 'border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-200 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`px-2 py-0.5 text-[10px] font-black rounded-full border ${meta.badgeColor}`}
                >
                  {meta.targetVisitors}
                </span>
                <span className="text-xs font-black text-slate-700">
                  {pStat.done}/{pStat.total}
                </span>
              </div>
              <div className="font-extrabold text-sm text-slate-900 mt-1">{meta.label}</div>
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-snug">
                {meta.subtitle}
              </p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                <div
                  className={`h-full bg-gradient-to-r ${meta.barColor} transition-all duration-300`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Pinned Focus Strip (이번 주 집중 Top) */}
      <div className="bg-gradient-to-br from-amber-50 to-orange-50/60 border border-amber-200/80 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-sm text-amber-950">
            <Pin size={16} className="text-amber-600 fill-amber-500" />
            <span>이번 주 집중 실행 (고정된 핵심 과제 {pinnedIdeas.length}개)</span>
          </div>
          <span className="text-[11px] font-semibold text-amber-700">
            100개 중 당장 쳐낼 3~5개만 고정해 두세요
          </span>
        </div>

        {pinnedIdeas.length === 0 ? (
          <p className="text-xs text-amber-700/80">
            아직 고정된 과제가 없습니다. 아래 목록에서 📌 버튼을 눌러 이번 주 집중 과제를 고정해 보세요.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {pinnedIdeas.map((idea) => {
              const st = getItemState(idea.id);
              const meta = STATUS_META[st.status];
              return (
                <div
                  key={idea.id}
                  className="flex items-center justify-between gap-2 bg-white/90 px-3 py-2.5 rounded-xl border border-amber-200/70 shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => cycleStatus(idea.id)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                    title="클릭하여 상태 변경 (대기→진행중→완료→보류)"
                  >
                    {meta.icon}
                    <span
                      className={`text-xs font-bold truncate ${
                        st.status === 'done' ? 'line-through text-slate-400' : 'text-slate-800'
                      }`}
                    >
                      #{idea.id} {idea.title}
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {idea.effort}
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePin(idea.id)}
                      className="p-1 text-amber-500 hover:text-amber-700"
                      title="고정 해제"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200/70">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="키워드 검색 (예: 10MB, 크롬, 스레드, 애드센스, 글자수...)"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickWinOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 border transition-colors ${
                quickWinOnly
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
              }`}
            >
              <Zap size={13} /> 1시간 컷 / Quick Win
            </button>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as IdeaStatus | 'all')}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="all">상태: 전체</option>
              <option value="todo">대기</option>
              <option value="in_progress">진행중</option>
              <option value="done">완료</option>
              <option value="hold">보류</option>
            </select>

            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hideDone}
                onChange={(e) => setHideDone(e.target.checked)}
                className="rounded"
              />
              완료 숨기기
            </label>

            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 text-xs font-bold flex items-center gap-1"
              title="필터 초기화"
            >
              <RotateCcw size={13} /> 전체보기
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <Filter size={13} className="text-slate-400 shrink-0 mr-1" />
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            전체 카테고리
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
        <span>
          현재 표시: <strong className="text-slate-900">{filteredIdeas.length}개</strong>
          {selectedPhase !== 'all' && ` (Phase ${selectedPhase} 필터 중)`}
        </span>
        <span>상태 배지를 클릭하면 대기 → 진행중 → 완료 → 보류 순으로 전환됩니다.</span>
      </div>

      {/* Ideas List */}
      <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
        {filteredIdeas.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-sm font-bold text-slate-500">조건에 맞는 아이디어가 없습니다.</p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 text-xs font-bold text-indigo-600 hover:underline"
            >
              필터 초기화하고 전체 100개 보기
            </button>
          </div>
        ) : (
          filteredIdeas.map((idea) => {
            const st = getItemState(idea.id);
            const statusMeta = STATUS_META[st.status];
            const isExpanded = !!expandedIds[idea.id];
            const isCustom = idea.id > 100;

            return (
              <div
                key={idea.id}
                className={`rounded-2xl border p-4 transition-all ${
                  st.status === 'done'
                    ? 'bg-emerald-50/30 border-emerald-200/70'
                    : st.status === 'in_progress'
                    ? 'bg-blue-50/30 border-blue-200'
                    : 'bg-white border-slate-200 hover:border-indigo-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Status Cycle Button */}
                  <button
                    type="button"
                    onClick={() => cycleStatus(idea.id)}
                    className={`mt-0.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold flex items-center gap-1 shrink-0 transition-transform active:scale-95 ${statusMeta.badgeClass}`}
                    title="클릭하여 상태 변경"
                  >
                    {statusMeta.icon}
                    <span>{statusMeta.label}</span>
                  </button>

                  {/* Main Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-black text-indigo-600">#{idea.id}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        P{idea.phase}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                        {idea.category}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          idea.impact === '높음'
                            ? 'bg-rose-50 text-rose-700'
                            : idea.impact === '중간'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        효과:{idea.impact}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        ⏱ {idea.effort}
                      </span>
                      {idea.quickWin && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                          ⚡ Quick Win
                        </span>
                      )}
                      {st.completedAt && (
                        <span className="text-[10px] font-semibold text-emerald-600 ml-auto">
                          완료일 {st.completedAt}
                        </span>
                      )}
                    </div>

                    <h4
                      className={`text-sm font-extrabold leading-snug ${
                        st.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {idea.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{idea.description}</p>

                    {st.note && !isExpanded && (
                      <div className="mt-2 text-[11px] text-indigo-700 bg-indigo-50/70 px-2.5 py-1 rounded-lg inline-block font-medium">
                        📝 {st.note}
                      </div>
                    )}

                    {/* Expanded Details + Note */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700 border border-slate-100">
                          <span className="font-black text-indigo-700 mr-1.5">💡 실행 팁:</span>
                          {idea.actionTip}
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            실행 메모 / 트래픽 변화 기록
                          </label>
                          <textarea
                            rows={2}
                            value={st.note || ''}
                            onChange={(e) => updateItemState(idea.id, { note: e.target.value })}
                            placeholder="예: 12/16 스레드 업로드 완료 → 당일 유입 +24명"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePin(idea.id)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        st.pinned
                          ? 'bg-amber-100 text-amber-600'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                      }`}
                      title={st.pinned ? '상단 고정 해제' : '이번 주 집중 과제에 고정'}
                    >
                      <Pin size={15} className={st.pinned ? 'fill-amber-500' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(idea.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                      title="실행 팁 및 메모 열기"
                    >
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomIdea(idea.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        title="커스텀 아이디어 삭제"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
