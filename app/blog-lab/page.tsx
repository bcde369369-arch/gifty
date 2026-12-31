/* eslint-disable */
// @ts-nocheck
'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Search,
  CheckCircle2,
  RefreshCw,
  Zap,
  Menu,
  X,
  FileCheck,
  Award,
  Video,
  ExternalLink,
  Loader2,
  Trophy,
  ChevronRight,
  Activity,
  Info,
  FileEdit,
  Swords,
  Globe,
  Square,
  History,
  AlertTriangle
} from 'lucide-react';
import CoupangSupportCard from '@/components/CoupangSupportCard';
import BlogRankingView from '@/components/BlogRankingView';
import GoogleSeoLabView from '@/components/GoogleSeoLabView';
import NaverPrePublishStudio from '@/components/NaverPrePublishStudio';
import NaverBlogVsView from '@/components/NaverBlogVsView';
import CrossEngineMatrixView from '@/components/CrossEngineMatrixView';
import NaverPostDeepModal from '@/components/NaverPostDeepModal';
import {
  PostAnalysisItem,
  BlogAnalysisResult,
  extractNaverBlogId,
  fetchRealNaverBlogAnalysis,
  generateSmartBlogAnalysis,
  checkNaverPostRank,
  recomputeBlogMetricsFromLiveRanks,
  buildNaverRewriteQueue,
  applySnapshotDiffs,
  saveNaverSnapshot,
} from '@/lib/blogRssAnalyzer';
import { calculateMyBlogRankEstimate } from '@/lib/blogRankingData';

type NaverLabTab = 'audit' | 'prepublish' | 'vs' | 'matrix' | 'ranking';

