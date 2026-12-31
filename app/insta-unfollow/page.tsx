'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Menu,
  X,
  ShieldCheck,
  Upload,
  FileArchive,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Star,
  Search,
  Copy,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Smartphone,
  Clock,
  Users,
  UserMinus,
  UserPlus,
  HeartHandshake,
  HelpCircle,
  BookmarkCheck,
  Trash2,
  Flame,
  Layers,
  SkipForward,
  CheckCheck,
  Zap,
  RotateCcw,
} from 'lucide-react';
import {
  InstaAccount,
  InstaAnalysisResult,
  InstaSnapshot,
  analyzeInstagramFiles,
  getSampleInstaResult,
  loadInstaSnapshot,
  saveInstaSnapshot,
  loadStringSet,
  saveStringSet,
  loadRecentHourlyCount,
  recordHourlyUnfollowAction,
} from '@/lib/instaUnfollowParser';

type ResultTab = 'notFollowingBack' | 'pending' | 'fans' | 'whitelist';
type SortMode = 'newest' | 'oldest' | 'alpha';
type SmartFilter = 'all' | 'commercial' | 'old1y';

const HOURLY_SAFE_LIMIT = 25;
const ONE_YEAR_SEC = 365 * 86400;
const COMMERCIAL_REGEX =
  /(official|shop|store|cafe|event|mall|studio|brand|market|beauty|food|clinic|hotel|academy|agency|magazine|media|promo|corp|company|boutique|salon|bakery|coffee|kitchen|pub|bar|gym|fitness|pilates|pet|dental|hospital|_kr$|kr_|_co$)/i;

function isCommercialAccount(username: string): boolean {
  return COMMERCIAL_REGEX.test(username);
}

function isOlderThanOneYear(acc: InstaAccount): boolean {
  if (!acc.timestamp) return false;
  return Date.now() / 1000 - acc.timestamp >= ONE_YEAR_SEC;
}

