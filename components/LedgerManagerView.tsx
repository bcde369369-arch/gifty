'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  List,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { toDateInputString } from '@/lib/campaignParser';

export interface LedgerScheduleItem {
  id: string;
  title: string;
  platform?: string;
  visitDate: string;
  visitTime?: string;
  deadlineDate: string;
  benefitAmount?: number;
  cashAmount?: number;
  extraExpense?: number;
  isCompleted?: boolean;
  isCashPaid?: boolean;
  entryType?: 'campaign' | 'expense' | 'income';
  category?: string;
}

export interface CategoryMeta {
  id: string;
  label: string;
  color: string;
}

interface LedgerManagerViewProps {
  schedules: LedgerScheduleItem[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  expenseCategories: CategoryMeta[];
  onOpenAddModal: (type: 'campaign' | 'expense' | 'income', presetDate?: string) => void;
  onQuickAddExpense: (title: string, amount: number, category: string, dateStr?: string) => void;
  onEdit: (schedule: LedgerScheduleItem) => void;
  onDelete: (schedule: LedgerScheduleItem) => void;
  onToggleCashPaid: (id: string) => void;
  onOpenShareModal: () => void;
  onShareToCommunity: () => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const QUICK_EXPENSE_PRESETS = [
  { label: '☕ 커피', title: '커피/음료', amount: 4500, category: 'cafe' },
  { label: '🍱 식사', title: '식사', amount: 10000, category: 'food' },
  { label: '🚗 교통', title: '교통/주차비', amount: 3000, category: 'transport' },
  { label: '🛒 편의점', title: '편의점/간식', amount: 5000, category: 'shopping' },
];

const GOALS_STORAGE_KEY = 'gifty_ledger_goals_v1';

function formatCompactWon(amount: number): string {
  const abs = Math.abs(amount);
  if (abs === 0) return '0';
  if (abs >= 1000000) {
    const v = abs / 10000;
    return `${Math.round(v)}만`;
  }
  if (abs >= 10000) {
    const v = abs / 10000;
    return Number.isInteger(v) ? `${v}만` : `${v.toFixed(1)}만`;
  }
  if (abs >= 1000) {
    const v = abs / 1000;
    return Number.isInteger(v) ? `${v}천` : `${v.toFixed(1)}천`;
  }
  return `${abs}`;
}

function getItemDate(s: LedgerScheduleItem): string {
  return s.visitDate || s.deadlineDate || '';
}

function formatMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function LedgerManagerView({
  schedules,
  currentMonth,
  onChangeMonth,
  expenseCategories,
  onOpenAddModal,
  onQuickAddExpense,
  onEdit,
  onDelete,
  onToggleCashPaid,
  onOpenShareModal,
  onShareToCommunity,
}: LedgerManagerViewProps) {
  const [subView, setSubView] = useState<'list' | 'calendar' | 'analytics'>('list');
  const [typeFilter, setTypeFilter] = useState<'all' | 'campaign' | 'expense' | 'income' | 'unpaid'>('all');
  const [platformFilter, setPlatformFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCalDate, setSelectedCalDate] = useState<string>('');
  const [quickToast, setQuickToast] = useState<string>('');

  // 월간 목표 & 지출 예산 (로컬 저장)
  const [benefitGoal, setBenefitGoal] = useState<number>(500000);
  const [expenseBudget, setExpenseBudget] = useState<number>(400000);
  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [goalInputBenefit, setGoalInputBenefit] = useState('500000');
  const [goalInputExpense, setGoalInputExpense] = useState('400000');

  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(GOALS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.benefitGoal === 'number' && parsed.benefitGoal > 0) {
          setBenefitGoal(parsed.benefitGoal);
          setGoalInputBenefit(String(parsed.benefitGoal));
        }
        if (typeof parsed.expenseBudget === 'number' && parsed.expenseBudget > 0) {
          setExpenseBudget(parsed.expenseBudget);
          setGoalInputExpense(String(parsed.expenseBudget));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSaveGoals = () => {
    const b = Math.max(10000, parseInt(goalInputBenefit.replace(/,/g, ''), 10) || 500000);
    const e = Math.max(10000, parseInt(goalInputExpense.replace(/,/g, ''), 10) || 400000);
    setBenefitGoal(b);
    setExpenseBudget(e);
    setGoalInputBenefit(String(b));
    setGoalInputExpense(String(e));
    try {
      localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify({ benefitGoal: b, expenseBudget: e }));
    } catch {
      // ignore
    }
    setIsEditingGoals(false);
  };

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const currentMonthKey = formatMonthKey(currentMonth);
  const prevMonthDate = new Date(year, month - 1, 1);
  const prevMonthKey = formatMonthKey(prevMonthDate);
  const todayStr = toDateInputString(new Date());

  // 이번 달 / 전월 / 올해 누적 집계
  const monthlyItems = useMemo(
    () => schedules.filter((s) => getItemDate(s).startsWith(currentMonthKey)),
    [schedules, currentMonthKey]
  );

  const prevMonthItems = useMemo(
    () => schedules.filter((s) => getItemDate(s).startsWith(prevMonthKey)),
    [schedules, prevMonthKey]
  );

  const yearlyNetProfit = useMemo(() => {
    const yearPrefix = `${year}-`;
    return schedules
      .filter((s) => getItemDate(s).startsWith(yearPrefix))
      .reduce((acc, cur) => acc + (cur.benefitAmount || 0) + (cur.cashAmount || 0) - (cur.extraExpense || 0), 0);
  }, [schedules, year]);

  const monthlyCampaigns = useMemo(
    () => monthlyItems.filter((s) => (s.entryType || 'campaign') === 'campaign'),
    [monthlyItems]
  );
  const monthlyExpenses = useMemo(
    () => monthlyItems.filter((s) => s.entryType === 'expense'),
    [monthlyItems]
  );
  const monthlyIncomes = useMemo(
    () => monthlyItems.filter((s) => s.entryType === 'income'),
    [monthlyItems]
  );

  const monthlyBenefit = useMemo(
    () => monthlyItems.reduce((acc, cur) => acc + (cur.benefitAmount || 0), 0),
    [monthlyItems]
  );
  const monthlyCash = useMemo(
    () => monthlyItems.reduce((acc, cur) => acc + (cur.cashAmount || 0), 0),
    [monthlyItems]
  );
  const monthlyExpense = useMemo(
    () => monthlyItems.reduce((acc, cur) => acc + (cur.extraExpense || 0), 0),
    [monthlyItems]
  );
  const monthlyNetProfit = monthlyBenefit + monthlyCash - monthlyExpense;
  const monthlyNetCash = monthlyCash - monthlyExpense;

  const prevNetProfit = useMemo(
    () =>
      prevMonthItems.reduce(
        (acc, cur) => acc + (cur.benefitAmount || 0) + (cur.cashAmount || 0) - (cur.extraExpense || 0),
        0
      ),
    [prevMonthItems]
  );
  const netDiffFromPrev = monthlyNetProfit - prevNetProfit;

  // 미입금 원고료/지원금 추적 (전체 기간 기준 — 놓치지 않게)
  const unpaidCashItems = useMemo(
    () =>
      schedules.filter(
        (s) => (s.cashAmount || 0) > 0 && s.isCashPaid === false
      ),
    [schedules]
  );
  const unpaidCashTotal = useMemo(
    () => unpaidCashItems.reduce((acc, cur) => acc + (cur.cashAmount || 0), 0),
    [unpaidCashItems]
  );

  // 목표/예산 달성률
  const totalSavedAndEarned = monthlyBenefit + monthlyCash;
  const benefitProgressPct = Math.min(100, Math.round((totalSavedAndEarned / Math.max(1, benefitGoal)) * 100));
  const expenseProgressPct = Math.min(100, Math.round((monthlyExpense / Math.max(1, expenseBudget)) * 100));
  const isOverBudget = monthlyExpense > expenseBudget;

  // 오늘 기준 남은 일수 & 하루 권장 지출
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const isCurrentRealMonth = todayStr.startsWith(currentMonthKey);
  const remainingDays = isCurrentRealMonth ? Math.max(1, daysInMonth - new Date().getDate() + 1) : daysInMonth;
  const dailyRecommendedExpense = Math.max(0, Math.floor((expenseBudget - monthlyExpense) / remainingDays));

  // 필터 적용된 내역 리스트
  const filteredListItems = useMemo(() => {
    const source = typeFilter === 'unpaid' ? unpaidCashItems : monthlyItems;
    return source
      .filter((s) => {
        const t = s.entryType || 'campaign';
        if (typeFilter !== 'all' && typeFilter !== 'unpaid' && t !== typeFilter) return false;
        if (platformFilter && (s.platform?.trim() || '기타') !== platformFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const hay = `${s.title} ${s.platform || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getItemDate(b).localeCompare(getItemDate(a)));
  }, [monthlyItems, unpaidCashItems, typeFilter, platformFilter, searchQuery]);

  // 토스 스타일 날짜별 그룹핑
  const groupedByDate = useMemo(() => {
    const map = new Map<string, LedgerScheduleItem[]>();
    filteredListItems.forEach((item) => {
      const d = getItemDate(item) || '날짜 미지정';
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(item);
    });
    return Array.from(map.entries()).map(([dateStr, items]) => {
      const dayPlus = items.reduce((acc, cur) => acc + (cur.benefitAmount || 0) + (cur.cashAmount || 0), 0);
      const dayMinus = items.reduce((acc, cur) => acc + (cur.extraExpense || 0), 0);
      let label = dateStr;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const dt = new Date(`${dateStr}T00:00:00`);
        const dow = WEEKDAYS[dt.getDay()];
        const [, mm, dd] = dateStr.split('-');
        label = `${Number(mm)}월 ${Number(dd)}일 (${dow})`;
      }
      return { dateStr, label, items, dayPlus, dayMinus };
    });
  }, [filteredListItems]);

  // 일별 가계부 달력 데이터 (위플/편한가계부 스타일)
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const list: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) list.push(null);
    for (let i = 1; i <= daysInMonth; i++) list.push(new Date(year, month, i));
    return list;
  }, [year, month, daysInMonth]);

  const dailySummaryMap = useMemo(() => {
    const map = new Map<string, { plus: number; minus: number; count: number; items: LedgerScheduleItem[] }>();
    monthlyItems.forEach((item) => {
      const d = getItemDate(item);
      if (!d) return;
      const prev = map.get(d) || { plus: 0, minus: 0, count: 0, items: [] };
      prev.plus += (item.benefitAmount || 0) + (item.cashAmount || 0);
      prev.minus += item.extraExpense || 0;
      prev.count += 1;
      prev.items.push(item);
      map.set(d, prev);
    });
    return map;
  }, [monthlyItems]);

  const selectedDayItems = useMemo(() => {
    if (!selectedCalDate) return [];
    return dailySummaryMap.get(selectedCalDate)?.items || [];
  }, [selectedCalDate, dailySummaryMap]);

  // 무지출 데이 카운트 (이번 달 오늘까지 지출 0원인 날)
  const noSpendDayCount = useMemo(() => {
    let count = 0;
    const maxDay = isCurrentRealMonth ? new Date().getDate() : daysInMonth;
    if (currentMonthKey > todayStr.slice(0, 7)) return 0;
    for (let d = 1; d <= maxDay; d++) {
      const key = `${currentMonthKey}-${String(d).padStart(2, '0')}`;
      const info = dailySummaryMap.get(key);
      if (!info || info.minus === 0) count++;
    }
    return count;
  }, [currentMonthKey, daysInMonth, dailySummaryMap, isCurrentRealMonth, todayStr]);

  // 최근 6개월 추이 차트 데이터 (뱅크샐러드 스타일)
  const sixMonthTrend = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(year, month - (5 - idx), 1);
      const key = formatMonthKey(d);
      const items = schedules.filter((s) => getItemDate(s).startsWith(key));
      const gain = items.reduce((acc, cur) => acc + (cur.benefitAmount || 0) + (cur.cashAmount || 0), 0);
      const spend = items.reduce((acc, cur) => acc + (cur.extraExpense || 0), 0);
      return {
        date: d,
        key,
        label: `${d.getMonth() + 1}월`,
        gain,
        spend,
        net: gain - spend,
        isCurrent: key === currentMonthKey,
      };
    });
    const maxVal = Math.max(100000, ...months.map((m) => Math.max(m.gain, m.spend)));
    return { months, maxVal };
  }, [schedules, year, month, currentMonthKey]);

  // 플랫폼별 ROI 랭킹
  const platformRoiStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; totalNet: number; benefit: number; cash: number; expense: number }>();
    monthlyCampaigns.forEach((c) => {
      const name = c.platform?.trim() || '기타';
      const prev = map.get(name) || { name, count: 0, totalNet: 0, benefit: 0, cash: 0, expense: 0 };
      prev.count += 1;
      prev.benefit += c.benefitAmount || 0;
      prev.cash += c.cashAmount || 0;
      prev.expense += c.extraExpense || 0;
      prev.totalNet += (c.benefitAmount || 0) + (c.cashAmount || 0) - (c.extraExpense || 0);
      map.set(name, prev);
    });
    return Array.from(map.values())
      .map((p) => ({ ...p, avgNet: p.count > 0 ? Math.round(p.totalNet / p.count) : 0 }))
      .sort((a, b) => b.totalNet - a.totalNet);
  }, [monthlyCampaigns]);

  // 일상 지출 카테고리 비중
  const expenseCategoryStats = useMemo(() => {
    return expenseCategories
      .map((cat) => {
        const amount = monthlyExpenses
          .filter((e) => (e.category || 'etc') === cat.id)
          .reduce((acc, cur) => acc + (cur.extraExpense || 0), 0);
        return { ...cat, amount };
      })
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [expenseCategories, monthlyExpenses]);

  const totalPureExpense = useMemo(
    () => monthlyExpenses.reduce((acc, cur) => acc + (cur.extraExpense || 0), 0),
    [monthlyExpenses]
  );

  // 엑셀(CSV) 다운로드 (UTF-8 BOM 포함)
  const handleExportCsv = () => {
    if (monthlyItems.length === 0) {
      alert(`${year}년 ${month + 1}월에 내보낼 가계부 내역이 없습니다.`);
      return;
    }
    const headers = ['날짜', '유형', '플랫폼/카테고리', '내용', '방어혜택(원)', '현금수입/원고료(원)', '3.3%세후예상(원)', '지출(원)', '입금여부'];
    const rows = [...monthlyItems]
      .sort((a, b) => getItemDate(a).localeCompare(getItemDate(b)))
      .map((s) => {
        const typeLabel = s.entryType === 'expense' ? '일상지출' : s.entryType === 'income' ? '부수입' : '체험단';
        const cash = s.cashAmount || 0;
        const afterTax = cash > 0 ? Math.round(cash * 0.967) : 0;
        const paidLabel = cash > 0 ? (s.isCashPaid === false ? '입금대기' : '입금완료') : '-';
        return [
          getItemDate(s),
          typeLabel,
          s.platform || '',
          `"${(s.title || '').replace(/"/g, '""')}"`,
          s.benefitAmount || 0,
          cash,
          afterTax,
          s.extraExpense || 0,
          paidLabel,
        ].join(',');
      });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gifty-ledger-${currentMonthKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleQuickPresetClick = (preset: (typeof QUICK_EXPENSE_PRESETS)[number]) => {
    const targetDate = selectedCalDate || todayStr;
    onQuickAddExpense(preset.title, preset.amount, preset.category, targetDate);
    setQuickToast(`${preset.label} -${preset.amount.toLocaleString()}원 기록됨!`);
    setTimeout(() => setQuickToast(''), 2200);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) onChangeMonth(new Date(year, month + 1, 1));
    else onChangeMonth(new Date(year, month - 1, 1));
  };

  const renderTransactionRow = (schedule: LedgerScheduleItem) => {
    const isExpense = schedule.entryType === 'expense';
    const isIncome = schedule.entryType === 'income';
    const hasCash = (schedule.cashAmount || 0) > 0;
    const isUnpaid = hasCash && schedule.isCashPaid === false;
    const afterTax = hasCash ? Math.round((schedule.cashAmount || 0) * 0.967) : 0;

    return (
      <div
        key={schedule.id}
        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl border transition-colors ${
          isUnpaid
            ? 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
            : 'bg-white border-slate-100 hover:border-indigo-200'
        }`}
      >
        <div
          onClick={() => onEdit(schedule)}
          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 ${
              isExpense
                ? 'bg-rose-50 text-rose-600'
                : isIncome
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-indigo-50 text-indigo-600'
            }`}
          >
            {isExpense ? '💸' : isIncome ? '💰' : '🎁'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="font-bold text-slate-800 text-xs sm:text-sm truncate">{schedule.title}</p>
              {schedule.platform && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                  {schedule.platform}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              {hasCash && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCashPaid(schedule.id);
                  }}
                  className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border transition active:scale-95 ${
                    isUnpaid
                      ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                  title="클릭하여 입금 완료/대기 전환"
                >
                  {isUnpaid ? <Clock size={10} /> : <CheckCircle2 size={10} />}
                  {isUnpaid ? '입금대기' : '입금완료'}
                </button>
              )}
              {hasCash && (
                <span className="text-[10px] text-slate-400 font-semibold">
                  3.3% 세후 {afterTax.toLocaleString()}원
                </span>
              )}
              {!isExpense && !isIncome && (schedule.extraExpense || 0) > 0 && (
                <span className="text-[10px] text-rose-500 font-bold">
                  초과 -{schedule.extraExpense?.toLocaleString()}원
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            {isExpense && (
              <p className="text-xs sm:text-sm font-black text-rose-600">
                -{schedule.extraExpense?.toLocaleString()}원
              </p>
            )}
            {isIncome && (
              <p className="text-xs sm:text-sm font-black text-blue-600">
                +{schedule.cashAmount?.toLocaleString()}원
              </p>
            )}
            {!isExpense && !isIncome && (
              <>
                {(schedule.benefitAmount || 0) > 0 && (
                  <p className="text-xs sm:text-sm font-black text-emerald-600">
                    +{schedule.benefitAmount?.toLocaleString()}원
                  </p>
                )}
                {(schedule.cashAmount || 0) > 0 && (
                  <p className="text-[11px] font-extrabold text-blue-600">
                    현금 +{schedule.cashAmount?.toLocaleString()}원
                  </p>
                )}
                {!schedule.benefitAmount && !schedule.cashAmount && !schedule.extraExpense && (
                  <p className="text-[11px] text-slate-400">금액 미입력</p>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDelete(schedule)}
            className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition"
            aria-label="삭제"
            title="삭제"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-in fade-in duration-300 space-y-4 pb-20 sm:pb-0">
      {/* 1. 상단 헤더: 월 이동 + 핵심 액션(데스크톱) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeMonth(new Date(year, month - 1, 1))}
              className="p-1.5 sm:p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition active:scale-95"
              aria-label="이전 달"
            >
              <ChevronLeft size={19} />
            </button>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 min-w-[116px] text-center">
              {year}년 {month + 1}월
            </h2>
            <button
              type="button"
              onClick={() => onChangeMonth(new Date(year, month + 1, 1))}
              className="p-1.5 sm:p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition active:scale-95"
              aria-label="다음 달"
            >
              <ChevronRight size={19} />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                onChangeMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedCalDate(toDateInputString(now));
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-600 transition"
            >
              이번 달
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-600 transition"
              title="이번 달 가계부 엑셀(CSV) 다운로드"
            >
              <Download size={12} /> CSV
            </button>
          </div>
        </div>

        {/* 데스크톱 빠른 기록 & SNS 정산 버튼 */}
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenAddModal('expense')}
            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold transition active:scale-95"
          >
            💸 지출 기록
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('income')}
            className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-extrabold transition active:scale-95"
          >
            💰 부수입
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('campaign')}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition active:scale-95"
          >
            + 체험단
          </button>
          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition active:scale-95"
          >
            <Share2 size={13} /> SNS 정산
          </button>
        </div>
      </div>

      {/* 2. 토스 + 뱅크샐러드 스타일 슬림 요약 히어로 카드 */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[11px] font-bold text-indigo-200">
                {month + 1}월 총 경제적 이득
              </span>
              <span
                className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  netDiffFromPrev >= 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                }`}
              >
                {netDiffFromPrev >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                전월 대비 {netDiffFromPrev >= 0 ? '+' : '-'}
                {formatCompactWon(netDiffFromPrev)}원
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-black tracking-tight">
              {monthlyNetProfit >= 0
                ? `+${monthlyNetProfit.toLocaleString()}원`
                : `-${Math.abs(monthlyNetProfit).toLocaleString()}원`}
            </p>
            <p className="text-[11px] text-slate-300 mt-1">
              {year}년 누적 순이득{' '}
              <strong className="text-amber-300">
                {yearlyNetProfit >= 0 ? '+' : '-'}
                {Math.abs(yearlyNetProfit).toLocaleString()}원
              </strong>
              {' · '}무지출 데이 <strong className="text-emerald-300">{noSpendDayCount}일</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingGoals((v) => !v)}
            className="self-start sm:self-end inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-indigo-100 border border-white/15 transition"
          >
            <SlidersHorizontal size={12} /> 목표·예산 설정
          </button>
        </div>

        {/* 4종 미니 지표 스트립 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3.5">
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/10">
            <p className="text-[10px] font-bold text-emerald-300">🎁 생활비 방어</p>
            <p className="text-sm sm:text-base font-black text-white mt-0.5">
              +{monthlyBenefit.toLocaleString()}원
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/10">
            <p className="text-[10px] font-bold text-sky-300">💵 현금 수입</p>
            <p className="text-sm sm:text-base font-black text-white mt-0.5">
              +{monthlyCash.toLocaleString()}원
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/10">
            <p className="text-[10px] font-bold text-rose-300">💳 총 지출</p>
            <p className="text-sm sm:text-base font-black text-white mt-0.5">
              -{monthlyExpense.toLocaleString()}원
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/10">
            <p className="text-[10px] font-bold text-indigo-200">🏦 순 현금 흐름</p>
            <p
              className={`text-sm sm:text-base font-black mt-0.5 ${
                monthlyNetCash >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {monthlyNetCash >= 0 ? '+' : '-'}
              {Math.abs(monthlyNetCash).toLocaleString()}원
            </p>
          </div>
        </div>

        {/* 목표 & 예산 프로그레스 바 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-white/10">
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold mb-1">
              <span className="text-emerald-200">🎯 방어·수입 목표 ({formatCompactWon(benefitGoal)}원)</span>
              <span className="text-white font-black">{benefitProgressPct}%</span>
            </div>
            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                style={{ width: `${benefitProgressPct}%` }}
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 rounded-full transition-all duration-500"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold mb-1">
              <span className={isOverBudget ? 'text-rose-300' : 'text-indigo-200'}>
                💳 지출 예산 ({formatCompactWon(expenseBudget)}원)
              </span>
              <span className={isOverBudget ? 'text-rose-300 font-black' : 'text-white font-black'}>
                {isOverBudget
                  ? '예산 초과!'
                  : `${expenseProgressPct}% · 하루 ${formatCompactWon(dailyRecommendedExpense)}원 권장`}
              </span>
            </div>
            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                style={{ width: `${expenseProgressPct}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  isOverBudget
                    ? 'bg-rose-500'
                    : expenseProgressPct >= 80
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
                }`}
              />
            </div>
          </div>
        </div>

        {/* 인라인 목표·예산 편집 패널 */}
        {isEditingGoals && (
          <div className="mt-3 pt-3 border-t border-white/15 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <div className="flex-1">
              <label className="block text-[10px] text-indigo-200 font-bold mb-1">월 방어·수입 목표 (원)</label>
              <input
                type="number"
                step={50000}
                value={goalInputBenefit}
                onChange={(e) => setGoalInputBenefit(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-white/15 border border-white/20 text-white text-xs font-bold focus:outline-none focus:border-emerald-300"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[10px] text-indigo-200 font-bold mb-1">월 지출 예산 (원)</label>
              <input
                type="number"
                step={50000}
                value={goalInputExpense}
                onChange={(e) => setGoalInputExpense(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-white/15 border border-white/20 text-white text-xs font-bold focus:outline-none focus:border-sky-300"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveGoals}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition"
            >
              저장
            </button>
          </div>
        )}
      </div>

      {/* 미입금 원고료/지원금 알림 배너 */}
      {unpaidCashItems.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setSubView('list');
            setTypeFilter(typeFilter === 'unpaid' ? 'all' : 'unpaid');
          }}
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 text-xs font-extrabold transition"
        >
          <span className="flex items-center gap-1.5">
            <Clock size={14} className="text-amber-600 shrink-0" />
            <span>
              입금 대기 원고료·지원금 <strong>{unpaidCashItems.length}건</strong> (총{' '}
              <strong>{unpaidCashTotal.toLocaleString()}원</strong>)
            </span>
          </span>
          <span className="text-[11px] text-amber-700 underline shrink-0">
            {typeFilter === 'unpaid' ? '전체 보기' : '확인하기 →'}
          </span>
        </button>
      )}

      {/* 3. 직관적 3단 서브 뷰 탭 (내역 / 일별 달력 / 분석) */}
      <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => setSubView('list')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            subView === 'list' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <List size={15} /> 내역 ({monthlyItems.length})
        </button>
        <button
          type="button"
          onClick={() => setSubView('calendar')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            subView === 'calendar' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <CalendarIcon size={15} /> 일별 달력
        </button>
        <button
          type="button"
          onClick={() => setSubView('analytics')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
            subView === 'analytics' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart3 size={15} /> 추이·분석
        </button>
      </div>

      {/* 빠른 기록 피드백 토스트 */}
      {quickToast && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-between shadow-sm animate-in fade-in duration-200">
          <span>⚡ {quickToast}</span>
          <span className="text-[10px] opacity-80">자동 저장됨</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 1: 📋 내역 (토스 스타일 날짜별 그룹 + 3초 빠른 지출) */}
      {/* ================================================================ */}
      {subView === 'list' && (
        <div className="space-y-3.5">
          {/* 3초 원탭 지출 퀵바 */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-2.5 sm:p-3">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="text-[11px] font-extrabold text-slate-600">⚡ 1초 빠른 지출 기록 (오늘)</span>
              <button
                type="button"
                onClick={() => onOpenAddModal('expense')}
                className="text-[11px] font-bold text-rose-600 hover:underline"
              >
                직접 금액 입력 →
              </button>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_EXPENSE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleQuickPresetClick(p)}
                  className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-[11px] font-extrabold text-slate-700 transition active:scale-95 shadow-2xs"
                >
                  {p.label} <span className="text-rose-600">-{formatCompactWon(p.amount)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 필터 칩 + 검색창 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {[
                { id: 'all', label: `전체 ${monthlyItems.length}` },
                { id: 'campaign', label: `🎁 체험단 ${monthlyCampaigns.length}` },
                { id: 'expense', label: `💸 지출 ${monthlyExpenses.length}` },
                { id: 'income', label: `💰 부수입 ${monthlyIncomes.length}` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(tab.id as typeof typeFilter);
                    setPlatformFilter(null);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    typeFilter === tab.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {platformFilter && (
                <button
                  type="button"
                  onClick={() => setPlatformFilter(null)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-100 text-indigo-700 text-xs font-extrabold"
                >
                  {platformFilter} <X size={12} />
                </button>
              )}
            </div>

            <div className="relative sm:w-52">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="내역·플랫폼 검색..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* 날짜별 그룹핑 리스트 */}
          {groupedByDate.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl py-10 text-center border border-dashed border-slate-200">
              <p className="text-sm font-bold text-slate-500">해당 조건의 가계부 내역이 없습니다.</p>
              <p className="text-xs text-slate-400 mt-1">위의 빠른 기록 버튼이나 체험단 등록으로 시작해 보세요!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDate.map((group) => (
                <div key={group.dateStr} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-black text-slate-500">{group.label}</span>
                    <div className="flex items-center gap-2 text-[11px] font-extrabold">
                      {group.dayPlus > 0 && (
                        <span className="text-emerald-600">+{group.dayPlus.toLocaleString()}원</span>
                      )}
                      {group.dayMinus > 0 && (
                        <span className="text-rose-500">-{group.dayMinus.toLocaleString()}원</span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">{group.items.map(renderTransactionRow)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 2: 📅 일별 달력 (위플·편한가계부 스타일 일별 금액 합계) */}
      {/* ================================================================ */}
      {subView === 'calendar' && (
        <div className="space-y-3.5">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="bg-white sm:bg-slate-50 p-2 sm:p-4 rounded-2xl border border-slate-200/80 select-none"
          >
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-slate-500 mb-2 px-1">
              <div className="flex items-center gap-2.5">
                <span className="text-emerald-600">+방어/수입</span>
                <span className="text-rose-500">-지출</span>
                <span className="text-amber-600">✨무지출</span>
              </div>
              <span className="text-slate-400">← 스와이프로 월 이동</span>
            </div>

            <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5 text-center text-[11px] font-extrabold text-slate-400 mb-1">
              <div className="text-red-400">일</div>
              <div>월</div>
              <div>화</div>
              <div>수</div>
              <div>목</div>
              <div>금</div>
              <div className="text-blue-400">토</div>
            </div>

            <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
              {calendarDays.map((d, idx) => {
                if (!d) {
                  return <div key={idx} className="min-h-[54px] sm:min-h-[72px]" />;
                }
                const key = formatDateKey(d);
                const info = dailySummaryMap.get(key);
                const isSelected = selectedCalDate === key;
                const isToday = todayStr === key;
                const isPastOrToday = key <= todayStr;
                const isNoSpend = isPastOrToday && (!info || info.minus === 0);
                const highSpend = (info?.minus || 0) >= 50000;
                const dow = d.getDay();

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedCalDate(isSelected ? '' : key)}
                    className={`min-h-[54px] sm:min-h-[72px] p-1 sm:p-1.5 rounded-xl border flex flex-col items-center justify-start transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200'
                        : isToday
                        ? 'bg-indigo-50/80 border-indigo-300'
                        : highSpend
                        ? 'bg-rose-50/70 border-rose-200/80'
                        : info
                        ? 'bg-white border-slate-200/80 hover:border-indigo-300'
                        : 'bg-slate-50/40 sm:bg-white/60 border-transparent sm:border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-0.5 mb-0.5">
                      <span
                        className={`text-[11px] sm:text-xs font-extrabold leading-none ${
                          isSelected
                            ? 'text-white'
                            : isToday
                            ? 'text-indigo-700'
                            : dow === 0
                            ? 'text-red-500'
                            : dow === 6
                            ? 'text-blue-500'
                            : 'text-slate-700'
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      {isNoSpend && !info?.plus && (
                        <span className="text-[8px] leading-none" title="무지출 데이">
                          ✨
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center gap-0.5 w-full leading-tight">
                      {info && info.plus > 0 && (
                        <span
                          className={`text-[9px] sm:text-[10px] font-black truncate max-w-full ${
                            isSelected ? 'text-emerald-200' : 'text-emerald-600'
                          }`}
                        >
                          +{formatCompactWon(info.plus)}
                        </span>
                      )}
                      {info && info.minus > 0 && (
                        <span
                          className={`text-[9px] sm:text-[10px] font-black truncate max-w-full ${
                            isSelected ? 'text-rose-200' : 'text-rose-500'
                          }`}
                        >
                          -{formatCompactWon(info.minus)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 선택한 날짜 즉시 상세 내역 */}
          <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h4 className="text-xs sm:text-sm font-black text-slate-800">
                {selectedCalDate
                  ? `📅 ${selectedCalDate.slice(5).replace('-', '월 ')}일 내역 (${selectedDayItems.length}건)`
                  : '👆 위 달력에서 날짜를 탭하면 그날 내역이 바로 펼쳐져요'}
              </h4>
              {selectedCalDate && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('expense', selectedCalDate)}
                    className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-[11px] font-extrabold"
                  >
                    + 지출
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('income', selectedCalDate)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-[11px] font-extrabold"
                  >
                    + 부수입
                  </button>
                </div>
              )}
            </div>
            {selectedCalDate ? (
              selectedDayItems.length > 0 ? (
                <div className="space-y-1.5">{selectedDayItems.map(renderTransactionRow)}</div>
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center font-semibold">
                  ✨ 이 날은 기록된 지출·수입이 없는 깔끔한 날이에요!
                </p>
              )
            ) : null}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 3: 📊 추이·분석 (뱅크샐러드 스타일 6개월 그래프 + ROI 랭킹) */}
      {/* ================================================================ */}
      {subView === 'analytics' && (
        <div className="space-y-4">
          {/* 최근 6개월 추이 막대 그래프 */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-black text-slate-800">📈 최근 6개월 이득 vs 지출 추이</h4>
                <p className="text-[11px] text-slate-400">막대를 누르면 해당 월 정산으로 바로 이동해요.</p>
              </div>
              <div className="flex items-center gap-2.5 text-[10px] font-bold">
                <span className="flex items-center gap-1 text-emerald-600">
                  <span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" />방어+수입
                </span>
                <span className="flex items-center gap-1 text-rose-500">
                  <span className="w-2 h-2 rounded-sm bg-rose-400 inline-block" />지출
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 items-end h-36 pt-4 px-1">
              {sixMonthTrend.months.map((m) => {
                const gainH = m.gain > 0 ? Math.max(8, Math.round((m.gain / sixMonthTrend.maxVal) * 100)) : 2;
                const spendH = m.spend > 0 ? Math.max(8, Math.round((m.spend / sixMonthTrend.maxVal) * 100)) : 2;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => onChangeMonth(m.date)}
                    className={`flex flex-col items-center justify-end h-full rounded-xl p-1 transition ${
                      m.isCurrent ? 'bg-indigo-50/90 ring-1 ring-indigo-200' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[9px] font-black text-slate-500 mb-1 truncate max-w-full">
                      {m.net >= 0 ? `+${formatCompactWon(m.net)}` : `-${formatCompactWon(m.net)}`}
                    </span>
                    <div className="w-full flex items-end justify-center gap-1 flex-1">
                      <div
                        style={{ height: `${gainH}%` }}
                        className="w-3 sm:w-4 rounded-t-md bg-emerald-500/90 transition-all"
                        title={`방어+수입: +${m.gain.toLocaleString()}원`}
                      />
                      <div
                        style={{ height: `${spendH}%` }}
                        className="w-3 sm:w-4 rounded-t-md bg-rose-400/90 transition-all"
                        title={`지출: -${m.spend.toLocaleString()}원`}
                      />
                    </div>
                    <span
                      className={`text-[11px] mt-1.5 font-extrabold ${
                        m.isCurrent ? 'text-indigo-700' : 'text-slate-500'
                      }`}
                    >
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 플랫폼별 진짜 수익(ROI) 랭킹 */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-black text-slate-800">🏆 이번 달 효자 체험단 플랫폼 (수익순)</h4>
              <span className="text-[11px] font-bold text-indigo-600">총 {monthlyCampaigns.length}건</span>
            </div>
            {platformRoiStats.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-5">이번 달 등록된 체험단이 아직 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {platformRoiStats.map((plat, idx) => {
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
                  return (
                    <button
                      key={plat.name}
                      type="button"
                      onClick={() => {
                        setPlatformFilter(plat.name);
                        setTypeFilter('campaign');
                        setSubView('list');
                      }}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/70 border border-slate-100 hover:border-indigo-200 transition text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-black w-6 text-center shrink-0">{medal}</span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
                            {plat.name}{' '}
                            <span className="text-[11px] font-bold text-slate-400">({plat.count}건)</span>
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500">
                            건당 평균{' '}
                            <span className="text-indigo-600 font-extrabold">
                              {plat.avgNet >= 0 ? '+' : '-'}
                              {Math.abs(plat.avgNet).toLocaleString()}원
                            </span>
                          </p>
                        </div>
                      </div>
                      <span className="text-xs sm:text-sm font-black text-emerald-600 shrink-0">
                        {plat.totalNet >= 0 ? '+' : '-'}
                        {Math.abs(plat.totalNet).toLocaleString()}원
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 일상 지출 카테고리 분석 */}
          {expenseCategoryStats.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-black text-slate-800">💳 일상 지출 카테고리 비중</h4>
                <span className="text-xs font-black text-rose-600">-{totalPureExpense.toLocaleString()}원</span>
              </div>
              <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex mb-3">
                {expenseCategoryStats.map((cat, idx) => {
                  const pct = Math.max(4, Math.round((cat.amount / totalPureExpense) * 100));
                  const colors = [
                    'bg-amber-400',
                    'bg-orange-400',
                    'bg-pink-400',
                    'bg-blue-400',
                    'bg-purple-400',
                    'bg-emerald-400',
                    'bg-indigo-400',
                    'bg-slate-400',
                  ];
                  return (
                    <div
                      key={cat.id}
                      style={{ width: `${pct}%` }}
                      className={`${colors[idx % colors.length]} h-full`}
                      title={`${cat.label}: ${cat.amount.toLocaleString()}원 (${pct}%)`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {expenseCategoryStats.map((cat) => {
                  const pct = Math.round((cat.amount / totalPureExpense) * 100);
                  return (
                    <div
                      key={cat.id}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${cat.color}`}
                    >
                      <span>{cat.label}</span>
                      <span className="font-black">{formatCompactWon(cat.amount)}원</span>
                      <span className="opacity-70 text-[10px]">({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SNS 정산 카드 & 커뮤니티 자랑 배너 */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5 text-center sm:text-left">
              <Sparkles size={20} className="text-amber-300 shrink-0 hidden sm:block" />
              <div>
                <p className="font-extrabold text-sm">이번 달 {monthlyItems.length}건 정산 카드 만들기 🎉</p>
                <p className="text-[11px] text-indigo-100 opacity-90">
                  인스타 스토리·스레드·블로그용 정산 이미지를 1초 만에 저장하세요.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={onOpenShareModal}
                className="flex-1 sm:flex-initial px-3.5 py-2 bg-white text-indigo-700 font-black rounded-xl text-xs hover:bg-indigo-50 transition whitespace-nowrap flex items-center justify-center gap-1"
              >
                <Share2 size={13} /> 정산 카드
              </button>
              <button
                type="button"
                onClick={onShareToCommunity}
                className="flex-1 sm:flex-initial px-3 py-2 bg-indigo-950/40 text-white border border-white/25 font-bold rounded-xl text-xs hover:bg-indigo-950/60 transition whitespace-nowrap"
              >
                커뮤니티 자랑
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 모바일 전용: 하단 고정 엄지 빠른 기록 바 */}
      <div className="sm:hidden fixed bottom-3 left-3 right-3 z-40 pointer-events-none">
        <div className="pointer-events-auto grid grid-cols-4 gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-2xl shadow-xl border border-slate-200/90">
          <button
            type="button"
            onClick={() => onOpenAddModal('expense', selectedCalDate || undefined)}
            className="flex items-center justify-center gap-1 py-2.5 rounded-xl bg-rose-50 active:bg-rose-100 text-rose-700 text-[11px] font-extrabold whitespace-nowrap"
          >
            💸 지출
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('income', selectedCalDate || undefined)}
            className="flex items-center justify-center gap-1 py-2.5 rounded-xl bg-emerald-50 active:bg-emerald-100 text-emerald-700 text-[11px] font-extrabold whitespace-nowrap"
          >
            💰 부수입
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('campaign', selectedCalDate || undefined)}
            className="flex items-center justify-center gap-0.5 py-2.5 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white text-[11px] font-extrabold whitespace-nowrap"
          >
            <Plus size={13} /> 체험단
          </button>
          <button
            type="button"
            onClick={onOpenShareModal}
            className="flex items-center justify-center gap-1 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white text-[11px] font-extrabold whitespace-nowrap"
          >
            ✨ 정산
          </button>
        </div>
      </div>
    </div>
  );
}
