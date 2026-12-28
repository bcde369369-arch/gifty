'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Copy,
  ExternalLink,
  Film,
  FlaskConical,
  MapPin,
  MessageSquareText,
  Plus,
  Search,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import {
  CAMPAIGN_STATUS_OPTIONS,
  CAMPAIGN_TYPE_OPTIONS,
  CampaignStatus,
  CampaignType,
  GUIDELINE_PRESETS,
  buildGoogleCalendarUrl,
  buildNaverMapUrl,
  downloadScheduleIcs,
  toDateInputString,
} from '@/lib/campaignParser';
import ReservationMessageModal from '@/components/ReservationMessageModal';

export interface ManagerScheduleItem {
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
  status?: CampaignStatus;
  campaignType?: CampaignType;
  location?: string;
  keywords?: string;
  guidelines?: string[];
  completedGuidelines?: string[];
  memo?: string;
  reviewUrl?: string;
  entryType?: 'campaign' | 'expense' | 'income';
  category?: string;
}

interface ScheduleManagerViewProps {
  schedules: ManagerScheduleItem[];
  currentMonth: Date;
  onChangeMonth: (date: Date) => void;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onOpenAddModal: (type?: 'campaign' | 'expense' | 'income', presetDate?: string) => void;
  onOpenAutoImport: () => void;
  onEdit: (schedule: ManagerScheduleItem) => void;
  onDelete: (schedule: ManagerScheduleItem) => void;
  onChangeStatus: (id: string, nextStatus: CampaignStatus) => void;
  onToggleGuidelineCheck: (scheduleId: string, guidelineId: string) => void;
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

export function getEffectiveStatus(s: ManagerScheduleItem): CampaignStatus {
  if (s.isCompleted || s.status === 'completed') return 'completed';
  if (s.status && ['pending', 'scheduled', 'visited', 'completed'].includes(s.status)) {
    return s.status;
  }
  const todayStr = toDateInputString(new Date());
  if (s.visitDate) {
    return s.visitDate < todayStr ? 'visited' : 'scheduled';
  }
  return 'pending';
}

function getShortCampaignLabel(title: string): string {
  const withoutBracket = title.replace(/^\[[^\]]+\]\s*/, '').trim();
  const base = withoutBracket.length >= 2 ? withoutBracket : title.trim();
  return base.length > 8 ? `${base.slice(0, 8)}..` : base;
}

function getDaysFromToday(dateStr?: string): number | null {
  if (!dateStr) return null;
  const todayStr = toDateInputString(new Date());
  const t1 = new Date(`${todayStr}T00:00:00`).getTime();
  const t2 = new Date(`${dateStr}T00:00:00`).getTime();
  if (isNaN(t2)) return null;
  return Math.round((t2 - t1) / 86400000);
}

function getDDayInfo(deadlineDate: string, isCompleted?: boolean) {
  if (isCompleted) {
    return {
      label: '리뷰완료',
      shortLabel: '완료',
      style: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
      daysLeft: 999,
    };
  }
  const daysLeft = getDaysFromToday(deadlineDate);
  if (daysLeft === null) {
    return {
      label: '일정확인',
      shortLabel: '확인',
      style: 'bg-slate-100 text-slate-600 border border-slate-200',
      daysLeft: 99,
    };
  }
  if (daysLeft < 0) {
    return {
      label: `마감지남 D+${Math.abs(daysLeft)}`,
      shortLabel: `D+${Math.abs(daysLeft)}`,
      style: 'bg-red-600 text-white shadow-sm',
      daysLeft,
    };
  }
  if (daysLeft === 0) {
    return {
      label: '오늘 마감!',
      shortLabel: 'D-DAY',
      style: 'bg-rose-600 text-white shadow-sm animate-pulse',
      daysLeft: 0,
    };
  }
  if (daysLeft <= 3) {
    return {
      label: `D-${daysLeft} 마감임박`,
      shortLabel: `D-${daysLeft}`,
      style: 'bg-rose-100 text-rose-700 border border-rose-200',
      daysLeft,
    };
  }
  return {
    label: `D-${daysLeft}`,
    shortLabel: `D-${daysLeft}`,
    style: 'bg-slate-100 text-slate-600 border border-slate-200',
    daysLeft,
  };
}

function getCampaignTypeMeta(type?: CampaignType) {
  return CAMPAIGN_TYPE_OPTIONS.find((t) => t.id === (type || 'visit')) || CAMPAIGN_TYPE_OPTIONS[0];
}

function getStatusMeta(status: CampaignStatus) {
  return CAMPAIGN_STATUS_OPTIONS.find((st) => st.id === status) || CAMPAIGN_STATUS_OPTIONS[1];
}