export default function InstaUnfollowPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSampleMode, setIsSampleMode] = useState(false);

  const [result, setResult] = useState<InstaAnalysisResult | null>(null);
  const [prevSnapshot, setPrevSnapshot] = useState<InstaSnapshot | null>(null);
  const [snapshotSavedMsg, setSnapshotSavedMsg] = useState('');

  const [activeTab, setActiveTab] = useState<ResultTab>('notFollowingBack');
  const [smartFilter, setSmartFilter] = useState<SmartFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [hideDone, setHideDone] = useState(false);

  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [doneList, setDoneList] = useState<string[]>([]);
  const [hourlyActions, setHourlyActions] = useState<number[]>([]);

  const [showGuide, setShowGuide] = useState(true);
  const [copiedFeedback, setCopiedFeedback] = useState('');

  // 🔥 연속 집중 정리 모드 & 💻 PC 묶음 열기 상태
  const [isRelayOpen, setIsRelayOpen] = useState(false);
  const [relayIndex, setRelayIndex] = useState(0);
  const [relayOpenedCurrent, setRelayOpenedCurrent] = useState(false);
  const [relayAutoAdvance, setRelayAutoAdvance] = useState(true);
  const [lastAutoDoneUser, setLastAutoDoneUser] = useState<string | null>(null);
  const [recentBatchUsers, setRecentBatchUsers] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPrevSnapshot(loadInstaSnapshot());
    setWhitelist(loadStringSet('whitelist'));
    setDoneList(loadStringSet('done'));
    setHourlyActions(loadRecentHourlyCount());
  }, []);

  const handleFilesSelected = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    setIsAnalyzing(true);
    setIsSampleMode(false);
    setSnapshotSavedMsg('');

    try {
      const files = Array.from(fileList);
      const parsed = await analyzeInstagramFiles(files);
      setResult(parsed);
      setActiveTab('notFollowingBack');
      setShowGuide(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : '파일 분석 중 오류가 발생했습니다. 인스타에서 받은 ZIP 파일인지 확인해 주세요.';
      setErrorMsg(message);
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = () => {
    setErrorMsg('');
    setIsSampleMode(true);
    setResult(getSampleInstaResult());
    setActiveTab('notFollowingBack');
    setShowGuide(false);
  };

  const handleSaveSnapshot = () => {
    if (!result || isSampleMode) return;
    const saved = saveInstaSnapshot(result);
    setPrevSnapshot(saved);
    setSnapshotSavedMsg('현재 팔로워 목록이 저장되었습니다! 다음에 다시 검사하면 새로 언팔한 사람을 바로 찾아드립니다.');
    setTimeout(() => setSnapshotSavedMsg(''), 4500);
  };

  const toggleWhitelist = (username: string) => {
    const key = username.toLowerCase();
    const next = whitelist.includes(key)
      ? whitelist.filter((u) => u !== key)
      : [...whitelist, key];
    setWhitelist(next);
    saveStringSet('whitelist', next);
  };

  const toggleDone = (username: string) => {
    const key = username.toLowerCase();
    const alreadyDone = doneList.includes(key);
    const next = alreadyDone ? doneList.filter((u) => u !== key) : [...doneList, key];
    setDoneList(next);
    saveStringSet('done', next);

    if (!alreadyDone) {
      setHourlyActions(recordHourlyUnfollowAction());
    }
  };

  const handleResetDone = () => {
    setDoneList([]);
    saveStringSet('done', []);
  };

  // 이전 스냅샷 대비 "새로 나를 언팔한 사람" 계산
  const newlyUnfollowedUsers = useMemo(() => {
    if (!result || !prevSnapshot || isSampleMode) return [];
    const currentFollowerSet = new Set(result.followers.map((a) => a.username.toLowerCase()));
    return prevSnapshot.followers.filter((oldUser) => !currentFollowerSet.has(oldUser));
  }, [result, prevSnapshot, isSampleMode]);

  // 현재 탭에 표시할 목록 계산
  const currentList = useMemo(() => {
    if (!result) return [];
    const wlSet = new Set(whitelist);
    const doneSet = new Set(doneList);

    let list: InstaAccount[] = [];
    if (activeTab === 'notFollowingBack') {
      list = result.notFollowingBack.filter((a) => !wlSet.has(a.username.toLowerCase()));
      if (smartFilter === 'commercial') {
        list = list.filter((a) => isCommercialAccount(a.username));
      } else if (smartFilter === 'old1y') {
        list = list.filter((a) => isOlderThanOneYear(a));
      }
    } else if (activeTab === 'pending') {
      list = result.pendingRequests;
    } else if (activeTab === 'fans') {
      list = result.fans;
    } else if (activeTab === 'whitelist') {
      const allMap = new Map<string, InstaAccount>();
      [...result.following, ...result.followers].forEach((a) =>
        allMap.set(a.username.toLowerCase(), a)
      );
      list = whitelist.map(
        (u) =>
          allMap.get(u) || {
            username: u,
            href: `https://www.instagram.com/${u}/`,
          }
      );
    }

    if (hideDone && activeTab !== 'whitelist') {
      list = list.filter((a) => !doneSet.has(a.username.toLowerCase()));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
      list = list.filter((a) => a.username.toLowerCase().includes(q));
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') return a.username.localeCompare(b.username);
      if (sortBy === 'oldest') return (a.timestamp || 0) - (b.timestamp || 0);
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
  }, [result, activeTab, smartFilter, whitelist, doneList, hideDone, searchQuery, sortBy]);

  const smartCounts = useMemo(() => {
    if (!result) return { commercial: 0, old1y: 0 };
    const wlSet = new Set(whitelist);
    const base = result.notFollowingBack.filter((a) => !wlSet.has(a.username.toLowerCase()));
    return {
      commercial: base.filter((a) => isCommercialAccount(a.username)).length,
      old1y: base.filter((a) => isOlderThanOneYear(a)).length,
    };
  }, [result, whitelist]);

  const unfollowCandidateCount = useMemo(() => {
    if (!result) return 0;
    const wlSet = new Set(whitelist);
    return result.notFollowingBack.filter((a) => !wlSet.has(a.username.toLowerCase())).length;
  }, [result, whitelist]);

  // 현재 탭에서 아직 정리 완료되지 않은 계정 목록 (연속 정리 & 5명 묶음 열기 대상)
  const undoneCandidates = useMemo(() => {
    const doneSet = new Set(doneList);
    return currentList.filter((a) => !doneSet.has(a.username.toLowerCase()));
  }, [currentList, doneList]);

  const activeRelayAccount =
    undoneCandidates.length > 0
      ? undoneCandidates[Math.min(relayIndex, undoneCandidates.length - 1)]
      : null;

  const handleOpenRelayMode = () => {
    if (undoneCandidates.length === 0) return;
    setRelayIndex(0);
    setRelayOpenedCurrent(false);
    setLastAutoDoneUser(null);
    setIsRelayOpen(true);
  };

  const handleRelayComplete = () => {
    if (!activeRelayAccount) return;
    const uname = activeRelayAccount.username;
    toggleDone(uname);
    setLastAutoDoneUser(uname);
    setRelayOpenedCurrent(false);
    if (relayIndex >= undoneCandidates.length - 1) {
      setRelayIndex(Math.max(0, undoneCandidates.length - 2));
    }
  };

  const handleRelayOpenProfile = (viaKeyboard = false) => {
    if (!activeRelayAccount) return;
    if (viaKeyboard) {
      window.open(activeRelayAccount.href, '_blank', 'noopener,noreferrer');
    }
    if (relayAutoAdvance) {
      handleRelayComplete();
    } else {
      setRelayOpenedCurrent(true);
    }
  };

  const handleUndoLastAutoDone = () => {
    if (!lastAutoDoneUser) return;
    const key = lastAutoDoneUser.toLowerCase();
    if (doneList.includes(key)) {
      const next = doneList.filter((u) => u !== key);
      setDoneList(next);
      saveStringSet('done', next);
    }
    setLastAutoDoneUser(null);
    setRelayOpenedCurrent(false);
  };

  const handleRelayWhitelist = () => {
    if (!activeRelayAccount) return;
    toggleWhitelist(activeRelayAccount.username);
    setLastAutoDoneUser(null);
    setRelayOpenedCurrent(false);
    if (relayIndex >= undoneCandidates.length - 1) {
      setRelayIndex(Math.max(0, undoneCandidates.length - 2));
    }
  };

  const handleRelaySkip = () => {
    if (undoneCandidates.length <= 1) return;
    setRelayOpenedCurrent(false);
    setRelayIndex((prev) => (prev + 1) % undoneCandidates.length);
  };

  // PC 연속 정리 모드 키보드 단축키 (Space/Enter: 열기, →: 완료, S: 유지, ↓/N: 건너뛰기, Esc: 닫기)
  useEffect(() => {
    if (!isRelayOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setIsRelayOpen(false);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleRelayOpenProfile(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleRelayComplete();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleRelayWhitelist();
      } else if (e.key === 'ArrowDown' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleRelaySkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleBatchOpen = (count: number) => {
    const batch = undoneCandidates.slice(0, count);
    if (batch.length === 0) return;
    batch.forEach((acc) => {
      window.open(acc.href, '_blank', 'noopener,noreferrer');
    });
    setRecentBatchUsers(batch.map((a) => a.username.toLowerCase()));
  };

  const handleMarkBatchDone = () => {
    if (recentBatchUsers.length === 0) return;
    const nextDone = Array.from(new Set([...doneList, ...recentBatchUsers]));
    setDoneList(nextDone);
    saveStringSet('done', nextDone);

    let updatedHourly = loadRecentHourlyCount();
    recentBatchUsers.forEach(() => {
      updatedHourly = recordHourlyUnfollowAction();
    });
    setHourlyActions(updatedHourly);
    setRecentBatchUsers([]);
  };

  const mutualRate = useMemo(() => {
    if (!result || result.following.length === 0) return 0;
    return Math.round((result.mutuals.length / result.following.length) * 100);
  }, [result]);

  const handleCopyList = () => {
    if (currentList.length === 0) return;
    const text = currentList.map((a) => `@${a.username}`).join('\n');
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedFeedback(`${currentList.length}명의 아이디가 복사되었습니다!`);
        setTimeout(() => setCopiedFeedback(''), 2500);
      })
      .catch(() => {});
  };

  const hourlyCount = hourlyActions.length;
  const hourlyRatio = Math.min(100, Math.round((hourlyCount / HOURLY_SAFE_LIMIT) * 100));
  const isHourlyWarning = hourlyCount >= HOURLY_SAFE_LIMIT;

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-pink-200 pb-20">
      {/* 상단 네비게이션 */}
      <nav className="w-full bg-white/85 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-slate-500 hover:text-slate-800 transition-colors">
              <ArrowLeft size={20} />
            </Link>
            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
              <span>💔 인스타 언팔 확인기</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="/" className="hover:text-indigo-600 transition-colors">홈</a>
            <a href="/blog-lab" className="hover:text-indigo-600 transition-colors text-indigo-600 font-extrabold">연구소(SEO) 🔬</a>
            <a href="/neighbor" className="hover:text-emerald-700 transition-colors text-emerald-600 font-extrabold">이웃 소통 지표 📊</a>
            <a href="/experience-diary" className="hover:text-indigo-600 transition-colors text-blue-600 font-extrabold">체험단 매니저 📋</a>
            <a href="/insta-unfollow" className="text-pink-600 font-extrabold">인스타 언팔 💔</a>
            <a href="/sticker" className="hover:text-pink-700 transition-colors text-slate-600">블로그 스티커 🎨</a>
            <a href="/remove-bg" className="hover:text-purple-700 transition-colors text-purple-600 font-extrabold">이미지 스튜디오 🎨</a>
          </div>

          <button
            type="button"
            className="md:hidden text-slate-500 hover:text-slate-800 p-1"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="메뉴 열기"
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-100 shadow-md w-full flex flex-col p-4 gap-2 text-sm font-bold absolute top-16 left-0 z-50">
            <a href="/" className="text-slate-700 hover:bg-slate-50 p-3 rounded-xl">홈 (움짤 변환기)</a>
            <a href="/insta-unfollow" className="text-pink-600 bg-pink-50 p-3 rounded-xl font-black">인스타 언팔 확인기 💔</a>
            <a href="/experience-diary" className="text-blue-600 hover:bg-blue-50 p-3 rounded-xl font-black">체험단 매니저 📋</a>
            <a href="/blog-lab" className="text-indigo-600 hover:bg-indigo-50 p-3 rounded-xl font-black">연구소(SEO) 🔬</a>
            <a href="/neighbor" className="text-emerald-600 hover:bg-emerald-50 p-3 rounded-xl font-black">이웃 소통 지표 📊</a>
            <a href="/sticker" className="text-slate-700 hover:bg-slate-50 p-3 rounded-xl">블로그 스티커 🎨</a>
            <a href="/remove-bg" className="text-purple-600 hover:bg-purple-50 p-3 rounded-xl font-black">이미지 스튜디오 🎨</a>
          </div>
        )}
      </nav>

      <div className="max-w-4xl mx-auto px-3 sm:px-5 mt-4 sm:mt-8 space-y-4 sm:space-y-6">
        {/* 1. 신뢰 히어로 섹션 */}
        <section className="bg-gradient-to-br from-rose-500 via-pink-600 to-indigo-600 rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-white shadow-lg relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-[11px] sm:text-xs font-extrabold mb-3">
              <ShieldCheck size={14} /> 로그인 X · 비번 입력 X · 계정 정지 위험 0%
            </div>
            <h1 className="text-xl sm:text-3xl font-black tracking-tight leading-snug mb-2">
              나만 팔로우 중인 인스타 계정,
              <br className="sm:hidden" /> 1초 만에 안전하게 찾기
            </h1>
            <p className="text-xs sm:text-sm text-pink-100 leading-relaxed max-w-2xl">
              인스타그램 공식 <strong>[내 정보 다운로드]</strong> ZIP 파일을 올리면 외부 서버 전송 없이 내 브라우저에서만 분석합니다.
              <strong> JSON · HTML 형식 모두 자동 지원</strong>되며 모바일에서도 바로 정리할 수 있어요.
            </p>
          </div>
        </section>

        {/* 2. 파일 업로드 존 */}
        <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm border border-slate-200/80">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.json,.html,.htm"
            multiple
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-9 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-pink-500 bg-pink-50/70 scale-[1.01]'
                : 'border-slate-300 hover:border-pink-400 hover:bg-slate-50/70'
            }`}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-3 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center shadow-2xs">
              {isAnalyzing ? (
                <RefreshCw size={26} className="animate-spin" />
              ) : (
                <FileArchive size={26} />
              )}
            </div>

            <h2 className="text-sm sm:text-lg font-extrabold text-slate-800 mb-1">
              {isAnalyzing
                ? 'ZIP 파일 분석 중입니다...'
                : '인스타 ZIP 파일을 여기에 올리거나 터치하세요'}
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              압축을 풀지 않고 <span className="font-bold text-slate-700">.zip 파일 그대로</span> 선택하면 됩니다 (JSON · HTML 자동 인식)
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition active:scale-95"
              >
                <Upload size={15} /> ZIP / JSON / HTML 파일 선택
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-extrabold transition active:scale-95"
              >
                <Sparkles size={15} className="text-amber-500" /> 샘플로 1초 미리보기
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 30초 따라하기 가이드 (접기/펼치기) */}
          <div className="mt-4 border border-slate-200/80 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-left transition"
            >
              <span className="text-xs sm:text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                <Smartphone size={16} className="text-pink-600" />
                인스타 ZIP 파일 30초 만에 받는 방법 (아이폰 · 갤럭시 · PC 동일)
              </span>
              {showGuide ? (
                <ChevronUp size={18} className="text-slate-400 shrink-0" />
              ) : (
                <ChevronDown size={18} className="text-slate-400 shrink-0" />
              )}
            </button>

            {showGuide && (
              <div className="p-4 bg-white grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-pink-600 text-white font-black text-[11px] mb-2">
                    1
                  </div>
                  <h3 className="font-extrabold text-slate-800 mb-1">맨 위 &apos;Meta 계정 센터&apos;로 이동</h3>
                  <p className="text-slate-600 leading-relaxed">
                    인스타 앱 <strong>프로필 → 우측 상단 ≡ → 제일 위 [Meta 계정 센터] → 내 정보 및 권한 → 내 정보 내보내기(다운로드) → 내보내기 만들기 → 기기로 내보내기</strong>
                    <br />
                    <span className="text-[11px] text-rose-600 font-bold">
                      ⚠️ 아래쪽 &apos;계정 상태&apos;가 아니라 맨 위 &apos;계정 센터&apos;예요!
                    </span>
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-pink-50/60 border border-pink-100">
                  <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-pink-600 text-white font-black text-[11px] mb-2">
                    2
                  </div>
                  <h3 className="font-extrabold text-pink-900 mb-1">딱 2가지만 체크하세요!</h3>
                  <p className="text-slate-700 leading-relaxed">
                    ① <strong>정보 맞춤 설정</strong>에서 <strong>[팔로워 및 팔로잉]</strong> 1개만 체크 (나머지 해제)
                    <br />② 기간은 반드시 <strong>[전체 기간]</strong> 선택 후 <strong>내보내기 시작</strong>!
                    <br />
                    <span className="text-[11px] text-pink-700 font-bold">
                      (형식은 JSON 추천, HTML로 받아도 자동 인식돼요)
                    </span>
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-pink-600 text-white font-black text-[11px] mb-2">
                    3
                  </div>
                  <h3 className="font-extrabold text-slate-800 mb-1">1~3분 뒤 ZIP 그대로 업로드</h3>
                  <p className="text-slate-600 leading-relaxed">
                    알림이 오면 <strong>다운로드</strong> 후, 아이폰 <code>파일</code> 앱이나 갤럭시 <code>내 파일</code>의 <code>.zip</code>을 위에 바로 올리면 끝!
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 3. 분석 결과 대시보드 */}
        {result && (
          <section className="space-y-4 animate-in fade-in duration-300">
            {isSampleMode && (
              <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-extrabold flex flex-wrap items-center justify-between gap-2">
                <span>✨ 현재 체험용 샘플 데이터로 보고 있습니다. 내 ZIP 파일을 올리면 실제 계정이 분석됩니다!</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-black"
                >
                  내 파일 올리기
                </button>
              </div>
            )}

            {/* 지난번 대비 새로 나를 언팔한 사람 배너 */}
            {newlyUnfollowedUsers.length > 0 && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-rose-800 flex items-center gap-1.5">
                    🚨 이전 검사({prevSnapshot?.savedAt.slice(0, 10)}) 이후 새로 나를 언팔한 계정 {newlyUnfollowedUsers.length}명
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {newlyUnfollowedUsers.slice(0, 20).map((u) => (
                    <a
                      key={u}
                      href={`https://www.instagram.com/${u}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition"
                    >
                      @{u} <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* 4대 핵심 요약 지표 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 mb-1">
                  <Users size={13} className="text-indigo-500" /> 내 팔로워
                </div>
                <div className="text-xl sm:text-2xl font-black text-slate-900">
                  {result.followers.length.toLocaleString()}
                  <span className="text-xs font-bold text-slate-400 ml-1">명</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 mb-1">
                  <UserPlus size={13} className="text-blue-500" /> 내 팔로잉
                </div>
                <div className="text-xl sm:text-2xl font-black text-slate-900">
                  {result.following.length.toLocaleString()}
                  <span className="text-xs font-bold text-slate-400 ml-1">명</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('notFollowingBack')}
                className="bg-rose-50 hover:bg-rose-100/80 rounded-2xl p-3.5 sm:p-4 border border-rose-200 shadow-2xs text-left transition"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-600 mb-1">
                  <UserMinus size={13} /> 나만 팔로우 중
                </div>
                <div className="text-xl sm:text-2xl font-black text-rose-700">
                  {unfollowCandidateCount.toLocaleString()}
                  <span className="text-xs font-bold text-rose-400 ml-1">명</span>
                </div>
              </button>

              <div className="bg-emerald-50/70 rounded-2xl p-3.5 sm:p-4 border border-emerald-200 shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 mb-1">
                  <HeartHandshake size={13} /> 맞팔 비율
                </div>
                <div className="text-xl sm:text-2xl font-black text-emerald-800">
                  {mutualRate}
                  <span className="text-xs font-bold text-emerald-500 ml-0.5">%</span>
                </div>
              </div>
            </div>

            {/* 1시간 계정 보호 안전 카운터 + 스냅샷 저장 바 */}
            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className={isHourlyWarning ? 'text-rose-600' : 'text-slate-700'}>
                    <Clock size={13} className="inline mr-1 -mt-0.5" />
                    1시간 안전 정리 카운터: {hourlyCount} / {HOURLY_SAFE_LIMIT}명
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    {isHourlyWarning ? '잠시 쉬었다 정리 권장!' : '안전 구간 👍'}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isHourlyWarning ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${hourlyRatio}%` }}
                  />
                </div>
              </div>

              {!isSampleMode && (
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-extrabold transition shrink-0 active:scale-95"
                >
                  <BookmarkCheck size={14} /> 현재 목록 기록 (다음에 새 언팔 비교)
                </button>
              )}
            </div>

            {snapshotSavedMsg && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow-sm">
                ✅ {snapshotSavedMsg}
              </div>
            )}

            {/* 메인 리스트 카드 */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 border border-slate-200/80 shadow-sm space-y-3.5">
              {/* 4종 분류 탭 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setActiveTab('notFollowingBack')}
                  className={`py-2 px-2 rounded-xl transition flex items-center justify-center gap-1 ${
                    activeTab === 'notFollowingBack'
                      ? 'bg-white text-rose-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>💔 나만 팔로우</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px]">
                    {unfollowCandidateCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pending')}
                  className={`py-2 px-2 rounded-xl transition flex items-center justify-center gap-1 ${
                    activeTab === 'pending'
                      ? 'bg-white text-amber-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>⏳ 요청 대기</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px]">
                    {result.pendingRequests.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('fans')}
                  className={`py-2 px-2 rounded-xl transition flex items-center justify-center gap-1 ${
                    activeTab === 'fans'
                      ? 'bg-white text-indigo-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>💎 내 팬</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px]">
                    {result.fans.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('whitelist')}
                  className={`py-2 px-2 rounded-xl transition flex items-center justify-center gap-1 ${
                    activeTab === 'whitelist'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>⭐ 유지 목록</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                    {whitelist.length}
                  </span>
                </button>
              </div>

              {/* 스마트 빠른 필터 칩 (고민 0초짜리 계정부터 빠르게 정리) */}
              {activeTab === 'notFollowingBack' && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setSmartFilter('all')}
                    className={`px-2.5 py-1 rounded-full border transition ${
                      smartFilter === 'all'
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    전체 ({unfollowCandidateCount})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSmartFilter(smartFilter === 'commercial' ? 'all' : 'commercial')
                    }
                    className={`px-2.5 py-1 rounded-full border transition ${
                      smartFilter === 'commercial'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                        : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100/70'
                    }`}
                  >
                    🏪 홍보·공식·샵 ({smartCounts.commercial})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmartFilter(smartFilter === 'old1y' ? 'all' : 'old1y')}
                    className={`px-2.5 py-1 rounded-full border transition ${
                      smartFilter === 'old1y'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100/70'
                    }`}
                  >
                    🕰️ 1년 이상 오래됨 ({smartCounts.old1y})
                  </button>
                </div>
              )}

              {/* 초고속 안전 정리 액션 바 (연속 정리 모드 + PC 5명/10명 묶음 열기) */}
              {(activeTab === 'notFollowingBack' || activeTab === 'pending') &&
                undoneCandidates.length > 0 && (
                  <div className="p-3 rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 border border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-slate-800">
                        ⚡ 계정 정지 없이 초고속 정리 ({undoneCandidates.length}명 남음)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        원탭 자동 넘김(클릭 절반) 또는 PC 묶음 열기로 안전하고 빠르게 정리하세요.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleOpenRelayMode}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white text-xs font-extrabold shadow-sm transition active:scale-95 whitespace-nowrap"
                      >
                        <Flame size={14} /> 연속 정리 시작
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchOpen(5)}
                        className="hidden sm:inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-extrabold shadow-2xs transition active:scale-95 whitespace-nowrap"
                        title="위에서부터 5명의 인스타 프로필을 한꺼번에 새 탭으로 엽니다"
                      >
                        <Layers size={13} className="text-indigo-600" /> PC 5명 열기
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchOpen(10)}
                        className="hidden sm:inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-2xs transition active:scale-95 whitespace-nowrap"
                        title="위에서부터 10명의 인스타 프로필을 한꺼번에 새 탭으로 엽니다"
                      >
                        <Zap size={13} /> 10명 열기
                      </button>
                    </div>
                  </div>
                )}

              {recentBatchUsers.length > 0 && (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="text-indigo-900 font-bold">
                    <span>
                      💻 방금 <strong>{recentBatchUsers.length}명</strong>의 프로필 탭을 열었습니다!
                      언팔 후 <code className="px-1 py-0.5 rounded bg-white border border-indigo-200">Ctrl+W</code>로 탭을 닫고 완료 체크하세요.
                    </span>
                    <span className="block text-[11px] text-indigo-600 font-semibold mt-0.5">
                      ※ 탭이 1개만 열렸다면 브라우저 주소창 오른쪽 [팝업 차단 해제]를 눌러주세요.
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleMarkBatchDone}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold transition active:scale-95"
                    >
                      <CheckCheck size={14} /> 방금 연 {recentBatchUsers.length}명 완료 체크
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecentBatchUsers([])}
                      className="p-1.5 text-indigo-400 hover:text-indigo-700"
                      aria-label="닫기"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* 검색 · 정렬 · 액션 바 */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="인스타 아이디 검색..."
                    className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-pink-400"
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

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:border-pink-400"
                  >
                    <option value="newest">최신 팔로우순</option>
                    <option value="oldest">오래된 팔로우순</option>
                    <option value="alpha">아이디 A-Z순</option>
                  </select>

                  {activeTab !== 'whitelist' && (
                    <button
                      type="button"
                      onClick={() => setHideDone((v) => !v)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-extrabold transition ${
                        hideDone
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      완료 숨김 {hideDone ? 'ON' : 'OFF'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyList}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold transition"
                    title="현재 목록 아이디 전체 복사"
                  >
                    <Copy size={13} /> 복사
                  </button>

                  {doneList.length > 0 && activeTab !== 'whitelist' && (
                    <button
                      type="button"
                      onClick={handleResetDone}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 text-xs font-bold transition"
                      title="정리 완료 체크 초기화"
                    >
                      <Trash2 size={13} /> 체크초기화
                    </button>
                  )}
                </div>
              </div>

              {copiedFeedback && (
                <div className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                  📋 {copiedFeedback}
                </div>
              )}

              {/* 계정 리스트 */}
              {currentList.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs sm:text-sm font-bold bg-slate-50 rounded-2xl border border-slate-100">
                  {activeTab === 'notFollowingBack'
                    ? '표시할 미맞팔 계정이 없습니다 🎉'
                    : activeTab === 'pending'
                    ? '수락 대기 중인 팔로우 요청이 없습니다.'
                    : activeTab === 'whitelist'
                    ? '유지 목록(화이트리스트)이 비어 있습니다. 연예인·브랜드 옆의 ⭐ 버튼을 눌러 등록해 보세요!'
                    : '표시할 계정이 없습니다.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto pr-0.5">
                  {currentList.map((acc) => {
                    const key = acc.username.toLowerCase();
                    const isDone = doneList.includes(key);
                    const isWhitelisted = whitelist.includes(key);

                    return (
                      <div
                        key={acc.username}
                        className={`py-2.5 sm:py-3 px-1.5 sm:px-2 flex items-center justify-between gap-2 transition rounded-xl ${
                          isDone ? 'opacity-50 bg-slate-50/70' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <a
                            href={acc.href}
                            target="_blank"
                            rel="noreferrer"
                            className={`font-extrabold text-sm sm:text-[15px] hover:text-pink-600 transition truncate block ${
                              isDone ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            @{acc.username}
                          </a>
                          {acc.dateLabel && (
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                              {activeTab === 'fans' ? '팔로우 받음' : '팔로우'}: {acc.dateLabel}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={acc.href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-extrabold transition active:scale-95"
                          >
                            <span>인스타 열기</span>
                            <ExternalLink size={12} />
                          </a>

                          {activeTab !== 'whitelist' && (
                            <button
                              type="button"
                              onClick={() => toggleDone(acc.username)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition active:scale-95 ${
                                isDone
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border-slate-200'
                              }`}
                              title="정리 완료 체크"
                            >
                              <CheckCircle2 size={13} />
                              <span className="hidden sm:inline">{isDone ? '완료됨' : '정리완료'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleWhitelist(acc.username)}
                            className={`p-1.5 rounded-xl border transition active:scale-95 ${
                              isWhitelisted
                                ? 'bg-amber-50 text-amber-500 border-amber-200 hover:bg-amber-100'
                                : 'bg-white text-slate-400 border-slate-200 hover:text-amber-500 hover:border-amber-200'
                            }`}
                            title={
                              isWhitelisted
                                ? '유지 목록에서 빼기'
                                : '연예인·브랜드 등 유지 목록에 추가 (언팔 후보에서 제외)'
                            }
                          >
                            <Star size={14} fill={isWhitelisted ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 분석 메타 푸터 */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-semibold">
                <span>
                  인식된 파일: {result.matchedFiles.join(', ')} ({result.sourceFormat.toUpperCase()})
                </span>
                <span>🔒 100% 브라우저 로컬 처리 (서버 전송 없음)</span>
              </div>
            </div>
          </section>
        )}

        {/* 4. 자주 묻는 질문 (신뢰 강화 & SEO) */}
        <section className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-800 flex items-center gap-1.5">
            <HelpCircle size={17} className="text-pink-600" /> 자주 묻는 질문
          </h2>
          <div className="space-y-2.5 text-xs sm:text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="font-extrabold text-slate-800 mb-1">Q. 정말 계정 정지나 해킹 위험이 없나요?</p>
              <p className="text-slate-600 leading-relaxed">
                네! 인스타그램 로그인이나 비밀번호를 전혀 요구하지 않으며, 업로드한 ZIP 파일도 서버로 전송되지 않고 내 기기(브라우저) 메모리에서만 계산 후 사라집니다.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="font-extrabold text-slate-800 mb-1">Q. 왜 자동 언팔로우 버튼은 없나요?</p>
              <p className="text-slate-600 leading-relaxed">
                자동 매크로 언팔로우는 인스타그램 봇 탐지에 걸려 계정이 정지될 위험이 매우 높습니다. 대신 모바일에서 <strong>[인스타 열기]</strong>를 누르면 인스타 앱으로 바로 이동해 1초 만에 안전하게 취소할 수 있습니다.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="font-extrabold text-slate-800 mb-1">Q. JSON이 아니라 HTML로 잘못 받았어요.</p>
              <p className="text-slate-600 leading-relaxed">
                다시 받으실 필요 없습니다! Gifty는 <strong>JSON과 HTML 형식을 모두 자동 인식</strong>하므로 받은 ZIP 파일 그대로 올려주시면 됩니다.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 🔥 연속 집중 정리 모드 모달 (모바일/PC 원탭 릴레이) */}
      {isRelayOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setIsRelayOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-black">
                  <Flame size={13} /> 연속 정리 모드
                </span>
                <span className="text-xs font-extrabold text-slate-500">
                  {undoneCandidates.length}명 남음
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsRelayOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>

            {/* 1시간 안전 카운터 */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className={isHourlyWarning ? 'text-rose-600' : 'text-slate-600'}>
                  1시간 안전 정리: {hourlyCount} / {HOURLY_SAFE_LIMIT}명
                </span>
                <span className="text-slate-400">
                  {isHourlyWarning ? '⚠️ 잠시 쉬었다 하길 권장!' : '계정 보호 안전 구간'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isHourlyWarning ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${hourlyRatio}%` }}
                />
              </div>
            </div>

            {/* ⚡ 원탭 자동 넘김 토글 */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/80 border border-amber-200/80">
              <div className="min-w-0">
                <p className="text-xs font-black text-amber-950 flex items-center gap-1">
                  <Zap size={13} className="text-amber-500" /> 원탭 자동 넘김 {relayAutoAdvance ? 'ON' : 'OFF'}
                </p>
                <p className="text-[10px] text-amber-800 font-semibold">
                  {relayAutoAdvance
                    ? '열기 누르면 자동 완료 + 다음 사람 바로 대기! (클릭 절반)'
                    : '열고 돌아온 뒤 직접 [완료 · 다음]을 누르는 수동 모드'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRelayAutoAdvance((v) => !v)}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                  relayAutoAdvance ? 'bg-amber-500' : 'bg-slate-300'
                }`}
                aria-label="원탭 자동 넘김 전환"
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                    relayAutoAdvance ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {lastAutoDoneUser && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-[11px] font-bold text-slate-600">
                <span className="truncate">✅ @{lastAutoDoneUser} 완료 처리됨</span>
                <button
                  type="button"
                  onClick={handleUndoLastAutoDone}
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline shrink-0 font-extrabold"
                >
                  <RotateCcw size={11} /> 되돌리기
                </button>
              </div>
            )}

            {!activeRelayAccount ? (
              <div className="py-10 text-center space-y-3">
                <div className="text-4xl">🎉</div>
                <h3 className="text-lg font-black text-slate-900">모든 계정을 정리했습니다!</h3>
                <p className="text-xs text-slate-500">
                  남아 있는 미맞팔 정리 대상이 없습니다. 수고하셨어요!
                </p>
                <button
                  type="button"
                  onClick={() => setIsRelayOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
                >
                  목록으로 돌아가기
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* 현재 계정 카드 */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center space-y-1.5">
                  <span className="inline-block text-[11px] font-bold text-slate-400">
                    {Math.min(relayIndex + 1, undoneCandidates.length)} / {undoneCandidates.length}번째 계정
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 break-all">
                    @{activeRelayAccount.username}
                  </h3>
                  <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                    {activeRelayAccount.dateLabel && (
                      <span className="text-xs font-semibold text-slate-500">
                        팔로우: {activeRelayAccount.dateLabel}
                      </span>
                    )}
                    {isCommercialAccount(activeRelayAccount.username) && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                        🏪 홍보·상업 추정
                      </span>
                    )}
                  </div>
                </div>

                {isHourlyWarning && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold leading-relaxed">
                    ⚠️ 최근 1시간 동안 {hourlyCount}명을 정리했습니다. 인스타 일시 차단 방지를 위해 30분~1시간 쉬었다 이어서 정리하는 것을 권장합니다!
                  </div>
                )}

                {/* STEP 1: 인스타 프로필 열기 */}
                <a
                  href={activeRelayAccount.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handleRelayOpenProfile(false)}
                  className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-sm ${
                    !relayAutoAdvance && relayOpenedCurrent
                      ? 'bg-pink-50 text-pink-700 border border-pink-200'
                      : 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white'
                  }`}
                >
                  <span>
                    {relayAutoAdvance
                      ? '⚡ 인스타 열기 (자동 완료 · 다음 대기)'
                      : '1. 인스타 프로필 열기 (직접 언팔)'}
                  </span>
                  <ExternalLink size={16} />
                </a>

                {/* STEP 2: 완료 / 유지 / 건너뛰기 */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleRelayComplete}
                    className={`py-3 px-3 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition active:scale-95 ${
                      !relayAutoAdvance && relayOpenedCurrent
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md ring-2 ring-emerald-200'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    <CheckCircle2 size={16} /> {relayAutoAdvance ? '완료만 체크 →' : '2. 완료 · 다음 →'}
                  </button>

                  <button
                    type="button"
                    onClick={handleRelayWhitelist}
                    className="py-3 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition active:scale-95"
                  >
                    <Star size={15} /> ⭐ 유지 · 다음
                  </button>
                </div>

                {undoneCandidates.length > 1 && (
                  <button
                    type="button"
                    onClick={handleRelaySkip}
                    className="w-full py-1.5 text-xs font-bold text-slate-400 hover:text-slate-600 flex items-center justify-center gap-1"
                  >
                    <SkipForward size={13} /> 일단 건너뛰기
                  </button>
                )}

                {/* PC 키보드 단축키 안내 */}
                <div className="hidden sm:flex items-center justify-center gap-2 pt-2 border-t border-slate-100 text-[10px] font-bold text-slate-400">
                  <span>⌨️ 단축키:</span>
                  <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">Space</kbd> 열기</span>
                  <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">→</kbd> 완료</span>
                  <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">S</kbd> 유지</span>
                  <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">↓</kbd> 건너뛰기</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
