'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toDateInputString } from '@/lib/campaignParser';

type SiteCategory = 'visit' | 'delivery' | 'beginner' | 'sns' | 'press';

interface ExperienceSite {
  id: string;
  name: string;
  shortBadge: string;
  url: string;
  desc: string;
  categories: SiteCategory[];
  tags: string[];
  badgeColor: string;
  isCustom?: boolean;
}

interface ExperienceSitesViewProps {
  schedules: { platform?: string; entryType?: 'campaign' | 'expense' | 'income' }[];
}

const FAVORITES_KEY = 'gifty_site_favorites_v1';
const VISITED_TODAY_KEY = 'gifty_site_visited_today_v1';
const CUSTOM_SITES_KEY = 'gifty_custom_sites_v1';

const CATEGORY_TABS: { id: 'all' | 'fav' | SiteCategory; label: string }[] = [
  { id: 'all', label: '🔥 전체' },
  { id: 'fav', label: '⭐ 즐겨찾기' },
  { id: 'visit', label: '🍽️ 맛집·방문' },
  { id: 'delivery', label: '📦 배송·제품' },
  { id: 'beginner', label: '🌱 초보 추천' },
  { id: 'sns', label: '📸 인스타·릴스' },
  { id: 'press', label: '💰 원고료·기자단' },
];