function formatDateString(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 발행 전 SEO 점검(블로그 연구소)으로 필수 키워드를 넘겨주는 링크 */
function buildSeoCheckHref(keywords?: string): string {
  const base = '/blog-lab?tab=naver&sub=prepublish';
  const firstKeyword = (keywords || '')
    .split(/[,#\n]/)
    .map((k) => k.trim())
    .find(Boolean);
  return firstKeyword ? `${base}&keyword=${encodeURIComponent(firstKeyword)}` : base;
}

export default function ScheduleManagerView({
  schedules,
  currentMonth,
  onChangeMonth,
  selectedDate,
  onSelectDate,
  onOpenAddModal,
  onOpenAutoImport,
  onEdit,
  onDelete,
  onChangeStatus,
  onToggleGuidelineCheck,
}: ScheduleManagerViewProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'board' | 'week'>('calendar');
  const [actionFilter, setActionFilter] = useState<'all' | 'urgent' | 'upcoming_visit' | 'review_waiting' | 'pending_booking'>('all');
  const [calendarFilter, setCalendarFilter] = useState<'all' | 'uncompleted' | 'deadline'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CampaignType>('all');
  const [platformFilter, setPlatformFilter] = useState('');
  const [sortBy, setSortBy] = useState<'deadline' | 'visit' | 'benefit'>('deadline');
  const [showLedgerOnCalendar, setShowLedgerOnCalendar] = useState(false);
  const [hoveredScheduleId, setHoveredScheduleId] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [copiedKeywordId, setCopiedKeywordId] = useState<string | null>(null);
  const [calendarMenuId, setCalendarMenuId] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [mobileCalendarCollapsed, setMobileCalendarCollapsed] = useState(false);
  const [reservationTarget, setReservationTarget] = useState<ManagerScheduleItem | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);

  // 모바일에서도 새로 개편된 컴팩트 도트 달력 + 하단 즉시 일정 리스트가 기본으로 깔끔하게 보이도록 유지

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const days = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const list: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) list.push(null);
    for (let i = 1; i <= daysInMonth; i++) list.push(new Date(year, month, i));
    return list;
  }, [year, month]);

  const campaignOnlySchedules = useMemo(
    () => schedules.filter((s) => (s.entryType || 'campaign') === 'campaign'),
    [schedules]
  );

  // 오늘의 매니저 브리핑 4대 지표
  const urgentSchedules = useMemo(
    () =>
      campaignOnlySchedules
        .filter((s) => {
          if (getEffectiveStatus(s) === 'completed') return false;
          return getDDayInfo(s.deadlineDate, false).daysLeft <= 3;
        })
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate)),
    [campaignOnlySchedules]
  );

  const upcomingVisitSchedules = useMemo(
    () =>
      campaignOnlySchedules
        .filter((s) => {
          if (getEffectiveStatus(s) === 'completed') return false;
          const diff = getDaysFromToday(s.visitDate);
          return diff !== null && diff >= 0 && diff <= 1;
        })
        .sort((a, b) => `${a.visitDate} ${a.visitTime || ''}`.localeCompare(`${b.visitDate} ${b.visitTime || ''}`)),
    [campaignOnlySchedules]
  );

  const reviewWaitingSchedules = useMemo(
    () =>
      campaignOnlySchedules
        .filter((s) => getEffectiveStatus(s) === 'visited')
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate)),
    [campaignOnlySchedules]
  );

  const pendingBookingSchedules = useMemo(
    () =>
      campaignOnlySchedules
        .filter((s) => getEffectiveStatus(s) === 'pending')
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate)),
    [campaignOnlySchedules]
  );

  const availablePlatforms = useMemo(
    () =>
      Array.from(
        new Set(campaignOnlySchedules.map((s) => s.platform?.trim()).filter(Boolean) as string[])
      ),
    [campaignOnlySchedules]
  );

  // 필터 적용 공통 리스트
  const baseFilteredSchedules = useMemo(() => {
    const hasCampaignOnlyFilter =
      actionFilter !== 'all' ||
      typeFilter !== 'all' ||
      Boolean(platformFilter) ||
      viewMode === 'board' ||
      calendarFilter === 'uncompleted' ||
      calendarFilter === 'deadline';

    return schedules.filter((s) => {
      const isCampaign = (s.entryType || 'campaign') === 'campaign';
      if (!isCampaign && (!showLedgerOnCalendar || hasCampaignOnlyFilter)) {
        return false;
      }

      if (calendarFilter === 'uncompleted' && isCampaign && getEffectiveStatus(s) === 'completed') {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = [s.title, s.platform, s.location, s.keywords, s.memo]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (isCampaign) {
        if (typeFilter !== 'all' && (s.campaignType || 'visit') !== typeFilter) return false;
        if (platformFilter && (s.platform?.trim() || '') !== platformFilter) return false;

        if (actionFilter === 'urgent') {
          if (getEffectiveStatus(s) === 'completed') return false;
          if (getDDayInfo(s.deadlineDate, false).daysLeft > 3) return false;
        } else if (actionFilter === 'upcoming_visit') {
          if (getEffectiveStatus(s) === 'completed') return false;
          const diff = getDaysFromToday(s.visitDate);
          if (diff === null || diff < 0 || diff > 1) return false;
        } else if (actionFilter === 'review_waiting') {
          if (getEffectiveStatus(s) !== 'visited') return false;
        } else if (actionFilter === 'pending_booking') {
          if (getEffectiveStatus(s) !== 'pending') return false;
        }
      }

      return true;
    });
  }, [
    schedules,
    actionFilter,
    typeFilter,
    platformFilter,
    viewMode,
    calendarFilter,
    showLedgerOnCalendar,
    searchQuery,
  ]);

  const listSchedules = useMemo(() => {
    const scoped = selectedDate
      ? baseFilteredSchedules.filter((s) =>
          calendarFilter === 'deadline'
            ? s.deadlineDate === selectedDate
            : s.visitDate === selectedDate || s.deadlineDate === selectedDate
        )
      : baseFilteredSchedules;

    return [...scoped].sort((a, b) => {
      const aDone = (a.entryType || 'campaign') === 'campaign' ? getEffectiveStatus(a) === 'completed' : true;
      const bDone = (b.entryType || 'campaign') === 'campaign' ? getEffectiveStatus(b) === 'completed' : true;
      if (aDone !== bDone) return aDone ? 1 : -1;

      if (sortBy === 'visit') {
        const av = `${a.visitDate || '9999-99-99'} ${a.visitTime || '99:99'}`;
        const bv = `${b.visitDate || '9999-99-99'} ${b.visitTime || '99:99'}`;
        return av.localeCompare(bv);
      }
      if (sortBy === 'benefit') {
        const aVal = (a.benefitAmount || 0) + (a.cashAmount || 0);
        const bVal = (b.benefitAmount || 0) + (b.cashAmount || 0);
        return bVal - aVal;
      }
      return a.deadlineDate.localeCompare(b.deadlineDate);
    });
  }, [baseFilteredSchedules, selectedDate, calendarFilter, sortBy]);

  // 주간 7일 타임라인 날짜 배열
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + weekOffset * 7 + idx);
      return d;
    });
  }, [weekOffset]);

  // 칸반 보드용 4단계 그룹
  const kanbanColumns = useMemo(() => {
    const campaigns = baseFilteredSchedules.filter((s) => (s.entryType || 'campaign') === 'campaign');
    return CAMPAIGN_STATUS_OPTIONS.map((col) => ({
      ...col,
      items: campaigns
        .filter((s) => getEffectiveStatus(s) === col.id)
        .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate)),
    }));
  }, [baseFilteredSchedules]);

  const activeFilterCount =
    (actionFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (platformFilter ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (selectedDate ? 1 : 0);

  const resetAllFilters = () => {
    setActionFilter('all');
    setTypeFilter('all');
    setPlatformFilter('');
    setSearchQuery('');
    setCalendarFilter('all');
    onSelectDate('');
  };

  const handleCopyKeywords = (id: string, keywords: string) => {
    navigator.clipboard
      .writeText(keywords)
      .then(() => {
        setCopiedKeywordId(id);
        setTimeout(() => setCopiedKeywordId((prev) => (prev === id ? null : prev)), 2000);
      })
      .catch(() => {});
  };

  const todayStr = formatDateString(new Date());

  // 모바일 1주 접기(주간 스트립) 모드에서 보여줄 7일 행 계산
  const visibleCalendarDays = useMemo(() => {
    if (!mobileCalendarCollapsed) return days;
    const anchorStr = selectedDate || todayStr;
    const anchorIdx = days.findIndex((d) => d && formatDateString(d) === anchorStr);
    const targetIdx = anchorIdx >= 0 ? anchorIdx : days.findIndex((d) => d !== null);
    if (targetIdx < 0) return days.slice(0, 7);
    const rowStart = Math.floor(targetIdx / 7) * 7;
    return days.slice(rowStart, rowStart + 7);
  }, [days, mobileCalendarCollapsed, selectedDate, todayStr]);

  const handleCalendarTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleCalendarTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 48) return;
    if (deltaX < 0) {
      onChangeMonth(new Date(year, month + 1, 1));
    } else {
      onChangeMonth(new Date(year, month - 1, 1));
    }
  };

  return (
    <div className="animate-in fade-in duration-300 space-y-3.5 sm:space-y-5 pb-20 sm:pb-0">
      {/* 1. 상단 타이틀 + 3모드 뷰 전환 + 등록 버튼(데스크톱) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <h2 className="text-base sm:text-xl font-extrabold text-slate-800 flex items-center gap-1.5">
            <span>📋 내 일정</span>
          </h2>
          {/* 3가지 보기 모드 전환 */}
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-[11px] sm:text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                viewMode === 'calendar'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <CalendarIcon size={13} /> 월간 달력
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('board');
                onSelectDate('');
              }}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Columns3 size={13} /> 진행 보드
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('week');
                onSelectDate('');
              }}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all whitespace-nowrap ${
                viewMode === 'week'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <CalendarDays size={13} /> 주간 집중
            </button>
          </div>
        </div>

        <div className="hidden sm:flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAutoImport}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs sm:text-sm font-extrabold px-3.5 py-2 rounded-xl shadow-sm transition active:scale-95"
          >
            <Zap size={15} /> 당첨톡 1초 자동등록
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('campaign')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1 bg-indigo-600 text-white text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl hover:bg-indigo-700 transition active:scale-95 shadow-sm"
          >
            <Plus size={16} /> 직접 추가
          </button>
        </div>
      </div>

      {/* 2. 오늘의 매니저 브리핑 (4종 클릭형 액션 카드 - 모바일 4열 초슬림 요약) */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={() => {
            setActionFilter(actionFilter === 'urgent' ? 'all' : 'urgent');
            onSelectDate('');
          }}
          className={`p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center sm:text-left transition-all active:scale-[0.98] ${
            actionFilter === 'urgent'
              ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-200'
              : urgentSchedules.length > 0
              ? 'bg-rose-50/90 hover:bg-rose-100/80 border-rose-200 text-rose-900'
              : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80 text-slate-600'
          }`}
        >
          <div className="flex items-center justify-center sm:justify-between mb-0.5 sm:mb-1">
            <span className="text-[10px] sm:text-[11px] font-extrabold opacity-90 truncate">🚨 긴급마감</span>
            {urgentSchedules.length > 0 && actionFilter !== 'urgent' && (
              <span className="hidden sm:inline-block w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-0.5 sm:gap-1.5">
            <span className="text-lg sm:text-2xl font-black leading-tight">{urgentSchedules.length}</span>
            <span className="text-[10px] sm:text-xs font-bold opacity-80">건</span>
          </div>
          <p className="hidden sm:block text-[10px] font-semibold mt-0.5 opacity-75 truncate">
            {urgentSchedules.length > 0
              ? `최우선: ${getShortCampaignLabel(urgentSchedules[0].title)}`
              : '마감 임박 건 없음 👍'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActionFilter(actionFilter === 'upcoming_visit' ? 'all' : 'upcoming_visit');
            onSelectDate('');
          }}
          className={`p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center sm:text-left transition-all active:scale-[0.98] ${
            actionFilter === 'upcoming_visit'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200'
              : upcomingVisitSchedules.length > 0
              ? 'bg-indigo-50/80 hover:bg-indigo-100/70 border-indigo-200 text-indigo-950'
              : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80 text-slate-600'
          }`}
        >
          <div className="flex items-center justify-center sm:justify-between mb-0.5 sm:mb-1">
            <span className="text-[10px] sm:text-[11px] font-extrabold opacity-90 truncate">📍 오늘·내일</span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-0.5 sm:gap-1.5">
            <span className="text-lg sm:text-2xl font-black leading-tight">{upcomingVisitSchedules.length}</span>
            <span className="text-[10px] sm:text-xs font-bold opacity-80">건</span>
          </div>
          <p className="hidden sm:block text-[10px] font-semibold mt-0.5 opacity-75 truncate">
            {upcomingVisitSchedules.length > 0
              ? `${upcomingVisitSchedules[0].visitTime ? `${upcomingVisitSchedules[0].visitTime} ` : ''}${getShortCampaignLabel(upcomingVisitSchedules[0].title)}`
              : '오늘·내일 예정 일정 없음'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActionFilter(actionFilter === 'review_waiting' ? 'all' : 'review_waiting');
            onSelectDate('');
          }}
          className={`p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center sm:text-left transition-all active:scale-[0.98] ${
            actionFilter === 'review_waiting'
              ? 'bg-amber-500 text-white border-amber-500 shadow-md ring-2 ring-amber-200'
              : reviewWaitingSchedules.length > 0
              ? 'bg-amber-50/90 hover:bg-amber-100/80 border-amber-200 text-amber-950'
              : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80 text-slate-600'
          }`}
        >
          <div className="flex items-center justify-center sm:justify-between mb-0.5 sm:mb-1">
            <span className="text-[10px] sm:text-[11px] font-extrabold opacity-90 truncate">✍️ 리뷰대기</span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-0.5 sm:gap-1.5">
            <span className="text-lg sm:text-2xl font-black leading-tight">{reviewWaitingSchedules.length}</span>
            <span className="text-[10px] sm:text-xs font-bold opacity-80">건</span>
          </div>
          <p className="hidden sm:block text-[10px] font-semibold mt-0.5 opacity-75 truncate">
            {reviewWaitingSchedules.length > 0
              ? '방문·수령 끝! 글 발행만 남았어요'
              : '밀린 리뷰가 없어요 ✨'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActionFilter(actionFilter === 'pending_booking' ? 'all' : 'pending_booking');
            onSelectDate('');
          }}
          className={`p-2 sm:p-3.5 rounded-xl sm:rounded-2xl border text-center sm:text-left transition-all active:scale-[0.98] ${
            actionFilter === 'pending_booking'
              ? 'bg-violet-600 text-white border-violet-600 shadow-md ring-2 ring-violet-200'
              : pendingBookingSchedules.length > 0
              ? 'bg-violet-50/90 hover:bg-violet-100/80 border-violet-200 text-violet-950'
              : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80 text-slate-600'
          }`}
        >
          <div className="flex items-center justify-center sm:justify-between mb-0.5 sm:mb-1">
            <span className="text-[10px] sm:text-[11px] font-extrabold opacity-90 truncate">📞 예약전</span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-0.5 sm:gap-1.5">
            <span className="text-lg sm:text-2xl font-black leading-tight">{pendingBookingSchedules.length}</span>
            <span className="text-[10px] sm:text-xs font-bold opacity-80">건</span>
          </div>
          <p className="hidden sm:block text-[10px] font-semibold mt-0.5 opacity-75 truncate">
            {pendingBookingSchedules.length > 0
              ? '예약 확정 후 일정을 잡아주세요'
              : '미확정 예약 건 없음'}
          </p>
        </button>
      </div>

      {/* 🚨 긴급 마감 바로가기 칩 바 (지각 D+N 포함 / 모바일은 브리핑 카드로 대체) */}
      {urgentSchedules.length > 0 && (
        <div className="hidden sm:flex bg-rose-50/80 border border-rose-200 rounded-2xl px-3.5 py-2.5 flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-rose-900">
            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black shrink-0">
              긴급 {urgentSchedules.length}건
            </span>
            <span>노쇼·지각 주의! 클릭하면 바로 편집하거나 상태를 완료할 수 있어요.</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {urgentSchedules.slice(0, 4).map((urg) => {
              const dInfo = getDDayInfo(urg.deadlineDate, false);
              return (
                <button
                  key={urg.id}
                  type="button"
                  onClick={() => onEdit(urg)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-extrabold shadow-2xs transition"
                >
                  <span className={dInfo.daysLeft < 0 ? 'text-red-600 font-black' : 'text-rose-600'}>
                    {dInfo.shortLabel}
                  </span>
                  <span>{getShortCampaignLabel(urg.title)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 스마트 검색 & 필터 툴바 (모바일은 기본 접힘) */}
      <button
        type="button"
        onClick={() => setShowMobileFilters((v) => !v)}
        className="sm:hidden w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs font-extrabold text-slate-700"
      >
        <span className="flex items-center gap-1.5">
          <Search size={14} className="text-slate-400" />
          검색 · 필터 · 정렬
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
              {activeFilterCount}
            </span>
          )}
        </span>
        <span className="text-slate-400">{showMobileFilters ? '접기 ▲' : '펼치기 ▼'}</span>
      </button>
      <div
        className={`${
          showMobileFilters ? 'flex' : 'hidden'
        } sm:flex bg-slate-50 border border-slate-200/80 rounded-2xl p-3 flex-col gap-2.5`}
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* 검색창 */}
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="업체명, 플랫폼, 지역, 필수 키워드 검색..."
              className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* 플랫폼 & 정렬 드롭다운 */}
          <div className="flex items-center gap-1.5 shrink-0">
            {availablePlatforms.length > 0 && (
              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
              >
                <option value="">전체 플랫폼</option>
                {availablePlatforms.map((plat) => (
                  <option key={plat} value={plat}>
                    {plat}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'deadline' | 'visit' | 'benefit')}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
            >
              <option value="deadline">정렬: 마감 임박순</option>
              <option value="visit">정렬: 방문/수령일순</option>
              <option value="benefit">정렬: 혜택 높은순</option>
            </select>
          </div>
        </div>

        {/* 캠페인 유형 필터 칩 + 가계부 표시 토글 + 필터 초기화 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                typeFilter === 'all'
                  ? 'bg-slate-800 text-white shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              전체 유형
            </button>
            {CAMPAIGN_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(typeFilter === opt.id ? 'all' : opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                  typeFilter === opt.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {viewMode === 'calendar' && (
              <button
                type="button"
                onClick={() => setShowLedgerOnCalendar(!showLedgerOnCalendar)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                  showLedgerOnCalendar
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-500 border-slate-200 hover:text-slate-700'
                }`}
                title="기본값은 체험단 일정만 깔끔하게 보여줍니다"
              >
                💸 가계부 함께보기 {showLedgerOnCalendar ? 'ON' : 'OFF'}
              </button>
            )}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition"
              >
                필터 초기화 ({activeFilterCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* VIEW 1: 월간 캘린더 뷰 (모바일: 컴팩트 도트 달력 + 주간접기 + 스와이프 / 데스크톱: 풀 칩) */}
      {/* ================================================================ */}
      {viewMode === 'calendar' && (
        <div
          onTouchStart={handleCalendarTouchStart}
          onTouchEnd={handleCalendarTouchEnd}
          className="bg-white sm:bg-slate-50 p-2 sm:p-5 rounded-2xl border border-slate-200/70 sm:border-slate-100 select-none"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-4 px-0.5 sm:px-1">
            <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeMonth(new Date(year, month - 1, 1))}
                  className="p-1.5 sm:p-2 hover:bg-slate-200 rounded-xl text-slate-600 transition active:scale-95"
                  aria-label="이전 달"
                >
                  <ChevronLeft size={18} />
                </button>
                <h3 className="font-extrabold text-base sm:text-xl text-slate-800 min-w-[96px] sm:min-w-[110px] text-center">
                  {year}년 {month + 1}월
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeMonth(new Date(year, month + 1, 1))}
                  className="p-1.5 sm:p-2 hover:bg-slate-200 rounded-xl text-slate-600 transition active:scale-95"
                  aria-label="다음 달"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  onChangeMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  onSelectDate(formatDateString(now));
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-50 sm:bg-white border border-slate-200 hover:border-indigo-300 text-[11px] sm:text-xs font-bold text-slate-600 hover:text-indigo-600 shadow-2xs"
              >
                오늘
              </button>
            </div>

            {/* 보기 필터 & 색상 범례 */}
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <div className="hidden lg:flex items-center gap-2.5 text-[11px] font-bold text-slate-500 mr-1">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> 방문/수령
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> 마감일
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> 완료
                </span>
              </div>

              <div className="inline-flex bg-slate-100/80 sm:bg-white p-0.5 sm:p-1 rounded-xl border border-slate-200/80 shadow-2xs text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setCalendarFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    calendarFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  전체
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarFilter('uncompleted')}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    calendarFilter === 'uncompleted' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  미완료만
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarFilter('deadline')}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    calendarFilter === 'deadline' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  마감일만
                </button>
              </div>

              {/* 모바일 초슬림 점 범례 */}
              <div className="flex lg:hidden items-center gap-2 text-[10px] font-bold text-slate-500">
                <span className="flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block" />방문
                </span>
                <span className="flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />마감
                </span>
                <span className="flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />완료
                </span>
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-2 px-1">
            <span>💡 배지에 마우스를 올리면 같은 체험단의 방문일 ↔ 마감일이 함께 강조됩니다.</span>
          </div>

          {/* 요일 헤더 */}
          <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5 text-center text-[11px] sm:text-xs font-extrabold text-slate-400 mb-1 sm:mb-1.5">
            <div className="text-red-400">일</div>
            <div>월</div>
            <div>화</div>
            <div>수</div>
            <div>목</div>
            <div>금</div>
            <div className="text-blue-400">토</div>
          </div>

          {/* 달력 그리드 (모바일: 컴팩트 도트 셀 / 데스크톱: 텍스트 칩 셀) */}
          <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
            {visibleCalendarDays.map((d, i) => {
              if (!d) {
                return (
                  <div
                    key={i}
                    className="min-h-[46px] sm:min-h-[104px] rounded-xl bg-transparent sm:bg-slate-100/40 border border-transparent"
                  />
                );
              }
              const dateStr = formatDateString(d);
              const isSelected = selectedDate === dateStr;
              const isToday = todayStr === dateStr;
              const dayOfWeek = d.getDay();

              const dayEvents: {
                id: string;
                scheduleId: string;
                type: 'visit' | 'deadline' | 'expense' | 'income';
                priority: number;
                title: string;
                visitTime?: string;
                campaignType?: CampaignType;
                isCompleted?: boolean;
                amount?: number;
                rawSchedule: ManagerScheduleItem;
              }[] = [];

              baseFilteredSchedules.forEach((s) => {
                if (s.entryType === 'expense') {
                  if (calendarFilter !== 'deadline' && (s.visitDate === dateStr || s.deadlineDate === dateStr)) {
                    dayEvents.push({
                      id: `${s.id}_e`,
                      scheduleId: s.id,
                      type: 'expense',
                      priority: 4,
                      title: s.title,
                      amount: s.extraExpense,
                      isCompleted: true,
                      rawSchedule: s,
                    });
                  }
                } else if (s.entryType === 'income') {
                  if (calendarFilter !== 'deadline' && (s.visitDate === dateStr || s.deadlineDate === dateStr)) {
                    dayEvents.push({
                      id: `${s.id}_i`,
                      scheduleId: s.id,
                      type: 'income',
                      priority: 4,
                      title: s.title,
                      amount: s.cashAmount,
                      isCompleted: true,
                      rawSchedule: s,
                    });
                  }
                } else {
                  const done = getEffectiveStatus(s) === 'completed';
                  if (s.deadlineDate === dateStr) {
                    dayEvents.push({
                      id: `${s.id}_d`,
                      scheduleId: s.id,
                      type: 'deadline',
                      priority: done ? 3 : 1,
                      title: s.title,
                      campaignType: s.campaignType,
                      isCompleted: done,
                      rawSchedule: s,
                    });
                  }
                  if (calendarFilter !== 'deadline' && s.visitDate === dateStr) {
                    dayEvents.push({
                      id: `${s.id}_v`,
                      scheduleId: s.id,
                      type: 'visit',
                      priority: done ? 3 : 2,
                      title: s.title,
                      visitTime: s.visitTime,
                      campaignType: s.campaignType,
                      isCompleted: done,
                      rawSchedule: s,
                    });
                  }
                }
              });

              // 우선순위 정렬: 미완료 마감 > 미완료 방문 > 완료 > 가계부
              dayEvents.sort((a, b) => a.priority - b.priority);

              const maxVisible = 3;
              const visibleEvents = dayEvents.slice(0, maxVisible);
              const hiddenCount = dayEvents.length - visibleEvents.length;
              const hasHoveredMatch = hoveredScheduleId && dayEvents.some((ev) => ev.scheduleId === hoveredScheduleId);

              return (
                <div
                  key={i}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectDate(isSelected ? '' : dateStr)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectDate(isSelected ? '' : dateStr);
                    }
                  }}
                  className={`group/cell min-h-[46px] sm:min-h-[104px] py-1 px-0.5 sm:p-1.5 flex flex-col items-center sm:items-stretch justify-start rounded-xl transition-all text-center sm:text-left border cursor-pointer select-none ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200'
                      : hasHoveredMatch
                      ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200 shadow-sm'
                      : isToday
                      ? 'bg-indigo-50/80 border-indigo-300 hover:border-indigo-400'
                      : dayEvents.length > 0
                      ? 'bg-slate-50/70 sm:bg-white border-slate-200/70 sm:border-slate-200/90 hover:border-indigo-300 sm:shadow-2xs'
                      : 'bg-transparent sm:bg-white/60 border-transparent sm:border-slate-100 hover:bg-slate-50 sm:hover:bg-white sm:hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-center sm:justify-between w-full mb-1">
                    <span
                      className={`text-xs font-extrabold leading-none w-6 h-6 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:px-1 sm:py-0.5 rounded-full sm:rounded-md ${
                        isSelected
                          ? 'text-white'
                          : isToday
                          ? 'bg-indigo-600 text-white'
                          : dayOfWeek === 0
                          ? 'text-red-500'
                          : dayOfWeek === 6
                          ? 'text-blue-500'
                          : 'text-slate-700'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    <div className="hidden sm:flex items-center gap-0.5">
                      {hiddenCount > 0 && (
                        <span
                          className={`text-[9px] font-black px-1 rounded ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          +{hiddenCount}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAddModal('campaign', dateStr);
                        }}
                        className={`inline-flex items-center justify-center w-4 h-4 rounded opacity-0 group-hover/cell:opacity-100 transition ${
                          isSelected
                            ? 'bg-white/25 text-white hover:bg-white/40'
                            : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                        }`}
                        title={`${dateStr} 일정 추가`}
                      >
                        <Plus size={10} />
                      </button>
                    </div>
                  </div>

                  {/* 모바일 전용: 잘리는 글자 칩 대신 깔끔한 컬러 도트 표시 */}
                  {dayEvents.length > 0 && (
                    <div className="flex sm:hidden items-center justify-center gap-1 flex-wrap mt-0.5 px-0.5">
                      {dayEvents.slice(0, 4).map((ev) => {
                        const dotColor = isSelected
                          ? ev.type === 'deadline' && !ev.isCompleted
                            ? 'bg-rose-200'
                            : ev.isCompleted
                            ? 'bg-emerald-200'
                            : 'bg-white'
                          : ev.type === 'expense'
                          ? 'bg-rose-400'
                          : ev.type === 'income'
                          ? 'bg-emerald-400'
                          : ev.isCompleted
                          ? 'bg-emerald-500'
                          : ev.type === 'deadline'
                          ? 'bg-rose-500'
                          : 'bg-indigo-500';
                        return <span key={ev.id} className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />;
                      })}
                      {dayEvents.length > 4 && (
                        <span className={`text-[8px] font-black leading-none ${isSelected ? 'text-white/90' : 'text-slate-500'}`}>
                          +{dayEvents.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 데스크톱 전용: 텍스트 칩 표시 */}
                  <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden">
                    {visibleEvents.map((ev) => {
                      const shortName = getShortCampaignLabel(ev.title);
                      const isLinkedHover = hoveredScheduleId === ev.scheduleId;
                      let badgeClass = '';
                      let iconPrefix = '';

                      if (ev.type === 'expense') {
                        iconPrefix = '💸';
                        badgeClass = isSelected
                          ? 'bg-rose-400/30 text-white'
                          : 'bg-rose-50 text-rose-700 border border-rose-200/70 hover:bg-rose-100';
                      } else if (ev.type === 'income') {
                        iconPrefix = '💰';
                        badgeClass = isSelected
                          ? 'bg-emerald-400/30 text-white'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 hover:bg-emerald-100';
                      } else if (ev.isCompleted) {
                        iconPrefix = '✔';
                        badgeClass = isSelected
                          ? 'bg-emerald-400/30 text-white'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 line-through opacity-75 hover:bg-emerald-100';
                      } else if (ev.type === 'deadline') {
                        iconPrefix = '⏰';
                        badgeClass = isSelected
                          ? 'bg-rose-400/40 text-white'
                          : isLinkedHover
                          ? 'bg-rose-600 text-white border border-rose-600 shadow-xs'
                          : 'bg-rose-50 text-rose-700 border border-rose-200/80 hover:bg-rose-100';
                      } else {
                        iconPrefix = ev.campaignType === 'delivery' ? '📦' : ev.campaignType === 'press' ? '✍️' : ev.campaignType === 'sns' ? '📸' : '📍';
                        badgeClass = isSelected
                          ? 'bg-white/20 text-white'
                          : isLinkedHover
                          ? 'bg-indigo-600 text-white border border-indigo-600 shadow-xs'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 hover:bg-indigo-100';
                      }

                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onMouseEnter={() => setHoveredScheduleId(ev.scheduleId)}
                          onMouseLeave={() => setHoveredScheduleId(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(ev.rawSchedule);
                          }}
                          className={`w-full px-1 py-0.5 rounded text-[10px] font-extrabold truncate leading-tight text-left transition active:scale-95 ${badgeClass}`}
                          title={`${
                            ev.type === 'expense'
                              ? `[지출 -${ev.amount?.toLocaleString()}원]`
                              : ev.type === 'income'
                              ? `[부수입 +${ev.amount?.toLocaleString()}원]`
                              : ev.type === 'deadline'
                              ? '[마감]'
                              : `[방문/수령${ev.visitTime ? ` ${ev.visitTime}` : ''}]`
                          } ${ev.title} (방문 ${ev.rawSchedule.visitDate || '-'} → 마감 ${ev.rawSchedule.deadlineDate})`}
                        >
                          <span className="mr-0.5">{iconPrefix}</span>
                          {ev.type === 'expense'
                            ? `-${ev.amount?.toLocaleString()}원`
                            : ev.type === 'income'
                            ? `+${ev.amount?.toLocaleString()}원`
                            : ev.type === 'visit' && ev.visitTime
                            ? `${ev.visitTime} ${shortName}`
                            : shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 모바일 전용: 월간 ↔ 1주 접기/펼치기 핸들 + 스와이프 힌트 */}
          <div className="sm:hidden flex items-center justify-between mt-2 pt-2 border-t border-slate-100 px-1">
            <span className="text-[10px] text-slate-400 font-semibold">
              ← 좌우 스와이프로 월 이동
            </span>
            <button
              type="button"
              onClick={() => setMobileCalendarCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[10px] font-extrabold text-slate-600 transition active:scale-95"
            >
              {mobileCalendarCollapsed ? '월간 전체 펼치기 ▼' : '이번 주만 보기 ▲'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 2: 4단계 진행 보드 (칸반 파이프라인 뷰) */}
      {/* ================================================================ */}
      {viewMode === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {kanbanColumns.map((col) => (
            <div
              key={col.id}
              className={`rounded-2xl border p-3 flex flex-col gap-2.5 min-h-[260px] ${col.columnStyle}`}
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black text-slate-800">{col.label}</span>
                <span className="px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200 text-[11px] font-black shadow-2xs">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-[11px] text-slate-400 font-semibold border border-dashed border-slate-200/80 rounded-xl bg-white/50">
                  <span>해당 단계 일정 없음</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {col.items.map((item) => {
                    const isDone = col.id === 'completed';
                    const dDay = getDDayInfo(item.deadlineDate, isDone);
                    const typeMeta = getCampaignTypeMeta(item.campaignType);
                    const totalGuides = item.guidelines?.length || 0;
                    const doneGuides = (item.completedGuidelines || []).filter((g) =>
                      (item.guidelines || []).includes(g)
                    ).length;

                    return (
                      <div
                        key={item.id}
                        className={`bg-white rounded-xl p-3 border shadow-2xs transition hover:shadow-sm ${
                          isDone ? 'border-slate-200/70 opacity-80' : 'border-slate-200/90 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${dDay.style}`}>
                            {dDay.shortLabel}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${typeMeta.badgeStyle}`}>
                              {typeMeta.icon} {typeMeta.shortLabel}
                            </span>
                            {item.platform && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 truncate max-w-[68px]">
                                {item.platform}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          className={`text-left text-xs font-extrabold leading-snug mb-2 block w-full hover:text-indigo-600 transition ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {item.title}
                        </button>

                        <div className="space-y-1 text-[11px] text-slate-500 font-medium mb-2.5">
                          {item.visitDate && (
                            <div className="flex items-center gap-1">
                              <span>{typeMeta.icon}</span>
                              <span>
                                {typeMeta.dateLabel}: {item.visitDate}
                                {item.visitTime ? ` ${item.visitTime}` : ''}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <span>⏰</span>
                            <span>마감: {item.deadlineDate}</span>
                          </div>
                          {((item.benefitAmount || 0) > 0 || (item.cashAmount || 0) > 0) && (
                            <div className="text-emerald-700 font-extrabold">
                              💰 +{((item.benefitAmount || 0) + (item.cashAmount || 0)).toLocaleString()}원
                            </div>
                          )}
                          {totalGuides > 0 && (
                            <div className="text-[10px] font-bold text-indigo-600">
                              ✔ 가이드 체크 {doneGuides}/{totalGuides}
                            </div>
                          )}
                        </div>

                        {/* 원클릭 다음 단계 & 빠른 액션 */}
                        <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                          {col.nextStatus ? (
                            <button
                              type="button"
                              onClick={() => onChangeStatus(item.id, col.nextStatus!)}
                              className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold transition active:scale-95"
                            >
                              {col.nextLabel}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onChangeStatus(item.id, 'visited')}
                              className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold transition"
                            >
                              되돌리기
                            </button>
                          )}

                          {(col.id === 'pending' || col.id === 'scheduled') && (
                            <button
                              type="button"
                              onClick={() => setReservationTarget(item)}
                              className="p-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 transition"
                              title="예약 문의 멘트 1초 복사"
                            >
                              <MessageSquareText size={13} />
                            </button>
                          )}

                          {(item.campaignType || 'visit') === 'visit' && (
                            <a
                              href={buildNaverMapUrl(item.title, item.location)}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition"
                              title="네이버 지도 길찾기"
                            >
                              <MapPin size={13} />
                            </a>
                          )}

                          {col.id === 'visited' && (
                            <Link
                              href={buildSeoCheckHref(item.keywords)}
                              className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition"
                              title="발행 전 SEO 점검"
                            >
                              <FlaskConical size={13} />
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 3: 이번 주 집중 (7일 타임라인 뷰 - 모바일/데스크톱 초직관) */}
      {/* ================================================================ */}
      {viewMode === 'week' && (
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
                🗓️ 7일 집중 타임라인 ({formatDateString(weekDays[0]).slice(5)} ~ {formatDateString(weekDays[6]).slice(5)})
              </h3>
              <p className="text-[11px] text-slate-500">날짜별로 오늘 가야 할 곳과 마감해야 할 리뷰를 한눈에 확인하세요.</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600"
              >
                ← 이전 7일
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-xs font-extrabold text-indigo-700"
              >
                오늘부터
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600"
              >
                다음 7일 →
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {weekDays.map((d) => {
              const dateStr = formatDateString(d);
              const isToday = dateStr === todayStr;
              const dow = d.getDay();
              const dayItems = baseFilteredSchedules
                .filter((s) => (s.entryType || 'campaign') === 'campaign' && (s.visitDate === dateStr || s.deadlineDate === dateStr))
                .sort((a, b) => (a.visitTime || '99:99').localeCompare(b.visitTime || '99:99'));

              return (
                <div
                  key={dateStr}
                  className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-start gap-3 transition ${
                    isToday
                      ? 'bg-indigo-50/60 border-indigo-300 shadow-2xs'
                      : dayItems.length > 0
                      ? 'bg-white border-slate-200'
                      : 'bg-white/60 border-slate-100'
                  }`}
                >
                  {/* 날짜 컬럼 */}
                  <div className="flex sm:flex-col items-center sm:items-start justify-between sm:w-24 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-sm font-black ${
                          isToday
                            ? 'text-indigo-700'
                            : dow === 0
                            ? 'text-red-500'
                            : dow === 6
                            ? 'text-blue-500'
                            : 'text-slate-800'
                        }`}
                      >
                        {d.getMonth() + 1}/{d.getDate()} ({WEEKDAY_LABELS[dow]})
                      </span>
                      {isToday && (
                        <span className="px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-black">
                          오늘
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAddModal('campaign', dateStr)}
                      className="text-[11px] font-bold text-indigo-600 hover:underline sm:mt-1"
                    >
                      + 일정추가
                    </button>
                  </div>

                  {/* 일정 목록 */}
                  <div className="flex-1 space-y-2">
                    {dayItems.length === 0 ? (
                      <p className="text-xs text-slate-400 py-0.5">예정된 체험단 일정이 없습니다.</p>
                    ) : (
                      dayItems.map((item) => {
                        const status = getEffectiveStatus(item);
                        const statusMeta = getStatusMeta(status);
                        const typeMeta = getCampaignTypeMeta(item.campaignType);
                        const isVisitToday = item.visitDate === dateStr;
                        const isDeadlineToday = item.deadlineDate === dateStr;

                        return (
                          <div
                            key={`${dateStr}_${item.id}`}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl border ${
                              status === 'completed'
                                ? 'bg-slate-50 border-slate-200/70 opacity-75'
                                : isDeadlineToday
                                ? 'bg-rose-50/50 border-rose-200'
                                : 'bg-indigo-50/30 border-indigo-100'
                            }`}
                          >
                            <div className="flex items-start gap-2 flex-1 min-w-0">
                              <div className="flex flex-col gap-1 shrink-0">
                                {isVisitToday && (
                                  <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-black text-center">
                                    {typeMeta.icon} {item.visitTime || typeMeta.dateLabel}
                                  </span>
                                )}
                                {isDeadlineToday && (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black text-center">
                                    ⏰ 마감일
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => onEdit(item)}
                                  className={`text-left text-xs sm:text-sm font-extrabold hover:text-indigo-600 truncate block w-full ${
                                    status === 'completed' ? 'line-through text-slate-400' : 'text-slate-800'
                                  }`}
                                >
                                  {item.title}
                                </button>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                  {item.platform && <span className="font-bold text-indigo-600">{item.platform}</span>}
                                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${statusMeta.badgeStyle}`}>
                                    {statusMeta.label}
                                  </span>
                                  {item.location && <span>📍 {item.location}</span>}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={() => setReservationTarget(item)}
                                  className="px-2 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-[11px] font-bold flex items-center gap-1"
                                  title="예약 문의 멘트 1초 복사"
                                >
                                  <MessageSquareText size={12} /> 멘트
                                </button>
                              )}
                              {(item.campaignType || 'visit') === 'visit' && (
                                <a
                                  href={buildNaverMapUrl(item.title, item.location)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold flex items-center gap-1"
                                >
                                  <MapPin size={12} /> 지도
                                </a>
                              )}
                              {statusMeta.nextStatus && (
                                <button
                                  type="button"
                                  onClick={() => onChangeStatus(item.id, statusMeta.nextStatus!)}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold transition active:scale-95"
                                >
                                  {statusMeta.nextLabel}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 4. 하단 상세 일정 리스트 (달력 / 주간 뷰 하단에 항상 표시) */}
      {/* ================================================================ */}
      {viewMode !== 'board' && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h3 className="font-extrabold text-slate-800 text-sm sm:text-base flex items-center gap-2">
              <span>
                {selectedDate
                  ? `📅 ${selectedDate.split('-')[1]}월 ${selectedDate.split('-')[2]}일 일정 (${listSchedules.length}건)`
                  : actionFilter === 'urgent'
                  ? `🚨 긴급 마감 일정 (${listSchedules.length}건)`
                  : actionFilter === 'upcoming_visit'
                  ? `📍 오늘·내일 방문/수령 일정 (${listSchedules.length}건)`
                  : actionFilter === 'review_waiting'
                  ? `✍️ 리뷰 작성 대기 일정 (${listSchedules.length}건)`
                  : actionFilter === 'pending_booking'
                  ? `📞 예약/수령 전 일정 (${listSchedules.length}건)`
                  : `전체 일정 (${listSchedules.length}건)`}
              </span>
            </h3>

            {(selectedDate || actionFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  onSelectDate('');
                  setActionFilter('all');
                }}
                className="text-xs text-indigo-600 font-bold hover:underline bg-indigo-50 px-2.5 py-1 rounded-lg"
              >
                전체 일정 보기
              </button>
            )}
          </div>

          {listSchedules.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl py-12 text-center text-slate-400 text-sm border border-slate-100 flex flex-col items-center justify-center gap-2">
              <p className="font-bold text-slate-500">
                {selectedDate
                  ? `${selectedDate}에 등록된 일정이 없습니다.`
                  : activeFilterCount > 0
                  ? '조건에 맞는 체험단 일정이 없습니다.'
                  : '아직 등록된 체험단 일정이 없습니다.'}
              </p>
              {selectedDate || activeFilterCount > 0 ? (
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs text-indigo-600 underline font-bold"
                  >
                    필터 해제하고 전체 보기
                  </button>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => onOpenAddModal('campaign', selectedDate)}
                      className="text-xs text-white bg-indigo-600 px-3.5 py-1.5 rounded-xl font-bold"
                    >
                      + 이 날짜에 추가
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={onOpenAutoImport}
                    className="text-xs text-white bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 rounded-xl font-extrabold shadow-sm flex items-center gap-1"
                  >
                    <Zap size={14} /> 리뷰노트·당첨톡 1초 자동등록
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAddModal('campaign')}
                    className="text-xs text-white bg-indigo-600 px-4 py-2 rounded-xl font-bold shadow-sm"
                  >
                    + 직접 일정 추가하기
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {listSchedules.map((schedule) => {
                const isExpense = schedule.entryType === 'expense';
                const isIncome = schedule.entryType === 'income';

                if (isExpense) {
                  return (
                    <div
                      key={schedule.id}
                      className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-2xl border border-rose-100 bg-rose-50/25 hover:border-rose-200 transition-all shadow-2xs"
                    >
                      <div
                        onClick={() => onEdit(schedule)}
                        className="flex items-start gap-3 cursor-pointer flex-1"
                        title="클릭하여 수정하기"
                      >
                        <span className="mt-0.5 px-2.5 py-1 rounded-xl text-[11px] font-black bg-rose-100 text-rose-700 shrink-0 border border-rose-200">
                          💸 지출
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                            {schedule.platform && (
                              <span className="bg-white text-rose-800 border border-rose-200 text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                                {schedule.platform}
                              </span>
                            )}
                            <h3 className="font-bold text-slate-800 hover:text-rose-600 transition-colors">
                              {schedule.title}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium mt-1">
                            <span>📅 {schedule.visitDate}</span>
                            <span className="text-rose-600 font-extrabold bg-white border border-rose-200 px-2.5 py-0.5 rounded-md text-xs">
                              -{schedule.extraExpense?.toLocaleString()}원
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 mt-3 md:mt-0">
                        <button
                          type="button"
                          onClick={() => onEdit(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 md:border-transparent hover:bg-white"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-red-500 px-3 py-1.5 rounded-lg border border-slate-200 md:border-transparent hover:bg-white"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  );
                }

                if (isIncome) {
                  return (
                    <div
                      key={schedule.id}
                      className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-2xl border border-emerald-100 bg-emerald-50/25 hover:border-emerald-200 transition-all shadow-2xs"
                    >
                      <div
                        onClick={() => onEdit(schedule)}
                        className="flex items-start gap-3 cursor-pointer flex-1"
                        title="클릭하여 수정하기"
                      >
                        <span className="mt-0.5 px-2.5 py-1 rounded-xl text-[11px] font-black bg-emerald-100 text-emerald-800 shrink-0 border border-emerald-200">
                          💰 부수입
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                            {schedule.platform && (
                              <span className="bg-white text-emerald-800 border border-emerald-200 text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                                {schedule.platform}
                              </span>
                            )}
                            <h3 className="font-bold text-slate-800 hover:text-emerald-600 transition-colors">
                              {schedule.title}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium mt-1">
                            <span>📅 {schedule.visitDate}</span>
                            <span className="text-emerald-700 font-extrabold bg-white border border-emerald-200 px-2.5 py-0.5 rounded-md text-xs">
                              +{schedule.cashAmount?.toLocaleString()}원
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 mt-3 md:mt-0">
                        <button
                          type="button"
                          onClick={() => onEdit(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-indigo-600 px-3 py-1.5 rounded-lg border border-slate-200 md:border-transparent hover:bg-white"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-red-500 px-3 py-1.5 rounded-lg border border-slate-200 md:border-transparent hover:bg-white"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  );
                }

                // 체험단 캠페인 진화형 카드
                const status = getEffectiveStatus(schedule);
                const statusMeta = getStatusMeta(status);
                const typeMeta = getCampaignTypeMeta(schedule.campaignType);
                const isDone = status === 'completed';
                const dDayInfo = getDDayInfo(schedule.deadlineDate, isDone);
                const guidelines = schedule.guidelines || [];
                const completedGuidelines = schedule.completedGuidelines || [];
                const isCalendarMenuOpen = calendarMenuId === schedule.id;

                return (
                  <div
                    key={schedule.id}
                    onMouseEnter={() => setHoveredScheduleId(schedule.id)}
                    onMouseLeave={() => setHoveredScheduleId(null)}
                    className={`p-4 rounded-2xl border transition-all ${
                      isDone
                        ? 'border-slate-100 bg-slate-50/75 opacity-80'
                        : dDayInfo.daysLeft <= 0
                        ? 'border-rose-200 bg-rose-50/20 hover:border-rose-300 shadow-2xs'
                        : 'border-slate-200/90 bg-white hover:border-indigo-300 hover:shadow-sm'
                    }`}
                  >
                    {/* 상단 행: 배지 + 제목 + 원클릭 다음 단계 */}
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${dDayInfo.style}`}>
                            {dDayInfo.label}
                          </span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${typeMeta.badgeStyle}`}>
                            {typeMeta.label}
                          </span>
                          {schedule.platform && (
                            <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                              {schedule.platform}
                            </span>
                          )}
                          {/* 4단계 상태 드롭다운 셀렉터 */}
                          <select
                            value={status}
                            onChange={(e) => onChangeStatus(schedule.id, e.target.value as CampaignStatus)}
                            aria-label="진행 단계 변경"
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border cursor-pointer focus:outline-none ${statusMeta.badgeStyle}`}
                          >
                            {CAMPAIGN_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <h3
                          onClick={() => onEdit(schedule)}
                          className={`font-extrabold text-sm sm:text-base cursor-pointer transition-colors ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-900 hover:text-indigo-600'
                          }`}
                          title="클릭하여 상세 수정"
                        >
                          {schedule.title}
                        </h3>

                        {/* 날짜 · 시간 · 금액 메타 라인 */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 font-medium mt-2">
                          {schedule.visitDate && (
                            <span
                              className={`flex items-center gap-1 ${
                                schedule.visitDate === selectedDate ? 'text-indigo-600 font-extrabold' : ''
                              }`}
                            >
                              <span>{typeMeta.icon}</span>
                              <span>
                                {typeMeta.dateLabel}: {schedule.visitDate}
                              </span>
                              {schedule.visitTime && (
                                <span className="inline-flex items-center gap-0.5 text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-bold text-[11px]">
                                  <Clock size={11} /> {schedule.visitTime}
                                </span>
                              )}
                            </span>
                          )}
                          <span
                            className={`flex items-center gap-1 ${
                              schedule.deadlineDate === selectedDate || dDayInfo.daysLeft <= 1
                                ? 'text-rose-600 font-extrabold'
                                : ''
                            }`}
                          >
                            ⏰ 마감: {schedule.deadlineDate}
                          </span>
                          {schedule.location && (
                            <span className="flex items-center gap-1 text-slate-600">
                              <MapPin size={12} className="text-emerald-600" /> {schedule.location}
                            </span>
                          )}
                          {(schedule.benefitAmount || 0) > 0 && (
                            <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md text-[11px]">
                              혜택 {schedule.benefitAmount?.toLocaleString()}원
                            </span>
                          )}
                          {(schedule.cashAmount || 0) > 0 && (
                            <span className="text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-md text-[11px]">
                              원고료 {schedule.cashAmount?.toLocaleString()}원
                            </span>
                          )}
                          {(schedule.extraExpense || 0) > 0 && (
                            <span className="text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded-md text-[11px]">
                              추가지출 -{schedule.extraExpense?.toLocaleString()}원
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 우측 원클릭 단계 진행 버튼 */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {statusMeta.nextStatus ? (
                          <button
                            type="button"
                            onClick={() => onChangeStatus(schedule.id, statusMeta.nextStatus!)}
                            className={`px-3 py-2 rounded-xl text-xs font-extrabold shadow-2xs transition active:scale-95 ${
                              status === 'visited'
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            }`}
                          >
                            {statusMeta.nextLabel}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onChangeStatus(schedule.id, 'visited')}
                            className="px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-200 transition"
                          >
                            ✔ 완료됨
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 가이드라인 체크리스트 / 필수 키워드 / 메모 영역 */}
                    {(guidelines.length > 0 || schedule.keywords || schedule.memo) && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                        {guidelines.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-extrabold text-slate-400 mr-0.5">가이드 체크:</span>
                            {guidelines.map((gId) => {
                              const preset = GUIDELINE_PRESETS.find((p) => p.id === gId);
                              if (!preset) return null;
                              const checked = completedGuidelines.includes(gId);
                              return (
                                <button
                                  key={gId}
                                  type="button"
                                  onClick={() => onToggleGuidelineCheck(schedule.id, gId)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border transition active:scale-95 ${
                                    checked
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 line-through'
                                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                                  }`}
                                >
                                  {checked && <Check size={11} className="text-emerald-600" />}
                                  <span>{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {schedule.keywords && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 font-extrabold text-indigo-600">
                              <Tag size={11} /> 필수 키워드:
                            </span>
                            <span className="text-slate-700 font-semibold bg-indigo-50/70 px-2 py-0.5 rounded-md border border-indigo-100">
                              {schedule.keywords}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyKeywords(schedule.id, schedule.keywords!)}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 font-bold transition"
                            >
                              <Copy size={10} />
                              {copiedKeywordId === schedule.id ? '복사됨!' : '복사'}
                            </button>
                          </div>
                        )}

                        {schedule.memo && (
                          <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 leading-relaxed">
                            📝 {schedule.memo}
                          </p>
                        )}
                      </div>
                    )}

                    {/* 하단 매니저 퀵 액션 바 (지도 · 캘린더 알림 · 움짤 · SEO · 리뷰URL · 수정/삭제) */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 relative">
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => setReservationTarget(schedule)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition active:scale-95 ${
                              status === 'pending'
                                ? 'bg-violet-600 hover:bg-violet-700 text-white border-violet-600 shadow-2xs'
                                : 'bg-violet-50 hover:bg-violet-100 text-violet-700 border-violet-200'
                            }`}
                            title="업체 예약 문의 멘트 1초 자동 생성"
                          >
                            <MessageSquareText size={12} /> 예약 멘트
                          </button>
                        )}

                        {(schedule.campaignType || 'visit') === 'visit' && (
                          <a
                            href={buildNaverMapUrl(schedule.title, schedule.location)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition"
                          >
                            <MapPin size={12} /> 네이버 지도
                          </a>
                        )}

                        {/* 캘린더 알림 내보내기 드롭다운 */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setCalendarMenuId(isCalendarMenuOpen ? null : schedule.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition"
                          >
                            <CalendarPlus size={12} /> 폰 알림 등록
                          </button>
                          {isCalendarMenuOpen && (
                            <div className="absolute left-0 bottom-full mb-1.5 z-30 w-52 bg-white rounded-xl shadow-lg border border-slate-200 p-1.5 text-xs font-bold space-y-1">
                              {schedule.visitDate && (
                                <a
                                  href={buildGoogleCalendarUrl({ ...schedule, mode: 'visit' })}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setCalendarMenuId(null)}
                                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 text-slate-700"
                                >
                                  <span>📍 구글 캘린더 (방문일)</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                              <a
                                href={buildGoogleCalendarUrl({ ...schedule, mode: 'deadline' })}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setCalendarMenuId(null)}
                                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-slate-700"
                              >
                                <span>⏰ 구글 캘린더 (마감일)</span>
                                <ExternalLink size={11} />
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  downloadScheduleIcs(schedule);
                                  setCalendarMenuId(null);
                                }}
                                className="w-full text-left flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 text-emerald-700 border-t border-slate-100 pt-2"
                              >
                                <span>📲 아이폰·갤럭시 (.ics)</span>
                                <CalendarPlus size={11} />
                              </button>
                            </div>
                          )}
                        </div>

                        {!isDone && (
                          <>
                            <Link
                              href="/"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold transition"
                              title="리뷰에 넣을 고화질 움짤 만들기"
                            >
                              <Film size={12} /> 움짤 만들기
                            </Link>
                            <Link
                              href={buildSeoCheckHref(schedule.keywords)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-bold transition"
                              title={schedule.keywords ? `필수 키워드로 발행 전 SEO 점검` : '발행 전 SEO 품질 점검'}
                            >
                              <FlaskConical size={12} /> SEO 점검
                            </Link>
                          </>
                        )}

                        {schedule.reviewUrl && (
                          <a
                            href={
                              /^https?:\/\//i.test(schedule.reviewUrl)
                                ? schedule.reviewUrl
                                : `https://${schedule.reviewUrl}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition"
                          >
                            <ExternalLink size={11} /> 작성 리뷰 보기
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors px-2.5 py-1 rounded-lg border border-slate-200 md:border-transparent hover:border-indigo-100 hover:bg-indigo-50"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(schedule)}
                          className="text-xs font-semibold text-slate-500 hover:text-red-500 transition-colors px-2.5 py-1 rounded-lg border border-slate-200 md:border-transparent hover:border-red-100 hover:bg-red-50"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {/* 모바일 전용: 하단 고정 엄지 등록 플로팅 바 */}
      <div className="sm:hidden fixed bottom-3 left-3 right-3 z-40 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-xl border border-slate-200/90">
          <button
            type="button"
            onClick={onOpenAutoImport}
            className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 active:from-amber-600 active:to-orange-600 text-white text-xs font-extrabold py-2.5 px-3 rounded-xl shadow-sm transition active:scale-95 whitespace-nowrap"
          >
            <Zap size={14} /> 당첨톡 1초 자동등록
          </button>
          <button
            type="button"
            onClick={() => onOpenAddModal('campaign', selectedDate || undefined)}
            className="flex items-center justify-center gap-1 bg-indigo-600 active:bg-indigo-700 text-white text-xs font-extrabold py-2.5 px-3.5 rounded-xl shadow-sm transition active:scale-95 whitespace-nowrap"
          >
            <Plus size={15} /> 직접 추가
          </button>
        </div>
      </div>
      {/* 예약 문의 멘트 1초 자동 생성 모달 */}
      <ReservationMessageModal
        schedule={reservationTarget}
        onClose={() => setReservationTarget(null)}
        onMarkScheduled={(id) => onChangeStatus(id, 'scheduled')}
      />
    </div>
  );
}