export default function BlogAnalyticsLabPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [blogIdInput, setBlogIdInput] = useState('masining');
  const blogIdInputRef = useRef('masining');
  blogIdInputRef.current = blogIdInput;

  const [postLimit, setPostLimit] = useState<30 | 50 | 100>(50);
  const [visibleCount, setVisibleCount] = useState<number>(30);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingStatus, setAnalyzingStatus] = useState('정밀 분석 중...');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<PostAnalysisItem | null>(null);

  // 실시간 네이버 검색 순위 4병렬 추적 상태 + 중지 제어 + Race Condition 방지
  const [isCheckingRanks, setIsCheckingRanks] = useState(false);
  const [rankingProgress, setRankingProgress] = useState<{ current: number; total: number } | null>(null);
  const [singleCheckingId, setSingleCheckingId] = useState<string | null>(null);
  const rankAbortRef = useRef<boolean>(false);
  const analyzeSeqRef = useRef<number>(0);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 최상위 검색엔진 스위처 & 네이버 내부 5대 탭
  const [searchEngineTab, setSearchEngineTab] = useState<'naver' | 'google'>('google');
  const [labMainTab, setLabMainTab] = useState<NaverLabTab>('audit');

  // 현재 분석된 블로그 데이터
  const [blogData, setBlogData] = useState<BlogAnalysisResult | null>(null);

  // URL 쿼리 파라미터 (?tab=naver&sub=prepublish|vs|matrix|ranking|audit)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') || params.get('engine');
      const sub = params.get('sub') as NaverLabTab | null;
      if (tab === 'naver') setSearchEngineTab('naver');
      else if (tab === 'google') setSearchEngineTab('google');
      if (sub && ['audit', 'prepublish', 'vs', 'matrix', 'ranking'].includes(sub)) {
        setLabMainTab(sub);
      }
    }
  }, []);

  // 발행일 YYYY.MM.DD 포맷터
  const formatDateToDot = (dateStr?: string): string => {
    if (!dateStr) return '-';
    if (/^\d{4}\.\d{2}\.\d{2}$/.test(dateStr)) return dateStr;
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
      }
    } catch {}
    return dateStr;
  };

  // 블로그 분석 함수 (30/50/100편 확장 수집 지원 + Race Condition 방지)
  const analyzeBlog = useCallback(async (targetId?: string, customLimit?: 30 | 50 | 100) => {
    const rawId = (targetId ?? blogIdInputRef.current).trim();
    const id = extractNaverBlogId(rawId);
    const effectiveLimit = customLimit ?? postLimit;

    if (!id) {
      alert('올바른 네이버 블로그 ID 또는 블로그 링크를 입력해주세요!\n예: masining 또는 https://blog.naver.com/masining');
      return;
    }

    const requestSeq = ++analyzeSeqRef.current;
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    rankAbortRef.current = true;
    setIsCheckingRanks(false);
    setRankingProgress(null);
    setSelectedPost(null);

    setBlogIdInput(id);
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalyzingStatus(`최신 포스팅 최대 ${effectiveLimit}편 실시간 수집 중...`);

    try {
      const realData = await fetchRealNaverBlogAnalysis(id, effectiveLimit);
      if (requestSeq !== analyzeSeqRef.current) return;
      if (realData && realData.posts.length > 0) {
        setBlogData(realData);
        setVisibleCount(Math.min(30, realData.posts.length));
        setIsAnalyzing(false);
        return;
      }
    } catch (e) {
      console.warn('Realtime fetch warning:', e);
    }

    if (requestSeq !== analyzeSeqRef.current) return;

    // 네트워크/비공개 폴백
    fallbackTimerRef.current = setTimeout(() => {
      if (requestSeq !== analyzeSeqRef.current) return;
      const fallbackData = generateSmartBlogAnalysis(id);
      setBlogData(fallbackData);
      setVisibleCount(30);
      setAnalysisError('실시간 RSS 수집이 지연되어 샘플 분석으로 표시 중입니다. 잠시 후 다시 시도해주세요.');
      setIsAnalyzing(false);
      fallbackTimerRef.current = null;
    }, 250);
  }, [postLimit]);

  useEffect(() => {
    analyzeBlog('masining', 50);
    return () => {
      analyzeSeqRef.current++;
      rankAbortRef.current = true;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 수집 편수(30/50/100) 변경 핸들러
  const handleChangePostLimit = (nextLimit: 30 | 50 | 100) => {
    setPostLimit(nextLimit);
    analyzeBlog(blogIdInput, nextLimit);
  };

  // 4병렬 고속 전체 포스팅 실시간 진단 + 스냅샷 변동 비교 + 중지/전환 안전 보호
  const handleCheckAllRanks = async () => {
    if (!blogData || isCheckingRanks) return;
    const scanBlogId = blogData.blogId;
    const scanSeq = analyzeSeqRef.current;

    rankAbortRef.current = false;
    setIsCheckingRanks(true);

    const totalToTrack = blogData.posts.length;
    setRankingProgress({ current: 0, total: totalToTrack });

    const updatedPosts = [...blogData.posts];
    let completed = 0;
    const CONCURRENCY = 4;

    const worker = async (startIdx: number) => {
      for (let i = startIdx; i < totalToTrack; i += CONCURRENCY) {
        if (rankAbortRef.current || scanSeq !== analyzeSeqRef.current) break;
        const post = updatedPosts[i];
        try {
          const rankResult = await checkNaverPostRank(scanBlogId, post);
          if (scanSeq !== analyzeSeqRef.current) break;
          updatedPosts[i] = {
            ...post,
            searchKeyword: rankResult.keyword,
            naverRank: rankResult.detectedRank,
            naverRankStatus: rankResult.rankStatus,
            rankText: rankResult.rankText,
            statusBadge: rankResult.statusBadge,
            diagnosticNote: rankResult.diagnosticNote,
            detectedSection: rankResult.detectedSection,
            isIndexed: rankResult.isIndexed,
            indexedRank: rankResult.indexedRank,
            unifiedExposed: rankResult.unifiedExposed,
            mobileUnifiedExposed: rankResult.mobileUnifiedExposed,
            mobileUnifiedRank: rankResult.mobileUnifiedRank,
            mobileUnifiedSection: rankResult.mobileUnifiedSection,
            pcUnifiedExposed: rankResult.pcUnifiedExposed,
            pcUnifiedRank: rankResult.pcUnifiedRank,
            pcUnifiedSection: rankResult.pcUnifiedSection,
            blogTabRank: rankResult.blogTabRank,
            hasAiBriefing: rankResult.hasAiBriefing,
            hasSmartBlock: rankResult.hasSmartBlock,
            serpBlocks: rankResult.serpBlocks,
            naverUnifiedMobileUrl: rankResult.naverUnifiedMobileUrl,
            naverUnifiedPcUrl: rankResult.naverUnifiedPcUrl,
            naverBlogKeywordUrl: rankResult.naverBlogKeywordUrl,
            naverSearchUrl: rankResult.naverSearchUrl,
            naverBlogSearchUrl: rankResult.naverBlogSearchUrl,
          };
        } catch (err) {
          console.warn(`Rank check error for post ${i}:`, err);
        } finally {
          completed++;
          if (scanSeq === analyzeSeqRef.current) {
            setRankingProgress({ current: completed, total: totalToTrack });
            // 중간 진행 상황 실시간 반영 (4건마다)
            if (completed % 4 === 0 || completed === totalToTrack) {
              setBlogData((prev) =>
                prev && prev.blogId === scanBlogId
                  ? recomputeBlogMetricsFromLiveRanks(prev, [...updatedPosts])
                  : prev
              );
            }
          }
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, (_, idx) => worker(idx)));

    // 스캔 중 다른 블로그로 전환된 경우 stale 데이터 덮어쓰기 원천 차단
    if (scanSeq !== analyzeSeqRef.current) {
      return;
    }

    const wasAborted = rankAbortRef.current;
    // 전체 완료 시에만 직전 스냅샷 대비 Diff 계산 및 새 스냅샷 덮어쓰기 (중단 시 기존 스냅샷 보존)
    if (!wasAborted) {
      const { posts: diffAppliedPosts, meta: snapshotMeta } = applySnapshotDiffs(scanBlogId, updatedPosts);
      saveNaverSnapshot(scanBlogId, diffAppliedPosts);

      setBlogData((prev) => {
        if (!prev || prev.blogId !== scanBlogId) return prev;
        const recomputed = recomputeBlogMetricsFromLiveRanks(prev, diffAppliedPosts);
        return {
          ...recomputed,
          snapshotMeta,
        };
      });
    } else {
      setBlogData((prev) =>
        prev && prev.blogId === scanBlogId
          ? recomputeBlogMetricsFromLiveRanks(prev, [...updatedPosts])
          : prev
      );
    }

    setIsCheckingRanks(false);
    setRankingProgress(null);
  };

  // 단일 포스팅 실시간 재진단
  const handleCheckSingleRank = async (post: PostAnalysisItem, customKeyword?: string) => {
    if (!blogData || singleCheckingId || isCheckingRanks) return;
    const targetBlogId = blogData.blogId;
    const requestSeq = analyzeSeqRef.current;
    setSingleCheckingId(post.id);

    const postToCheck = customKeyword ? { ...post, searchKeyword: customKeyword } : post;
    try {
      const rankResult = await checkNaverPostRank(targetBlogId, postToCheck);
      if (requestSeq !== analyzeSeqRef.current) return;

      setBlogData((prev) => {
        if (!prev || prev.blogId !== targetBlogId) return prev;
        const updatedPosts = prev.posts.map((p) =>
          p.id === post.id
            ? {
                ...p,
                searchKeyword: rankResult.keyword,
                naverRank: rankResult.detectedRank,
                naverRankStatus: rankResult.rankStatus,
                rankText: rankResult.rankText,
                statusBadge: rankResult.statusBadge,
                diagnosticNote: rankResult.diagnosticNote,
                detectedSection: rankResult.detectedSection,
                isIndexed: rankResult.isIndexed,
                indexedRank: rankResult.indexedRank,
                unifiedExposed: rankResult.unifiedExposed,
                mobileUnifiedExposed: rankResult.mobileUnifiedExposed,
                mobileUnifiedRank: rankResult.mobileUnifiedRank,
                mobileUnifiedSection: rankResult.mobileUnifiedSection,
                pcUnifiedExposed: rankResult.pcUnifiedExposed,
                pcUnifiedRank: rankResult.pcUnifiedRank,
                pcUnifiedSection: rankResult.pcUnifiedSection,
                blogTabRank: rankResult.blogTabRank,
                hasAiBriefing: rankResult.hasAiBriefing,
                hasSmartBlock: rankResult.hasSmartBlock,
                serpBlocks: rankResult.serpBlocks,
                naverUnifiedMobileUrl: rankResult.naverUnifiedMobileUrl,
                naverUnifiedPcUrl: rankResult.naverUnifiedPcUrl,
                naverBlogKeywordUrl: rankResult.naverBlogKeywordUrl,
                naverSearchUrl: rankResult.naverSearchUrl,
                naverBlogSearchUrl: rankResult.naverBlogSearchUrl,
              }
            : p
        );
        return recomputeBlogMetricsFromLiveRanks(prev, updatedPosts);
      });
    } catch (e) {
      console.warn('Single rank check failed:', e);
    } finally {
      setSingleCheckingId(null);
    }
  };

  // 실본문 딥-진단 모달에서 실측 데이터로 포스팅 행 갱신
  const handleHydratePost = useCallback((postId: string, patch: Partial<PostAnalysisItem>) => {
    setBlogData((prev) => {
      if (!prev) return prev;
      const nextPosts = prev.posts.map((p) => (p.id === postId ? { ...p, ...patch } : p));
      return recomputeBlogMetricsFromLiveRanks(prev, nextPosts);
    });
    setSelectedPost((prev) => (prev && prev.id === postId ? { ...prev, ...patch } : prev));
  }, []);

  const rewriteQueue = useMemo(
    () => (blogData ? buildNaverRewriteQueue(blogData.posts) : []),
    [blogData]
  );

  const displayedPosts = useMemo(
    () => (blogData ? blogData.posts.slice(0, visibleCount) : []),
    [blogData, visibleCount]
  );

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 selection:bg-indigo-200 flex flex-col">
      {/* Navigation */}
      <nav className="w-full bg-white/90 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-xl transform rotate-3">
              <Sparkles className="text-white" size={20} />
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-800">
              Gifty<span className="text-indigo-600">.</span>
            </span>
          </Link>
          <div className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <Link href="/" className="hover:text-indigo-600 transition-colors">홈</Link>
            <Link href="/guide" className="hover:text-indigo-600 transition-colors text-indigo-600 font-extrabold flex items-center gap-1">꿀팁 가이드 📚</Link>
            <Link href="/blog-lab" className="text-indigo-600 font-extrabold hover:text-indigo-700 transition-colors flex items-center gap-1">
              블로그 연구소 🔬
            </Link>
            <Link href="/remove-bg" className="hover:text-indigo-600 transition-colors text-purple-600 font-extrabold">
              이미지 스튜디오 🎨
            </Link>
            <Link href="/neighbor" className="hover:text-emerald-700 transition-colors text-emerald-600 font-extrabold flex items-center gap-1">
              이웃 소통 지표 📊
            </Link>
            <Link href="/insta-unfollow" className="hover:text-rose-700 transition-colors text-rose-600 font-extrabold flex items-center gap-1">
              인스타 언팔 💔
            </Link>
            <Link href="/about" className="hover:text-indigo-600 transition-colors text-slate-600">서비스 소개</Link>
            <Link href="/community" className="hover:text-indigo-600 transition-colors text-slate-600 flex items-center gap-1">
              커뮤니티 💬
            </Link>
          </div>
          <button
            className="md:hidden text-slate-500 hover:text-slate-800"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-100 shadow-md w-full flex flex-col p-4 gap-2 text-sm font-bold absolute top-16 left-0 z-50">
            <Link href="/" className="text-slate-700 hover:text-indigo-600 p-3 rounded-xl hover:bg-slate-50">홈</Link>
            <Link href="/guide" className="text-indigo-600 bg-indigo-50 p-3 rounded-xl font-black">꿀팁 가이드 📚</Link>
            <Link href="/about" className="text-slate-700 hover:text-indigo-600 p-3 rounded-xl hover:bg-slate-50">서비스 소개 ℹ️</Link>
            <Link href="/blog-lab" className="text-indigo-600 bg-indigo-50 p-3 rounded-xl font-black">블로그 연구소 🔬</Link>
            <Link href="/remove-bg" className="text-purple-600 hover:bg-purple-50 p-3 rounded-xl font-black">이미지 스튜디오 🎨</Link>
            <Link href="/neighbor" className="text-emerald-600 hover:bg-emerald-50 p-3 rounded-xl font-black">이웃 소통 지표 📊</Link>
            <Link href="/community" className="text-slate-700 hover:bg-slate-50 p-3 rounded-xl">커뮤니티 💬</Link>
            <Link href="/experience-diary" className="text-blue-600 hover:bg-blue-50 p-3 rounded-xl">체험단 매니저 📋</Link>
            <Link href="/insta-unfollow" className="text-rose-600 hover:bg-rose-50 p-3 rounded-xl font-black">인스타 언팔 확인기 💔</Link>
            <Link href="/sticker" className="text-pink-600 hover:bg-pink-50 p-3 rounded-xl">블로그 스티커 🎨</Link>
          </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
        {/* [최상위 검색엔진 스위처] 구글 글 누락 점검 vs 네이버 블로그 연구소 v2.0 */}
        <div className="bg-slate-900/95 backdrop-blur-md p-1.5 sm:p-2 rounded-3xl border border-slate-800 shadow-xl flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchEngineTab('google')}
            className={`flex-1 py-3 sm:py-3.5 px-3 sm:px-5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
              searchEngineTab === 'google'
                ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 text-white shadow-lg shadow-blue-500/25 scale-[1.01]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-300 animate-pulse shrink-0"></span>
            <span>🔵 구글 글 누락 점검</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-white/20 text-white hidden md:inline-block">
              실시간 색인 O/X
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSearchEngineTab('naver')}
            className={`flex-1 py-3 sm:py-3.5 px-3 sm:px-5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
              searchEngineTab === 'naver'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 scale-[1.01]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-pulse shrink-0"></span>
            <span>🟢 네이버 블로그 연구소</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-white/20 text-white hidden md:inline-block">
              v2.0 실본문·경쟁비교
            </span>
          </button>
        </div>

        {/* 구글 웹 SEO 전용 화면 */}
        {searchEngineTab === 'google' && (
          <GoogleSeoLabView
            initialNaverBlogId={blogIdInput}
            initialNaverPosts={blogData?.posts}
          />
        )}

        {/* 네이버 블로그 연구소 v2.0 화면 */}
        {searchEngineTab === 'naver' && (
          <>
            {/* 네이버 5대 전문 연구실 네비게이션 바 */}
            <div className="grid grid-cols-2 sm:grid-cols-5 p-1.5 bg-white rounded-2xl shadow-sm border border-slate-200/90 gap-1.5">
              {[
                { id: 'audit', label: '1:1 정밀 진단', badge: 'v2.0', icon: Activity },
                { id: 'prepublish', label: '발행 전 검수', badge: 'NEW', icon: FileEdit },
                { id: 'vs', label: '경쟁 VS 대결', badge: 'LIVE', icon: Swords },
                { id: 'matrix', label: '네이버×구글', badge: '독점', icon: Globe },
                { id: 'ranking', label: '파워 랭킹', badge: 'G-Power', icon: Trophy },
              ].map((t) => {
                const Icon = t.icon;
                const active = labMainTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLabMainTab(t.id as NaverLabTab)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{t.label}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full font-black hidden lg:inline-block ${
                        active ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {t.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* [탭 2] 발행 전 원고 정밀 검수기 */}
            {labMainTab === 'prepublish' && <NaverPrePublishStudio />}

            {/* [탭 3] 경쟁 블로그 1:1 맞대결 VS 모드 */}
            {labMainTab === 'vs' && (
              <NaverBlogVsView
                defaultMyBlogId={blogIdInput}
                defaultMyBlogData={blogData}
                onSelectBlogForAudit={(targetId) => {
                  setBlogIdInput(targetId);
                  analyzeBlog(targetId, postLimit);
                  setLabMainTab('audit');
                }}
              />
            )}

            {/* [탭 4] 네이버 × 구글 통합 노출 매트릭스 */}
            {labMainTab === 'matrix' && (
              <CrossEngineMatrixView
                blogData={blogData}
                onUpdatePosts={(nextPosts) => {
                  setBlogData((prev) => (prev ? recomputeBlogMetricsFromLiveRanks(prev, nextPosts) : prev));
                }}
                onOpenDeepModal={(post) => setSelectedPost(post)}
                onJumpToGoogleLab={() => setSearchEngineTab('google')}
              />
            )}

            {/* [탭 5] 전국 블로그 파워 랭킹 */}
            {labMainTab === 'ranking' && (
              <BlogRankingView
                onSelectBlogForAudit={(targetId) => {
                  setBlogIdInput(targetId);
                  analyzeBlog(targetId, postLimit);
                  setLabMainTab('audit');
                }}
              />
            )}

            {/* [탭 1] 1:1 블로그 정밀 진단 v2.0 */}
            {labMainTab === 'audit' && (
              <>
                {/* 상단 검색 바 & 수집 편수 선택기 */}
                <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-200/80">
                  <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold mb-2">
                        <Zap size={14} className="text-indigo-600 animate-pulse" />
                        <span>G-Inspect™ v2.0 ｜ 실본문 딥-크롤링 · 1~3위 경쟁글 비교 · 스냅샷 추적</span>
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                        네이버 블로그 <span className="text-indigo-600">정밀 진단 v2.0</span>
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-500 mt-1">
                        최대 100편 확장 수집, 4병렬 실시간 스마트블록 진단, 실본문 금칙어/형태소 크롤링과 1~3위 스펙 비교를 무료로 제공합니다.
                      </p>
                    </div>

                    {/* 검색 인풋 */}
                    <div className="w-full md:w-auto flex flex-col sm:flex-row gap-2 shrink-0">
                      <div className="relative min-w-[260px]">
                        <input
                          type="text"
                          value={blogIdInput}
                          onChange={(e) => setBlogIdInput(e.target.value)}
                          onFocus={(e) => e.target.select()}
                          onKeyDown={(e) => e.key === 'Enter' && analyzeBlog(blogIdInput, postLimit)}
                          placeholder="네이버 블로그 ID 또는 주소 (예: masining)"
                          className="w-full pl-10 pr-9 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                        />
                        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        {blogIdInput && (
                          <button
                            type="button"
                            onClick={() => setBlogIdInput('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                            title="입력 내용 지우기"
                          >
                            <X size={15} />
                          </button>
                        )}
                      </div>
                      <button
                        onClick={() => analyzeBlog(blogIdInput, postLimit)}
                        disabled={isAnalyzing}
                        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 shrink-0"
                      >
                        {isAnalyzing ? (
                          <>
                            <RefreshCw size={16} className="animate-spin" />
                            <span>{analyzingStatus || '분석 중...'}</span>
                          </>
                        ) : (
                          <>
                            <Zap size={16} />
                            <span>정밀 분석</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 수집 편수(30/50/100) 선택기 + 빠른 샘플 */}
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mt-4 pt-4 border-t border-slate-100 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-400">수집 범위:</span>
                      <div className="inline-flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                        {([30, 50, 100] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => handleChangePostLimit(cnt)}
                            disabled={isAnalyzing}
                            className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                              postLimit === cnt
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            최근 {cnt}편
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => analyzeBlog('masining', postLimit)}
                        className={`px-3 py-1 rounded-lg font-bold transition-all ${
                          blogIdInput.toLowerCase() === 'masining'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-slate-100 hover:bg-indigo-50 text-slate-600'
                        }`}
                      >
                        ⭐ 인포네비 (masining)
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {blogData?.isRealData && (
                        <span className="text-emerald-700 font-black bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                          ✅ 실시간 RSS/프로필 {blogData.posts.length}편 수집 완료
                        </span>
                      )}
                    </div>
                  </div>

                  {analysisError && (
                    <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold flex items-center justify-between">
                      <span>⚠️ {analysisError}</span>
                      <button onClick={() => setAnalysisError(null)} className="text-rose-500 hover:text-rose-700 font-black">✕</button>
                    </div>
                  )}
                </div>

                {/* 분석 결과 메인 섹션 */}
                {blogData && (
                  <div className="space-y-6">
                    {/* 섹션 1: 3단 대시보드 (실측 블로그 정보 | 게이지 지수 | 5각 레이더) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* 1-1. 블로그 기본 정보 (4 cols) */}
                      <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-bold text-slate-400">블로그 실측 프로필</span>
                            <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                              주제 집중도 {blogData.topicConsistency}%
                            </span>
                          </div>
                          <div className="flex items-center gap-3.5 mb-5 pb-5 border-b border-slate-100">
                            <div className="w-[52px] h-[52px] rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 p-0.5 shadow-md shrink-0">
                              <div className="w-12 h-12 rounded-[14px] bg-slate-900 flex items-center justify-center text-white font-black text-xl">
                                {blogData.nickname.slice(0, 1)}
                              </div>
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h2 className="text-xl font-black text-slate-900 truncate">{blogData.nickname}</h2>
                                <a
                                  href={`https://blog.naver.com/${blogData.blogId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-slate-400 hover:text-indigo-600"
                                >
                                  <ExternalLink size={14} />
                                </a>
                              </div>
                              <p className="text-xs text-indigo-600 font-bold mt-0.5">
                                {blogData.category} · @{blogData.blogId}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                              <div className="text-slate-400 font-semibold text-[11px]">이웃수</div>
                              <div className="text-base font-black text-slate-800 mt-0.5">
                                {blogData.neighborCount > 0 ? `${blogData.neighborCount.toLocaleString()}명` : '비공개'}
                              </div>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                              <div className="text-slate-400 font-semibold text-[11px]">최근 30일 발행</div>
                              <div className="text-base font-black text-indigo-600 mt-0.5">
                                {blogData.monthlyPostCount}편
                              </div>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                              <div className="text-slate-400 font-semibold text-[11px]">총 방문자수</div>
                              <div className="text-base font-black text-slate-800 mt-0.5">
                                {blogData.totalVisitors > 0 ? `${blogData.totalVisitors.toLocaleString()}명` : '비공개'}
                              </div>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                              <div className="text-slate-400 font-semibold text-[11px]">오늘 방문자 / 움짤률</div>
                              <div className="text-base font-black text-purple-600 mt-0.5">
                                {blogData.avgDailyVisitors > 0 ? `${blogData.avgDailyVisitors.toLocaleString()}명` : '-'} · {blogData.gifUsageRate}%
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between text-[11px] text-slate-400">
                          <span>분석 모수: 최근 {blogData.posts.length}편</span>
                          <span>가장 오래된 수집일: {blogData.firstPostDate}</span>
                        </div>
                      </div>

                      {/* 1-2. G-Index 실측 등급 게이지 (4 cols) */}
                      <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 flex flex-col justify-between">
                        <div>
                          {(() => {
                            const unifiedRank = calculateMyBlogRankEstimate(blogData.blogId, blogData.posts.length);
                            return (
                              <>
                                <div className="flex items-center justify-between mb-2">
                                  <div className="text-xs font-bold text-slate-400">G-Power™ 통합 지수</div>
                                  <span className="text-xs font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                                    {unifiedRank.percentile}
                                  </span>
                                </div>
                                <div className="flex items-baseline justify-between">
                                  <div className="text-2xl sm:text-3xl font-black text-slate-900">
                                    {blogData.legacyLevel}
                                    <span className="text-base font-bold text-slate-400 ml-1.5">
                                      ({blogData.legacyLevelScore}점)
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setLabMainTab('vs')}
                                    className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center gap-0.5 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors"
                                  >
                                    <span>⚔️ 경쟁 VS</span>
                                    <ChevronRight size={13} />
                                  </button>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-1 mb-4">
                                  실시간 순위 진단 완료 시 실제 1페이지 노출률이 등급에 즉시 합산됩니다.
                                </p>
                              </>
                            );
                          })()}

                          <div className="relative flex flex-col items-center justify-center pt-1">
                            <svg viewBox="0 0 200 115" className="w-56 h-auto">
                              <defs>
                                <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                  <stop offset="0%" stopColor="#ef4444" />
                                  <stop offset="25%" stopColor="#f59e0b" />
                                  <stop offset="50%" stopColor="#10b981" />
                                  <stop offset="75%" stopColor="#06b6d4" />
                                  <stop offset="100%" stopColor="#3b82f6" />
                                </linearGradient>
                              </defs>
                              <path
                                d="M 20 100 A 80 80 0 0 1 180 100"
                                fill="none"
                                stroke="#e2e8f0"
                                strokeWidth="16"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 20 100 A 80 80 0 0 1 180 100"
                                fill="none"
                                stroke="url(#gaugeGradient)"
                                strokeWidth="16"
                                strokeLinecap="round"
                              />
                              <g transform="translate(100, 100)">
                                <g transform={`rotate(${-180 + (blogData.legacyLevelScore / 100) * 180})`}>
                                  <line x1="0" y1="0" x2="62" y2="0" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
                                  <circle cx="0" cy="0" r="7" fill="#0f172a" />
                                  <circle cx="0" cy="0" r="3" fill="#ffffff" />
                                </g>
                              </g>
                              <text x="20" y="114" fontSize="9" fill="#94a3b8" fontWeight="bold">일반</text>
                              <text x="65" y="38" fontSize="9" fill="#f59e0b" fontWeight="bold">준최2</text>
                              <text x="100" y="24" fontSize="9" fill="#10b981" fontWeight="bold">준최5</text>
                              <text x="160" y="114" fontSize="9" fill="#3b82f6" fontWeight="bold">최적화</text>
                            </svg>
                          </div>
                        </div>

                        <div className="mt-2 text-center">
                          <span className="text-[11px] text-slate-500 font-medium">
                            주제 집중도 · 활동성 · 실측 노출률 실시간 연동
                          </span>
                        </div>
                      </div>

                      {/* 1-3. 블로그 성장 균형도 5각 레이더 (4 cols) */}
                      <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-xs font-bold text-slate-400">블로그 5대 성장 균형도</div>
                            <span className="text-xs font-black text-pink-600 bg-pink-50 px-2 py-0.5 rounded">
                              종합 {blogData.radarScores.totalBalance}점
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mb-1">
                            품질({blogData.radarScores.quality}) · 노출({blogData.radarScores.exposure}) · 소통({blogData.radarScores.communication}) · 유입({blogData.radarScores.inflow}) · 활동({blogData.radarScores.activity})
                          </p>

                          <div className="flex justify-center items-center py-1">
                            <svg viewBox="0 0 200 200" className="w-48 h-auto">
                              {[0.33, 0.66, 1].map((scale, sIdx) => {
                                const r = 65 * scale;
                                const points = [
                                  [100, 100 - r],
                                  [100 + r * 0.95, 100 - r * 0.31],
                                  [100 + r * 0.59, 100 + r * 0.81],
                                  [100 - r * 0.59, 100 + r * 0.81],
                                  [100 - r * 0.95, 100 - r * 0.31]
                                ].map((pt) => pt.join(',')).join(' ');
                                return <polygon key={sIdx} points={points} fill="none" stroke="#e2e8f0" strokeWidth="1" />;
                              })}

                              {(() => {
                                const qR = 65 * (blogData.radarScores.quality / 100);
                                const eR = 65 * (blogData.radarScores.exposure / 100);
                                const cR = 65 * (blogData.radarScores.communication / 100);
                                const iR = 65 * (blogData.radarScores.inflow / 100);
                                const aR = 65 * (blogData.radarScores.activity / 100);
                                const dataPoints = [
                                  [100, 100 - qR],
                                  [100 + eR * 0.95, 100 - eR * 0.31],
                                  [100 + cR * 0.59, 100 + cR * 0.81],
                                  [100 - iR * 0.59, 100 + iR * 0.81],
                                  [100 - aR * 0.95, 100 - aR * 0.31]
                                ].map((pt) => pt.join(',')).join(' ');
                                return (
                                  <polygon
                                    points={dataPoints}
                                    fill="#f43f5e"
                                    fillOpacity="0.25"
                                    stroke="#f43f5e"
                                    strokeWidth="2.5"
                                  />
                                );
                              })()}

                              <text x="100" y="24" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">품질</text>
                              <text x="175" y="80" textAnchor="start" fontSize="10" fill="#475569" fontWeight="bold">노출</text>
                              <text x="145" y="172" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">소통</text>
                              <text x="55" y="172" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">유입</text>
                              <text x="25" y="80" textAnchor="end" fontSize="10" fill="#475569" fontWeight="bold">활동</text>
                            </svg>
                          </div>
                        </div>

                        <div className="flex justify-between text-[11px] text-slate-500 font-semibold px-2">
                          <span>평균 글자: {blogData.avgCharCount.toLocaleString()}자</span>
                          <span>평균 사진: {blogData.avgImageCount}장</span>
                        </div>
                      </div>
                    </div>

                    {/* 섹션 2: 최근 30개 글 노출 히트맵 + 4병렬 고속 진단 + 스냅샷 변동 배너 */}
                    <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-200/80 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                              <FileCheck size={20} className="text-indigo-600" />
                              <span>실시간 네이버 통합검색 실노출 현황판</span>
                            </h3>
                            <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                              G-Inspect™ v3.0 · 모바일+PC 통검 동시 검증
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            <strong>G-Inspect™ v3.0</strong>: 실제 네이버 <strong>모바일·PC 통합검색(스마트블록·인기글·AI 브리핑)</strong> 노출 여부와 <strong>블로그탭·제목색인</strong>을 동시에 분리 검증합니다.
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {isCheckingRanks ? (
                            <button
                              type="button"
                              onClick={() => {
                                rankAbortRef.current = true;
                              }}
                              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5"
                            >
                              <Square size={13} />
                              <span>진단 중지 ({rankingProgress?.current}/{rankingProgress?.total})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleCheckAllRanks}
                              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl text-xs font-black shadow-sm transition-all flex items-center gap-1.5 active:scale-95"
                            >
                              <RefreshCw size={14} />
                              <span>⚡ 전체 {blogData.posts.length}편 4병렬 실시간 진단</span>
                            </button>
                          )}
                          <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                            통검 노출 {blogData.tileStats.rank1 + blogData.tileStats.rank2_30} / {blogData.recent30Tiles.length}건
                          </span>
                        </div>
                      </div>

                      {/* 스냅샷 변동 알림 배너 */}
                      {blogData.snapshotMeta?.prevSavedAt && (
                        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 text-indigo-950 font-bold">
                            <History size={15} className="text-indigo-600" />
                            <span>
                              직전 진단 스냅샷({new Date(blogData.snapshotMeta.prevSavedAt).toLocaleString('ko-KR')}) 대비 변동 추적 활성
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-black">
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                              ▲ 상승/복구 {blogData.snapshotMeta.improvedCount}건
                            </span>
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700">
                              ▼ 하락/이탈 {blogData.snapshotMeta.droppedCount}건
                            </span>
                            {blogData.snapshotMeta.newMissingCount > 0 && (
                              <span className="px-2 py-0.5 rounded bg-red-600 text-white">
                                🚨 신규 누락 {blogData.snapshotMeta.newMissingCount}건
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* 30개 히트맵 타일 */}
                      <div className="py-2">
                        <div className="grid grid-cols-6 sm:grid-cols-10 gap-2.5 max-w-2xl mx-auto">
                          {blogData.recent30Tiles.map((status, idx) => {
                            const post = blogData.posts[idx];
                            const isRank1 = status === 'rank1';
                            const isRankTop = status === 'rank2_5' || status === 'rank6_30' || status === 'rank2_30';
                            const isSmartblockMiss = status === 'smartblock_miss' || status === 'rank30plus';
                            const isTotalMissing = status === 'total_missing' || status === 'missing';
                            const isCheckFailed = status === 'check_failed';

                            return (
                              <div
                                key={idx}
                                title={
                                  post
                                    ? `#${idx + 1} [${post.searchKeyword || ''}]: ${post.rankText || '진단 대기'}${post.diagnosticNote ? ` — ${post.diagnosticNote}` : ''} (클릭 시 딥진단)`
                                    : `#${idx + 1}`
                                }
                                onClick={() => post && setSelectedPost(post)}
                                className={`h-9 sm:h-10 rounded-xl flex flex-col items-center justify-center font-black text-xs transition-all hover:scale-110 cursor-pointer shadow-sm ${
                                  isRank1
                                    ? 'bg-rose-500 text-white ring-2 ring-rose-200'
                                    : isRankTop
                                    ? 'bg-emerald-500 text-white'
                                    : isSmartblockMiss
                                    ? 'bg-amber-400 text-amber-950 ring-1 ring-amber-300'
                                    : isTotalMissing
                                    ? 'bg-red-600 text-white'
                                    : isCheckFailed
                                    ? 'bg-slate-400 text-white'
                                    : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                                }`}
                              >
                                <span>{idx + 1}</span>
                                <span className="text-[9px] opacity-90 leading-none">
                                  {isRank1 ? '1위' : isRankTop ? '통검' : isSmartblockMiss ? '탭만' : isTotalMissing ? '누락' : isCheckFailed ? '재시도' : '대기'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 타일 범례 */}
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-slate-100">
                        <div className="flex items-center gap-4 flex-wrap">
                          <span className="flex items-center gap-1.5 font-bold text-slate-700">
                            <span className="w-3 h-3 rounded bg-rose-500" /> 🥇 통검 1위 ({blogData.tileStats.rank1})
                          </span>
                          <span className="flex items-center gap-1.5 font-bold text-slate-700">
                            <span className="w-3 h-3 rounded bg-emerald-500" /> ✅ 통검 노출 ({blogData.tileStats.rank2_30})
                          </span>
                          <span className="flex items-center gap-1.5 font-bold text-amber-900">
                            <span className="w-3 h-3 rounded bg-amber-400" /> 🟡 통검 미노출/블로그탭 ({blogData.tileStats.smartblock_miss})
                          </span>
                          <span className="flex items-center gap-1.5 font-bold text-red-700">
                            <span className="w-3 h-3 rounded bg-red-600" /> 🔴 완전 누락 ({blogData.tileStats.total_missing})
                          </span>
                          <span className="flex items-center gap-1.5 font-medium text-slate-500">
                            <span className="w-3 h-3 rounded bg-slate-200" /> ⚪ 대기 ({blogData.tileStats.pending})
                          </span>
                        </div>
                        <span className="text-indigo-600 font-bold flex items-center gap-1">
                          <Info size={14} /> 타일 클릭 시 해당 글 실본문 딥진단 &amp; 1~3위 비교 모달이 열립니다.
                        </span>
                      </div>
                    </div>

                    {/* 섹션 2.5: 우선순위 리라이팅/복구 액션 큐 */}
                    {rewriteQueue.length > 0 && (
                      <div className="bg-gradient-to-br from-rose-50/60 via-white to-amber-50/70 rounded-3xl p-6 border border-amber-200/80 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <AlertTriangle size={18} className="text-amber-600" />
                            <span>우선순위 리라이팅 · 복구 추천 TOP {rewriteQueue.length}</span>
                          </h3>
                          <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">
                            손보면 순위가 가장 빨리 오를 글
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {rewriteQueue.map((item) => {
                            const targetPost = blogData.posts.find((p) => p.id === item.postId);
                            return (
                              <div
                                key={item.postId}
                                className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col justify-between gap-2.5 shadow-sm"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span
                                      className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                        item.severity === 'critical'
                                          ? 'bg-red-100 text-red-700'
                                          : item.severity === 'high'
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-indigo-100 text-indigo-700'
                                      }`}
                                    >
                                      {item.badge}
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-400">#{item.postIndex}</span>
                                  </div>
                                  <div className="text-xs font-extrabold text-slate-900 line-clamp-1">
                                    {item.title}
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{item.reason}</p>
                                </div>
                                {targetPost && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPost(targetPost)}
                                    className="w-full py-2 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl text-[11px] font-black transition-colors flex items-center justify-center gap-1"
                                  >
                                    <Zap size={12} /> 실본문 딥진단 &amp; 1~3위 비교
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 섹션 3: Gifty 체류시간 & 체험단 처방전 */}
                    <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 rounded-3xl p-6 sm:p-7 border border-indigo-200 shadow-sm space-y-5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles size={20} className="text-indigo-600" />
                          <h3 className="text-lg font-black text-indigo-950">
                            Gifty 전담 분석관의 [체류시간 &amp; 체험단] 처방전
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLabMainTab('prepublish')}
                          className="text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-1.5 rounded-full shadow-sm transition-colors"
                        >
                          ✍️ 다음 글 발행 전 미리 검수하기 &rarr;
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-indigo-100 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 font-black text-slate-800 text-sm mb-2">
                              <Video size={16} className="text-purple-600" />
                              <span>체류시간 및 미디어 밸런스 처방</span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed mb-3">
                              {blogData.prescription.dwellDiagnosis}
                            </p>
                            <div className="p-3 bg-purple-50 rounded-xl text-xs text-purple-900 font-semibold">
                              💡 {blogData.prescription.gifTip}
                            </div>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                            <Link
                              href="/"
                              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-sm transition-colors"
                            >
                              무료 움짤 만들러 가기 &rarr;
                            </Link>
                            <Link
                              href="/sticker"
                              className="px-4 py-2 bg-pink-50 hover:bg-pink-100 text-pink-700 font-extrabold text-xs rounded-xl border border-pink-200 transition-colors"
                            >
                              요약 스티커 만들기 &rarr;
                            </Link>
                          </div>
                        </div>

                        <div className="bg-white/90 backdrop-blur-sm p-5 rounded-2xl border border-indigo-100 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 font-black text-slate-800 text-sm mb-2">
                              <Award size={16} className="text-amber-600" />
                              <span>{blogData.legacyLevel} 등급 기준 체험단 선정 예측률</span>
                            </div>
                            <div className="space-y-2 text-xs mt-3">
                              <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl">
                                <span className="font-bold text-slate-700">맛집 / 카페 방문형 체험단</span>
                                <span className="font-black text-emerald-600">{blogData.prescription.foodExperienceRate}%</span>
                              </div>
                              <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl">
                                <span className="font-bold text-slate-700">뷰티 / 제품 배송형 체험단</span>
                                <span className="font-black text-indigo-600">{blogData.prescription.beautyExperienceRate}%</span>
                              </div>
                              <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl">
                                <span className="font-bold text-slate-700">고단가 원고료 캠페인</span>
                                <span className="font-black text-slate-600">{blogData.prescription.feeExperienceRate}%</span>
                              </div>
                            </div>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-100">
                            <Link
                              href="/experience-diary"
                              className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center gap-1"
                            >
                              체험단 매니저 관리하기 &rarr;
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 섹션 4: 포스팅 정밀 분석 테이블 (실측 vs 추정 투명 표기 + 스냅샷 변동 + 딥진단 버튼) */}
                    <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-200/80 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                        <div>
                          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <span>최근 포스팅 정밀 분석 ({blogData.posts.length}편)</span>
                            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                              @{blogData.blogId}
                            </span>
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            각 행의 <strong>[딥진단 · 1~3위비교]</strong>를 누르면 실제 모바일 본문을 크롤링해 글자수·이미지·금칙어·댓글/공감을 <strong>진짜 실측값</strong>으로 즉시 갱신합니다.
                          </p>
                        </div>
                        <span className="text-xs font-bold text-slate-500">
                          표시 중: {displayedPosts.length} / {blogData.posts.length}편
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-400 font-bold bg-slate-50/70 text-[11px] sm:text-xs">
                              <th className="py-3 px-3 text-center">상태</th>
                              <th className="py-3 px-3">제목</th>
                              <th className="py-3 px-3 text-center text-indigo-700 font-black min-w-[260px]">
                                G-Inspect™ v3.0 통합검색 실노출 (모바일·PC)
                              </th>
                              <th className="py-3 px-3 text-center">발행일</th>
                              <th className="py-3 px-3 text-right">글자수</th>
                              <th className="py-3 px-3 text-center">사진/GIF</th>
                              <th className="py-3 px-3 text-center text-indigo-600 font-extrabold">체류</th>
                              <th className="py-3 px-3 text-center">반응(실측)</th>
                              <th className="py-3 px-3 text-center">딥진단·경쟁비교</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {displayedPosts.map((post) => (
                              <tr key={post.id} className="hover:bg-slate-50/80 transition-colors group">
                                <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                  <div className="flex flex-col items-center gap-1">
                                    <span
                                      className={`px-2 py-0.5 rounded-md font-extrabold text-[11px] ${
                                        post.isRealMetrics
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : post.status === 'good'
                                          ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                                      }`}
                                    >
                                      {post.statusText}
                                    </span>
                                    {post.isRealMetrics && (
                                      <span className="text-[9px] font-black text-emerald-600">실본문 검증</span>
                                    )}
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 max-w-[240px] sm:max-w-xs">
                                  <div className="font-bold text-slate-800 line-clamp-1 group-hover:text-indigo-600 transition-colors">
                                    {post.title}
                                  </div>
                                  {post.detectedSection && (
                                    <div className="flex items-center gap-1 flex-wrap mt-0.5">
                                      <span className="text-[10px] font-bold text-indigo-600">
                                        📍 {post.detectedSection}
                                      </span>
                                      {post.hasAiBriefing && (
                                        <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-purple-100 text-purple-700 border border-purple-200">
                                          AI 브리핑
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {post.dwellWarning && !post.isRealMetrics && (
                                    <p className="text-[11px] text-amber-600 font-medium mt-0.5 line-clamp-1">
                                      ⚠️ {post.dwellWarning}
                                    </p>
                                  )}
                                </td>

                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <div className="flex flex-col items-center gap-1.5 min-w-[210px]">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        title={post.diagnosticNote || ''}
                                        className={`px-2.5 py-1 rounded-lg font-black text-xs flex items-center gap-1 shadow-sm ${
                                          post.naverRankStatus === 'rank1'
                                            ? 'bg-rose-500 text-white ring-2 ring-rose-200'
                                            : post.naverRankStatus === 'rank2_5' ||
                                              post.naverRankStatus === 'rank6_30' ||
                                              post.naverRankStatus === 'rank2_30'
                                            ? 'bg-emerald-500 text-white'
                                            : post.naverRankStatus === 'smartblock_miss' ||
                                              post.naverRankStatus === 'rank30plus'
                                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                            : post.naverRankStatus === 'total_missing' ||
                                              post.naverRankStatus === 'missing'
                                            ? 'bg-red-600 text-white'
                                            : post.naverRankStatus === 'check_failed'
                                            ? 'bg-slate-200 text-slate-700 border border-slate-300'
                                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                                        }`}
                                      >
                                        {singleCheckingId === post.id ? (
                                          <span className="flex items-center gap-1 text-[11px]">
                                            <Loader2 size={11} className="animate-spin" /> 진단 중
                                          </span>
                                        ) : (
                                          post.rankText || '진단 대기'
                                        )}
                                      </span>

                                      <button
                                        onClick={() => handleCheckSingleRank(post)}
                                        disabled={singleCheckingId === post.id || isCheckingRanks}
                                        title="실시간 네이버 색인 및 순위 재진단"
                                        className="p-1 hover:bg-slate-200 text-slate-500 hover:text-indigo-600 rounded-lg border border-slate-200"
                                      >
                                        <RefreshCw
                                          size={12}
                                          className={singleCheckingId === post.id ? 'animate-spin text-indigo-600' : ''}
                                        />
                                      </button>
                                    </div>

                                    {/* 모바일·PC 통합검색 실노출 분리 뱃지 (v3.0) */}
                                    {post.naverRankStatus &&
                                      post.naverRankStatus !== 'pending' &&
                                      post.naverRankStatus !== 'check_failed' && (
                                        <div className="flex items-center gap-1 flex-wrap justify-center">
                                          <span
                                            className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                              post.mobileUnifiedExposed
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-slate-50 text-slate-400 border-slate-200'
                                            }`}
                                          >
                                            📱 {post.mobileUnifiedExposed ? `통검 ${post.mobileUnifiedRank}위` : '미노출'}
                                          </span>
                                          <span
                                            className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                              post.pcUnifiedExposed
                                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                : 'bg-slate-50 text-slate-400 border-slate-200'
                                            }`}
                                          >
                                            💻 {post.pcUnifiedExposed ? `통검 ${post.pcUnifiedRank}위` : '미노출'}
                                          </span>
                                          {post.blogTabRank != null && !post.unifiedExposed && (
                                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                              탭 {post.blogTabRank}위
                                            </span>
                                          )}
                                        </div>
                                      )}

                                    {/* 스냅샷 대비 변동 Diff 배지 */}
                                    {post.rankDiff && post.rankDiff.changeType !== 'same' && (
                                      <span
                                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                          post.rankDiff.changeType === 'up' ||
                                          post.rankDiff.changeType === 'new_top' ||
                                          post.rankDiff.changeType === 'recovered'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : post.rankDiff.changeType === 'down' ||
                                              post.rankDiff.changeType === 'dropped'
                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {post.rankDiff.label}
                                      </span>
                                    )}

                                    {post.searchKeyword && (
                                      <span className="text-[11px] font-extrabold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                        {post.searchKeyword}
                                      </span>
                                    )}

                                    {post.keywordCandidates && post.keywordCandidates.length > 1 && (
                                      <div className="flex items-center gap-1 flex-wrap justify-center max-w-[230px]">
                                        {post.keywordCandidates
                                          .filter((c) => c !== post.searchKeyword)
                                          .slice(0, 2)
                                          .map((cand, cIdx) => (
                                            <button
                                              key={cIdx}
                                              type="button"
                                              onClick={() => handleCheckSingleRank(post, cand)}
                                              disabled={singleCheckingId === post.id || isCheckingRanks}
                                              className="text-[10px] bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 px-1.5 py-0.5 rounded border border-slate-200"
                                            >
                                              {cand} &rarr;
                                            </button>
                                          ))}
                                      </div>
                                    )}

                                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap justify-center">
                                      {(post.naverUnifiedMobileUrl || post.naverSearchUrl) && (
                                        <a
                                          href={post.naverUnifiedMobileUrl || post.naverSearchUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-indigo-200 font-bold"
                                        >
                                          <span>📱모바일통검</span>
                                          <ExternalLink size={9} />
                                        </a>
                                      )}
                                      {post.naverUnifiedPcUrl && (
                                        <a
                                          href={post.naverUnifiedPcUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] text-blue-700 bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-blue-200 font-bold"
                                        >
                                          <span>💻PC통검</span>
                                          <ExternalLink size={9} />
                                        </a>
                                      )}
                                      {post.naverBlogSearchUrl && (
                                        <a
                                          href={post.naverBlogSearchUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-emerald-200 font-bold"
                                        >
                                          <span>제목색인</span>
                                          <ExternalLink size={9} />
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-center text-slate-500 whitespace-nowrap text-xs font-semibold">
                                  {formatDateToDot(post.publishedAt)}
                                </td>

                                <td className="py-3.5 px-3 text-right whitespace-nowrap text-xs">
                                  <div className="font-black text-slate-700">
                                    {post.charCount.toLocaleString()}
                                  </div>
                                  <div className="text-[9px] text-slate-400">
                                    {post.isRealMetrics ? '실측' : 'RSS추정'}
                                  </div>
                                </td>

                                <td className="py-3.5 px-3 text-center whitespace-nowrap text-xs">
                                  <span className="font-bold text-slate-700">{post.imageCount}장</span>
                                  {post.gifCount > 0 ? (
                                    <span className="ml-1 font-black text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded text-[10px]">
                                      GIF {post.gifCount}
                                    </span>
                                  ) : (
                                    <span className="ml-1 text-slate-300 text-[10px]">GIF 0</span>
                                  )}
                                </td>

                                <td className="py-3.5 px-3 text-center whitespace-nowrap text-xs">
                                  <span
                                    className={`font-black ${
                                      post.dwellSeconds < 50 ? 'text-amber-600' : 'text-indigo-600'
                                    }`}
                                  >
                                    {post.dwellSeconds}초
                                  </span>
                                </td>

                                <td className="py-3.5 px-3 text-center text-slate-500 whitespace-nowrap text-xs">
                                  {post.comments !== null || post.likes !== null ? (
                                    <span className="font-bold text-slate-700">
                                      공감 {post.likes ?? '-'} · 댓글 {post.comments ?? '-'}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">딥진단 시 실측</span>
                                  )}
                                </td>

                                <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                  <button
                                    onClick={() => setSelectedPost(post)}
                                    className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg text-xs font-black shadow-sm transition-all flex items-center justify-center gap-1 active:scale-95 mx-auto"
                                  >
                                    <Zap size={12} /> 딥진단 · 1~3위비교
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* 더 보기 페이지네이션 */}
                      {visibleCount < blogData.posts.length && (
                        <div className="flex items-center justify-center gap-2 pt-3">
                          <button
                            type="button"
                            onClick={() => setVisibleCount((prev) => Math.min(blogData.posts.length, prev + 30))}
                            className="px-5 py-2.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl text-xs font-black border border-slate-200 transition-colors"
                          >
                            +30편 더 보기 ({displayedPosts.length} / {blogData.posts.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisibleCount(blogData.posts.length)}
                            className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 transition-colors"
                          >
                            전체 펼치기
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-8">
                  <CoupangSupportCard />
                </div>
              </>
            )}
          </>
        )}

        {/* 실본문 딥-진단 & 상위 1~3위 경쟁글 비교 모달 */}
        {selectedPost && blogData && (
          <NaverPostDeepModal
            blogId={blogData.blogId}
            post={selectedPost}
            onClose={() => setSelectedPost(null)}
            onHydratePost={handleHydratePost}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full py-10 px-6 bg-white border-t border-slate-200 mt-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-medium text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-black text-slate-700 text-sm">Gifty.</span>
            <span>© 2026 Gifty. All rights reserved.</span>
          </div>
          <div className="flex gap-6">
            <Link href="/about" className="hover:text-slate-600 transition-colors">서비스 소개</Link>
            <Link href="/legal" className="hover:text-slate-600 transition-colors">개인정보처리방침 · 이용약관</Link>
            <Link href="/contact" className="hover:text-slate-600 transition-colors">문의하기</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