const BUILTIN_SITES: ExperienceSite[] = [
  {
    id: 'revu',
    name: '레뷰 (REVU)',
    shortBadge: 'REVU',
    url: 'https://www.revu.net/',
    desc: '국내 최대 규모 체험단, 맛집·뷰티·숙박·제품 캠페인 최다',
    categories: ['visit', 'delivery', 'sns'],
    tags: ['국내 1위', '프리미어 등급'],
    badgeColor: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  },
  {
    id: 'reviewnote',
    name: '리뷰노트',
    shortBadge: '리뷰',
    url: 'https://www.reviewnote.co.kr/',
    desc: '요즘 가장 핫한 대세 플랫폼, 맛집·핫플·포인트 적립',
    categories: ['visit', 'delivery', 'beginner'],
    tags: ['요즘 대세', '포인트 출금'],
    badgeColor: 'bg-sky-50 text-sky-600 border-sky-100',
  },
  {
    id: 'gangnam',
    name: '강남맛집',
    shortBadge: '강남',
    url: 'https://xn--939au0g4vj8sq.net/',
    desc: '블로거 필수 맛집 체험단, 수도권·전국 핫플 최강',
    categories: ['visit', 'delivery', 'beginner'],
    tags: ['맛집 필수', '높은 당첨률'],
    badgeColor: 'bg-orange-50 text-orange-600 border-orange-100',
  },
  {
    id: 'dinnerqueen',
    name: '디너의여왕',
    shortBadge: '디너',
    url: 'https://dinnerqueen.net/',
    desc: '맛집·카페·뷰티·숙박까지 고퀄리티 방문형 캠페인 강자',
    categories: ['visit', 'delivery', 'sns'],
    tags: ['맛집 최강', '고단가 숙박'],
    badgeColor: 'bg-pink-50 text-pink-600 border-pink-100',
  },
  {
    id: 'seoulouba',
    name: '서울오빠',
    shortBadge: '서울',
    url: 'https://www.seoulouba.co.kr/',
    desc: '초보 블로거도 당첨률 높고 맛집·뷰티·기자단 고루 분포',
    categories: ['visit', 'delivery', 'beginner', 'press'],
    tags: ['초보 추천', '기자단 많음'],
    badgeColor: 'bg-blue-50 text-blue-600 border-blue-100',
  },
  {
    id: 'supermembers',
    name: '슈퍼멤버스',
    shortBadge: '슈퍼',
    url: 'https://www.supermembers.co.kr/',
    desc: '선정 대기 없이 앱으로 예약하고 즉시 식사권/할인 혜택',
    categories: ['visit', 'beginner'],
    tags: ['즉시 선정', '앱 간편예약'],
    badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
  {
    id: 'popomon',
    name: '포포몬 (POPOMON)',
    shortBadge: '포포몬',
    url: 'https://popomon.com/',
    desc: '맛집·핫플·제품 알짜 캠페인이 빠르게 올라오는 신흥 강자',
    categories: ['visit', 'delivery', 'beginner'],
    tags: ['알짜 캠페인', '빠른 선정'],
    badgeColor: 'bg-purple-50 text-purple-600 border-purple-100',
  },
  {
    id: 'mrblog',
    name: '미블 (미스터블로그)',
    shortBadge: '미블',
    url: 'https://mrblog.net/',
    desc: '전국 지역 맛집·뷰티·배송형·기자단까지 탄탄한 캠페인',
    categories: ['visit', 'delivery', 'press'],
    tags: ['전국 맛집', '기자단'],
    badgeColor: 'bg-rose-50 text-rose-600 border-rose-100',
  },
  {
    id: 'reviewplace',
    name: '리뷰플레이스',
    shortBadge: '리플',
    url: 'https://www.reviewplace.co.kr/',
    desc: '수도권 중심 방문형 맛집·카페와 구매평·기자단 캠페인 다수',
    categories: ['visit', 'delivery', 'press', 'beginner'],
    tags: ['깔끔한 UI', '방문형 강세'],
    badgeColor: 'bg-teal-50 text-teal-600 border-teal-100',
  },
  {
    id: 'tble',
    name: '티블 (TBLE)',
    shortBadge: '티블',
    url: 'https://tble.kr/',
    desc: '블로그·인스타 특화, 내 블로그 맞춤 캠페인 AI 추천 기능',
    categories: ['visit', 'delivery', 'sns', 'beginner'],
    tags: ['AI 맞춤추천', '입문 추천'],
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-100',
  },
  {
    id: 'ringble',
    name: '링블 (RINGBLE)',
    shortBadge: '링블',
    url: 'https://www.ringble.co.kr/',
    desc: '경쟁률 낮고 중소 브랜드 배송형 제품·생활용품 체험단 활발',
    categories: ['delivery', 'beginner'],
    tags: ['경쟁 낮음', '배송형 추천'],
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-100',
  },
  {
    id: '4blog',
    name: '포블로그 (4BLOG)',
    shortBadge: '포블',
    url: 'https://4blog.net/',
    desc: '네이버 블로그뿐 아니라 인스타 릴스·유튜브 쇼츠 숏폼 체험단 지원',
    categories: ['visit', 'delivery', 'sns', 'beginner'],
    tags: ['릴스·쇼츠', '초보 추천'],
    badgeColor: 'bg-violet-50 text-violet-600 border-violet-100',
  },
  {
    id: 'chvu',
    name: '체뷰 (체험뷰)',
    shortBadge: '체뷰',
    url: 'https://chvu.co.kr/',
    desc: '대형 사이트 대비 경쟁이 적어 초보 블로거 지수 쌓기에 최적',
    categories: ['delivery', 'press', 'beginner'],
    tags: ['경쟁 낮음', '초보 지수쌓기'],
    badgeColor: 'bg-lime-50 text-lime-700 border-lime-100',
  },
  {
    id: 'cloudreview',
    name: '클라우드리뷰',
    shortBadge: '클라',
    url: 'https://cloudreview.co.kr/',
    desc: '맛집·뷰티·제품·기자단까지 폭넓고 원고료 캠페인 비중 높음',
    categories: ['visit', 'delivery', 'press'],
    tags: ['원고료·기자단', '다양한 품목'],
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  {
    id: 'modublog',
    name: '모두의블로그 (모블)',
    shortBadge: '모블',
    url: 'https://www.modublog.co.kr/',
    desc: '오랜 역사의 안정적인 체험단, 배송형·기자단·지역 맛집 고루 분포',
    categories: ['visit', 'delivery', 'press', 'beginner'],
    tags: ['안정적 운영', '기자단'],
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  {
    id: 'ohmyblog',
    name: '오마이블로그',
    shortBadge: '오마',
    url: 'https://www.ohmyblog.co.kr/',
    desc: '지방·전국 단위 맛집과 뷰티·배송형 캠페인이 꾸준히 올라오는 곳',
    categories: ['visit', 'delivery', 'beginner'],
    tags: ['지역 맛집', '초보 친화'],
    badgeColor: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-100',
  },
  {
    id: 'tagby',
    name: '태그바이 (TAGby)',
    shortBadge: '태그',
    url: 'https://tagby.io/',
    desc: '인스타그램·릴스·유튜브·블로그 브랜드 유료 협찬 및 원고료 캠페인',
    categories: ['sns', 'press', 'delivery'],
    tags: ['인스타·브랜드', '고단가 원고료'],
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  {
    id: 'dinodan',
    name: '디노단',
    shortBadge: '디노',
    url: 'https://dinodan.co.kr/',
    desc: '맛집·카페·뷰티·제품 체험단 및 깔끔한 모바일 신청 환경',
    categories: ['visit', 'delivery', 'sns'],
    tags: ['모바일 간편', '뷰티·맛집'],
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  },
];

export default function ExperienceSitesView({ schedules }: ExperienceSitesViewProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | 'fav' | SiteCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [visitedToday, setVisitedToday] = useState<string[]>([]);
  const [customSites, setCustomSites] = useState<ExperienceSite[]>([]);

  // 나만의 사이트 추가 폼
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  const todayStr = toDateInputString(new Date());

  useEffect(() => {
    try {
      const savedFavs = localStorage.getItem(FAVORITES_KEY);
      if (savedFavs) setFavorites(JSON.parse(savedFavs));

      const savedVisited = localStorage.getItem(VISITED_TODAY_KEY);
      if (savedVisited) {
        const parsed = JSON.parse(savedVisited);
        if (parsed.date === todayStr && Array.isArray(parsed.ids)) {
          setVisitedToday(parsed.ids);
        }
      }

      const savedCustom = localStorage.getItem(CUSTOM_SITES_KEY);
      if (savedCustom) setCustomSites(JSON.parse(savedCustom));
    } catch {
      // ignore
    }
  }, [todayStr]);

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((f) => f !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const markVisitedToday = (id: string) => {
    if (visitedToday.includes(id)) return;
    const next = [...visitedToday, id];
    setVisitedToday(next);
    try {
      localStorage.setItem(VISITED_TODAY_KEY, JSON.stringify({ date: todayStr, ids: next }));
    } catch {
      // ignore
    }
  };

  const resetVisitedToday = () => {
    setVisitedToday([]);
    try {
      localStorage.setItem(VISITED_TODAY_KEY, JSON.stringify({ date: todayStr, ids: [] }));
    } catch {
      // ignore
    }
  };

  const handleAddCustomSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customUrl.trim()) {
      alert('사이트 이름과 주소(URL)를 모두 입력해 주세요!');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(customUrl.trim())
      ? customUrl.trim()
      : `https://${customUrl.trim()}`;
    const newSite: ExperienceSite = {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      shortBadge: customName.trim().slice(0, 2),
      url: normalizedUrl,
      desc: customDesc.trim() || '내가 직접 추가한 체험단 사이트',
      categories: ['visit', 'delivery'],
      tags: ['직접 추가'],
      badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      isCustom: true,
    };
    const next = [newSite, ...customSites];
    setCustomSites(next);
    const nextFavs = favorites.includes(newSite.id) ? favorites : [newSite.id, ...favorites];
    setFavorites(nextFavs);
    try {
      localStorage.setItem(CUSTOM_SITES_KEY, JSON.stringify(next));
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(nextFavs));
    } catch {
      // ignore
    }
    setCustomName('');
    setCustomUrl('');
    setCustomDesc('');
    setIsAddOpen(false);
  };

  const handleDeleteCustomSite = (id: string) => {
    const next = customSites.filter((s) => s.id !== id);
    setCustomSites(next);
    const nextFavs = favorites.filter((f) => f !== id);
    setFavorites(nextFavs);
    try {
      localStorage.setItem(CUSTOM_SITES_KEY, JSON.stringify(next));
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(nextFavs));
    } catch {
      // ignore
    }
  };

  const allSites = useMemo(() => [...customSites, ...BUILTIN_SITES], [customSites]);

  // 내 일정에 등록된 플랫폼별 진행 횟수 매칭
  const myCountBySiteId = useMemo(() => {
    const campaigns = schedules.filter((s) => (s.entryType || 'campaign') === 'campaign' && s.platform);
    const map: Record<string, number> = {};
    allSites.forEach((site) => {
      const baseName = site.name.split('(')[0].trim().toLowerCase();
      const cnt = campaigns.filter((c) => {
        const p = (c.platform || '').trim().toLowerCase();
        return p && (p.includes(baseName) || baseName.includes(p));
      }).length;
      if (cnt > 0) map[site.id] = cnt;
    });
    return map;
  }, [schedules, allSites]);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSites
      .filter((site) => {
        if (activeCategory === 'fav' && !favorites.includes(site.id)) return false;
        if (
          activeCategory !== 'all' &&
          activeCategory !== 'fav' &&
          !site.categories.includes(activeCategory)
        ) {
          return false;
        }
        if (q) {
          const hay = `${site.name} ${site.desc} ${site.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // 즐겨찾기 우선 정렬
        const aFav = favorites.includes(a.id) ? 1 : 0;
        const bFav = favorites.includes(b.id) ? 1 : 0;
        if (aFav !== bFav) return bFav - aFav;
        return 0;
      });
  }, [allSites, activeCategory, favorites, searchQuery]);

  const totalCount = allSites.length;
  const visitedPct = totalCount > 0 ? Math.round((visitedToday.length / totalCount) * 100) : 0;

  return (
    <div className="animate-in fade-in duration-300 space-y-4">
      {/* 1. 상단 헤더 + 오늘 순회 진행 바 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
            <span>🔗 체험단 사이트 모음</span>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
              {totalCount}곳
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            자주 가는 사이트는 ⭐ 즐겨찾기 해두고, 매일 1클릭으로 출석 순회하세요!
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAddOpen((v) => !v)}
          className="self-start sm:self-center inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs transition active:scale-95"
        >
          <Plus size={14} /> 내 사이트 추가
        </button>
      </div>

      {/* 나만의 사이트 추가 인라인 폼 */}
      {isAddOpen && (
        <form
          onSubmit={handleAddCustomSite}
          className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5 sm:p-4 space-y-2.5 animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-indigo-900 flex items-center gap-1">
              <Sparkles size={13} className="text-indigo-600" /> 나만의 단골 체험단·카페·오픈채팅 추가
            </span>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="사이트명 (예: 스토리앤미디어)"
              className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="주소 (예: https://...)"
              className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              placeholder="짧은 메모 (선택)"
              className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition"
            >
              추가하고 즐겨찾기 저장
            </button>
          </div>
        </form>
      )}

      {/* 오늘의 체험단 출석 순회 바 */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 sm:p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
          <span className="text-slate-700 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-600" />
            오늘 확인한 사이트{' '}
            <strong className="text-indigo-600">
              {visitedToday.length} / {totalCount}곳
            </strong>
          </span>
          {visitedToday.length > 0 && (
            <button
              type="button"
              onClick={resetVisitedToday}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-600 underline"
            >
              오늘 기록 초기화
            </button>
          )}
        </div>
        <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
          <div
            style={{ width: `${visitedPct}%` }}
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
          />
        </div>
      </div>

      {/* 2. 카테고리 필터 칩 + 검색창 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'fav'
                ? favorites.length
                : tab.id === 'all'
                ? allSites.length
                : allSites.filter((s) => s.categories.includes(tab.id as SiteCategory)).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`shrink-0 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                  activeCategory === tab.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}{' '}
                <span className={activeCategory === tab.id ? 'text-slate-300' : 'text-slate-400'}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-52 shrink-0">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="사이트명·특징 검색..."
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

      {/* 3. 사이트 카드 그리드 */}
      {filteredSites.length === 0 ? (
        <div className="bg-slate-50 rounded-2xl py-10 text-center border border-dashed border-slate-200">
          <p className="text-sm font-bold text-slate-500">
            {activeCategory === 'fav'
              ? '아직 즐겨찾기한 체험단 사이트가 없습니다.'
              : '검색 조건에 맞는 체험단 사이트가 없습니다.'}
          </p>
          {activeCategory === 'fav' && (
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className="mt-2 text-xs font-extrabold text-indigo-600 underline"
            >
              전체 사이트에서 ⭐ 별표 눌러 추가하기
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredSites.map((site) => {
            const isFav = favorites.includes(site.id);
            const isVisited = visitedToday.includes(site.id);
            const myCount = myCountBySiteId[site.id] || 0;

            return (
              <div
                key={site.id}
                className={`group relative flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  isVisited
                    ? 'bg-emerald-50/30 border-emerald-200/80 hover:border-emerald-300'
                    : isFav
                    ? 'bg-amber-50/20 border-amber-200/80 hover:border-indigo-300 hover:shadow-sm'
                    : 'bg-white border-slate-200/80 hover:border-indigo-300 hover:shadow-sm'
                }`}
              >
                <a
                  href={site.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markVisitedToday(site.id)}
                  className="flex items-start gap-3 flex-1 min-w-0"
                >
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center text-[11px] font-black shrink-0 ${site.badgeColor}`}
                  >
                    {site.shortBadge}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-extrabold text-slate-800 group-hover:text-indigo-600 text-sm transition-colors flex items-center gap-1">
                        <span>{site.name}</span>
                        <ExternalLink size={12} className="text-slate-300 group-hover:text-indigo-500 shrink-0" />
                      </h3>
                      {isVisited && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700">
                          ✔ 오늘 확인
                        </span>
                      )}
                      {myCount > 0 && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
                          내 진행 {myCount}건
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">{site.desc}</p>
                    <div className="flex flex-wrap items-center gap-1 mt-2">
                      {site.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </a>

                <div className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(site.id)}
                    className={`p-1.5 rounded-lg transition active:scale-90 ${
                      isFav
                        ? 'text-amber-500 bg-amber-50 hover:bg-amber-100'
                        : 'text-slate-300 hover:text-amber-400 hover:bg-slate-50'
                    }`}
                    title={isFav ? '즐겨찾기 해제' : '즐겨찾기 고정'}
                    aria-label="즐겨찾기"
                  >
                    <Star size={16} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                  {site.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomSite(site.id)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition"
                      title="직접 추가한 사이트 삭제"
                      aria-label="삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
