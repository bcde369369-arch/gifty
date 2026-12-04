/* eslint-disable */
'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Globe,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Zap,
  FileCode2,
  ArrowRight,
  BookOpen,
  RefreshCw,
  Filter,
  ChevronDown,
  ChevronUp,
  FileText,
  ShieldCheck,
  HelpCircle,
  Layers,
  Sparkles,
  Info,
  Smartphone,
  Copy,
  Check,
  Send,
  Award,
  Flame,
  ArrowUpRight,
  UserCheck,
  SlidersHorizontal,
  Activity
} from 'lucide-react';
import {
  GoogleSeoReport,
  GoogleParsedPost,
  GoogleIndexStatus,
  DeepAuditResult,
  runRealGoogleSeoAnalysis,
  generateInitialGoogleReport,
  generateGoogleReportFromNaverPosts,
  calculateIndexSummary,
  fetchDeepPageAudit,
  checkGoogleIndexStatus,
  applyDeepAuditToPost,
  buildPriorityRecoveryQueue,
  fetchRealPageSpeed
} from '@/lib/googleSeoAnalyzer';
import { getCurrentRankingWeekInfo } from '@/lib/blogRankingData';

interface GoogleSeoLabViewProps {
  initialNaverBlogId?: string;
  initialNaverPosts?: any[];
}

export default function GoogleSeoLabView({
  initialNaverBlogId,
  initialNaverPosts
}: GoogleSeoLabViewProps) {
  // 사용자가 네이버 탭에서 글을 불러왔으면 해당 아이디로 기본 설정
  const defaultTarget = initialNaverBlogId || 'masining';
  const [urlInput, setUrlInput] = useState<string>(defaultTarget);

  const [analyzedReport, setAnalyzedReport] = useState<GoogleSeoReport>(() => {
    if (initialNaverPosts && initialNaverPosts.length > 0) {
      return generateGoogleReportFromNaverPosts(defaultTarget, initialNaverPosts);
    }
    return generateInitialGoogleReport(defaultTarget);
  });

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analyzingStep, setAnalyzingStep] = useState<string>('구글봇 분석 중...');

  // ==========================================
  // [메인 모드 전환: 누락글 O/X 점검 vs 테크니컬 SEO]
  // ==========================================
  const [viewMode, setViewMode] = useState<'audit' | 'technical'>('audit');

  // ==========================================
  // [구글 누락글 점검 센터 전용 상태]
  // ==========================================
  const [filterStatus, setFilterStatus] = useState<'all' | 'indexed' | 'pending' | 'missing' | 'cannibalized'>('all');
  const [postSearchTerm, setPostSearchTerm] = useState<string>('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [diagSubTab, setDiagSubTab] = useState<Record<string, 'dom' | 'errors' | 'serp' | 'eeat' | 'accelerate'>>({});
  const [deepAudits, setDeepAudits] = useState<Record<string, DeepAuditResult | 'loading' | 'error'>>({});
  const [liveIndexChecks, setLiveIndexChecks] = useState<Record<string, any>>({});
  const [isBatchChecking, setIsBatchChecking] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [isMeasuringSpeed, setIsMeasuringSpeed] = useState<boolean>(false);
  const [isRealSpeedMeasured, setIsRealSpeedMeasured] = useState<boolean>(false);
  const [postLimit, setPostLimit] = useState<30 | 50 | 100>(50);
  const [visibleCount, setVisibleCount] = useState<number>(20);
  const batchAbortRef = useRef<boolean>(false);

  const weekInfo = useMemo(() => getCurrentRankingWeekInfo(), []);

  // 실제 웹페이지 DOM + robots.txt + sitemap.xml 초정밀 크롤링 실행 및 O/X 상태 실시간 재계산 (v2.0)
  const handleRunDeepAudit = async (postId: string, url: string) => {
    if (deepAudits[postId] === 'loading') return;
    setDeepAudits(prev => ({ ...prev, [postId]: 'loading' }));
    const result = await fetchDeepPageAudit(url);
    if (result) {
      setDeepAudits(prev => ({ ...prev, [postId]: result }));
      setAnalyzedReport(prev => {
        const nextPosts = prev.recentPosts.map(p =>
          p.id === postId ? applyDeepAuditToPost(p, result, liveIndexChecks[postId]) : p
        );
        return {
          ...prev,
          recentPosts: nextPosts,
          indexSummary: calculateIndexSummary(nextPosts),
        };
      });
    } else {
      setDeepAudits(prev => ({ ...prev, [postId]: 'error' }));
    }
  };

  // Google 공식 PageSpeed Insights v5 실시간 실측 핸들러
  const handleMeasureRealPageSpeed = async () => {
    if (isMeasuringSpeed) return;
    setIsMeasuringSpeed(true);
    try {
      const targetUrl = analyzedReport.url || `https://${analyzedReport.domain}`;
      const realVitals = await fetchRealPageSpeed(targetUrl);
      if (realVitals) {
        setIsRealSpeedMeasured(true);
        setAnalyzedReport(prev => {
          const updatedItems = prev.items.map(item =>
            item.id === 'vitals-check'
              ? {
                  ...item,
                  score: realVitals.mobileScore,
                  status: realVitals.lcpStatus === 'good' ? 'good' as const : 'warning' as const,
                  realMetric: `구글 공식 실측 LCP ${realVitals.lcp} · 모바일 ${realVitals.mobileScore}점`,
                  message: `구글 PageSpeed Insights 본사 서버 실측 결과: LCP ${realVitals.lcp}, CLS ${realVitals.cls}, TBT ${realVitals.fid}, 모바일 성능 ${realVitals.mobileScore}점입니다.`,
                }
              : item
          );
          const nextTotal = Math.round(updatedItems.reduce((acc, cur) => acc + cur.score, 0) / updatedItems.length);
          const nextGrade: GoogleSeoReport['grade'] =
            nextTotal >= 90 ? 'S' : nextTotal >= 82 ? 'A' : nextTotal >= 72 ? 'B' : nextTotal >= 60 ? 'C' : 'D';
          return {
            ...prev,
            items: updatedItems,
            totalScore: nextTotal,
            grade: nextGrade,
            vitals: {
              lcp: realVitals.lcp,
              lcpStatus: realVitals.lcpStatus,
              fid: realVitals.fid,
              cls: realVitals.cls,
              mobileScore: realVitals.mobileScore,
            },
          };
        });
      }
    } finally {
      setIsMeasuringSpeed(false);
    }
  };

  // 네이버 탭의 실제 글 데이터가 나중에 로드되거나 변경되었을 때 자동 반영
  useEffect(() => {
    if (initialNaverPosts && initialNaverPosts.length > 0 && (!analyzedReport.isRealData || analyzedReport.recentPosts.length <= 6)) {
      const report = generateGoogleReportFromNaverPosts(initialNaverBlogId || 'masining', initialNaverPosts);
      setAnalyzedReport(report);
      setUrlInput(initialNaverBlogId || 'masining');
    }
  }, [initialNaverPosts, initialNaverBlogId, analyzedReport.isRealData, analyzedReport.recentPosts.length]);

  const handleAnalyze = async (e?: React.FormEvent, customUrl?: string, customLimit?: 30 | 50 | 100) => {
    if (e) e.preventDefault();
    const target = (customUrl || urlInput || '').trim();
    if (!target) return;
    const effectiveLimit = customLimit ?? postLimit;

    // 30편 이하 요청이고 네이버 탭에 이미 로드된 글이 충분할 때만 즉시 재사용 (50/100편은 서버 확장 수집 실행)
    if (
      effectiveLimit <= 30 &&
      initialNaverPosts &&
      initialNaverPosts.length > 0 &&
      (target === initialNaverBlogId || target.includes(initialNaverBlogId || ''))
    ) {
      const report = generateGoogleReportFromNaverPosts(initialNaverBlogId || target, initialNaverPosts);
      setAnalyzedReport(report);
      setVisibleCount(20);
      return;
    }

    batchAbortRef.current = true;
    setIsBatchChecking(false);
    setBatchProgress(null);
    setIsAnalyzing(true);
    setAnalyzingStep(`1. 최신 포스팅 최대 ${effectiveLimit}편(RSS·목록·사이트맵) 수집 중...`);

    try {
      setTimeout(() => {
        setAnalyzingStep(`2. 최대 ${effectiveLimit}편 TF-IDF 팀킬·색인 적격성·내부링크 정밀 분석 중...`);
      }, 700);

      const report = await runRealGoogleSeoAnalysis(target, effectiveLimit);
      setAnalyzedReport(report);
      setExpandedPostId(null);
      setVisibleCount(20);
    } catch (err) {
      console.warn('Real analysis error, using fallback report', err);
      setAnalyzedReport(generateInitialGoogleReport(target));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleChangePostLimit = (nextLimit: 30 | 50 | 100) => {
    setPostLimit(nextLimit);
    if (urlInput.trim()) {
      handleAnalyze(undefined, urlInput.trim(), nextLimit);
    }
  };

  const handleQuickUrl = (url: string) => {
    setUrlInput(url);
    handleAnalyze(undefined, url, postLimit);
  };

  // 네이버 탭에서 불러온 내 실제 글로 즉시 전환
  const handleLoadNaverTabPosts = () => {
    if (!initialNaverPosts || initialNaverPosts.length === 0) return;
    const report = generateGoogleReportFromNaverPosts(initialNaverBlogId || 'masining', initialNaverPosts);
    setAnalyzedReport(report);
    setUrlInput(initialNaverBlogId || 'masining');
    setVisibleCount(20);
  };

  // 일괄 점검 중지 핸들러
  const handleStopBatchCheck = () => {
    batchAbortRef.current = true;
  };

  // 구글 누락/색인 일괄 실시간 정밀 크롤링 점검 v2.0 (최대 100편 · 4병렬 · 차단 방지 페이싱 + 중지 지원)
  const handleBatchIndexCheck = async () => {
    if (isBatchChecking || analyzedReport.recentPosts.length === 0) return;

    batchAbortRef.current = false;
    setIsBatchChecking(true);
    const postsSnapshot = analyzedReport.recentPosts.slice(0, postLimit);
    const total = postsSnapshot.length;
    setBatchProgress({ current: 0, total });

    let completed = 0;
    const concurrency = 4;

    for (let i = 0; i < total; i += concurrency) {
      if (batchAbortRef.current) break;

      const chunk = postsSnapshot.slice(i, i + concurrency);
      const chunkResults = await Promise.all(
        chunk.map(async (post) => {
          const [auditRes, checkRes] = await Promise.all([
            fetchDeepPageAudit(post.link).catch(() => null),
            checkGoogleIndexStatus(post.link, post.title).catch(() => null),
          ]);
          return { postId: post.id, auditRes, checkRes };
        })
      );

      if (batchAbortRef.current) break;

      setDeepAudits(prev => {
        const next = { ...prev };
        chunkResults.forEach(({ postId, auditRes }) => {
          if (auditRes) next[postId] = auditRes;
        });
        return next;
      });

      setLiveIndexChecks(prev => {
        const next = { ...prev };
        chunkResults.forEach(({ postId, checkRes }) => {
          if (checkRes) next[postId] = checkRes;
        });
        return next;
      });

      setAnalyzedReport(prev => {
        const resultMap = new Map(chunkResults.map(r => [r.postId, r]));
        const nextPosts = prev.recentPosts.map(p => {
          const hit = resultMap.get(p.id);
          if (!hit || !hit.auditRes) return p;
          return applyDeepAuditToPost(p, hit.auditRes, hit.checkRes);
        });
        return {
          ...prev,
          recentPosts: nextPosts,
          indexSummary: calculateIndexSummary(nextPosts),
        };
      });

      completed += chunk.length;
      setBatchProgress({ current: Math.min(completed, total), total });

      // 대상 블로그 429 차단 방지를 위한 미세 페이싱
      if (i + concurrency < total && !batchAbortRef.current) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    setIsBatchChecking(false);
    setBatchProgress(null);
  };

  // URL 클립보드 복사
  const handleCopyUrl = (url: string, postId: string) => {
    navigator.clipboard.writeText(url);
    setCopiedPostId(postId);
    setTimeout(() => setCopiedPostId(null), 2000);
  };

  const {
    totalScore,
    grade,
    items,
    vitals,
    rankInfo,
    platform,
    domain,
    isRealData,
    recentPosts,
    indexSummary,
    googleLiveQueries,
    googleOfficialTools
  } = analyzedReport;

  const priorityRecoveryQueue = useMemo(
    () => buildPriorityRecoveryQueue(recentPosts),
    [recentPosts]
  );

  const deepVerifiedCount = useMemo(
    () => recentPosts.filter((p) => Boolean(p.diagnostic.isDeepVerified)).length,
    [recentPosts]
  );

  // 필터링된 포스팅 목록
  const filteredPosts = useMemo(() => {
    return recentPosts.filter((post) => {
      const matchFilter =
        filterStatus === 'all' ||
        (filterStatus === 'indexed' && post.indexStatus === 'indexed') ||
        (filterStatus === 'pending' && post.indexStatus === 'pending') ||
        (filterStatus === 'missing' && post.indexStatus === 'missing') ||
        (filterStatus === 'cannibalized' && Boolean(post.diagnostic.cannibalizationWarning));

      const matchSearch =
        !postSearchTerm.trim() ||
        post.title.toLowerCase().includes(postSearchTerm.toLowerCase());

      return matchFilter && matchSearch;
    });
  }, [recentPosts, filterStatus, postSearchTerm]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. 상단 안내 히어로 배너 */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-7 shadow-sm border border-blue-900/60 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl transform translate-x-20 -translate-y-20"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-2.5 flex-wrap">
            <span className="px-3 py-1 rounded-full text-xs font-black bg-gradient-to-r from-blue-400 to-cyan-400 text-slate-950 shadow-xs flex items-center gap-1">
              <Globe size={13} />
              <span>구글 누락점검 지능형 엔진 v2.0</span>
            </span>
            <span className="text-xs text-blue-200 font-bold">{weekInfo.weekText}</span>
            {isRealData ? (
              <span className="text-[11px] bg-emerald-500/30 text-emerald-200 font-extrabold px-3 py-0.5 rounded-full border border-emerald-400/40 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                실제 작성 포스팅 {recentPosts.length}편 실시간 구글 색인 분석 완료
              </span>
            ) : (
              <span className="text-[11px] bg-white/10 text-slate-300 px-2.5 py-0.5 rounded-full border border-white/10">
                네이버 블로그 · 티스토리 · 워드프레스
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            구글 웹마스터 <span className="text-blue-400">포스팅 색인 & 누락 실시간 점검기</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
            사이트 주소만 넣으면 <b>내가 쓴 실제 글 최대 100편</b>의 색인 상태·TF-IDF 팀킬·robots·sitemap을 히트맵 타일과 O/X 목록으로 정밀 진단합니다.
          </p>
        </div>
      </div>

      {/* 2. 네이버 탭 연동 안내 원클릭 바 (내 글 바로 가져오기) */}
      {initialNaverPosts && initialNaverPosts.length > 0 && (
        <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 rounded-2xl border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs text-slate-800">
            <div className="p-2 rounded-xl bg-emerald-500 text-white shrink-0">
              <UserCheck size={16} />
            </div>
            <div>
              <span className="font-extrabold text-emerald-950 block">
                네이버 탭에서 분석한 <b>[{initialNaverBlogId}]</b> 블로그 글 {initialNaverPosts.length}건 감지됨
              </span>
              <span className="text-slate-600 text-[11px]">
                주소를 다시 칠 필요 없이, 내가 쓴 실제 포스팅 목록 그대로 구글 색인 여부를 즉시 점검할 수 있습니다.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLoadNaverTabPosts}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-sm transition-all active:scale-95 shrink-0 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Sparkles size={13} />
            <span>내 실제 글 구글 색인 즉시 점검</span>
          </button>
        </div>
      )}

      {/* 3. URL 및 블로그 아이디 검색창 */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
        <form onSubmit={handleAnalyze} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Globe className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="네이버 블로그 아이디(예: masining), 주소, 또는 티스토리·워드프레스 입력"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>
          <button
            type="submit"
            disabled={isAnalyzing}
            className="w-full sm:w-auto px-7 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                <span>{analyzingStep}</span>
              </>
            ) : (
              <>
                <Search size={16} />
                <span>내가 쓴 글 구글 색인 점검</span>
              </>
            )}
          </button>
        </form>

        {/* 분석 범위 선택기 (30편 / 50편 / 100편) + 빠른 예시 링크 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-extrabold text-slate-700 mr-1">점검 범위:</span>
            {([
              { val: 30 as const, label: '30편 (빠름)' },
              { val: 50 as const, label: '50편 (권장)' },
              { val: 100 as const, label: '100편 (전체 정밀)' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleChangePostLimit(opt.val)}
                className={`px-3 py-1 rounded-xl text-xs font-black transition-all border ${
                  postLimit === opt.val
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 font-medium">
            <span className="font-bold text-slate-700">추천 샘플:</span>
            {initialNaverBlogId && (
              <button
                type="button"
                onClick={() => handleQuickUrl(initialNaverBlogId)}
                className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors text-emerald-900 font-black flex items-center gap-1"
              >
                <span>⭐ 내 네이버 블로그 ({initialNaverBlogId})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleQuickUrl('infonavi.vip')}
              className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 rounded-lg transition-colors text-blue-900 font-black"
            >
              ⭐ infonavi.vip
            </button>
            <button
              type="button"
              onClick={() => handleQuickUrl('masining')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors text-slate-700 font-bold"
            >
              masining (네이버)
            </button>
            <button
              type="button"
              onClick={() => handleQuickUrl('tech-memo.tistory.com')}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors text-slate-700"
            >
              티스토리
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. 메인 뷰 모드 스위처 (누락글 O/X 점검 vs 종합 테크니컬 SEO) */}
      {/* ========================================================================= */}
      <div className="flex items-center p-1.5 bg-white rounded-2xl shadow-sm border border-slate-200/90 gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode('audit')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
            viewMode === 'audit'
              ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 text-white shadow-md shadow-blue-500/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Zap size={16} className={viewMode === 'audit' ? 'text-yellow-300 animate-pulse' : ''} />
          <span>⚡ 실시간 글 누락 O/X 점검 (한눈에 보기)</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold hidden sm:inline-block ${
            viewMode === 'audit' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
          }`}>
            {indexSummary.missingCount > 0 ? `누락 ${indexSummary.missingCount}건` : '색인 양호'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('technical')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
            viewMode === 'technical'
              ? 'bg-gradient-to-r from-slate-800 to-slate-950 text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Activity size={16} />
          <span>📊 테크니컬 SEO 상세 지표 (G-Rank · 속도)</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold hidden sm:inline-block ${
            viewMode === 'technical' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
          }`}>
            {totalScore}점 ({grade}등급)
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 5-A. [기본 모드: 최상단 전면 배치] 블라이 스타일 실시간 글 누락 O/X 점검기 */}
      {/* ========================================================================= */}
      {viewMode === 'audit' && (
        <div className="space-y-6">
          {/* A-1. 누락 긴급 속보 카드 & 30개 타일 그리드 (검색 즉시 한눈에 전면 배치) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
            {/* 상단 알림 바: 누락 여부 속보 */}
            <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              indexSummary.missingCount > 0
                ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                : 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-2xl text-white shrink-0 ${
                  indexSummary.missingCount > 0 ? 'bg-rose-600' : 'bg-emerald-600'
                }`}>
                  {indexSummary.missingCount > 0 ? <AlertTriangle size={22} /> : <CheckCircle2 size={22} />}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight">
                    {indexSummary.missingCount > 0
                      ? `⚠️ 최근 포스팅 ${recentPosts.length}편 중 [ ${indexSummary.missingCount}건 색인 누락 ] 감지!`
                      : `🎉 최근 포스팅 ${recentPosts.length}편 전체 [ 100% 정상 색인 ] 완료!`}
                  </h3>
                  <p className="text-xs opacity-90 mt-0.5">
                    도메인: <strong>{domain}</strong> · 구글 색인 달성률: <strong>{indexSummary.indexRate}%</strong> ({indexSummary.indexedCount}/{indexSummary.totalCount}건)
                    {deepVerifiedCount > 0 && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                        실측 검증 {deepVerifiedCount}/{recentPosts.length}편
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
                <a
                  href={`https://www.google.com/ping?sitemap=${encodeURIComponent(`https://${domain}/sitemap.xml`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-black rounded-xl border border-emerald-300 transition-all flex items-center gap-1.5 shadow-2xs"
                  title="구글에 사이트맵 핑 전송"
                >
                  <Send size={13} className="text-emerald-600" />
                  <span>사이트맵 핑 전송</span>
                </a>
                {isBatchChecking ? (
                  <button
                    type="button"
                    onClick={handleStopBatchCheck}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <XCircle size={13} />
                    <span>점검 중지 ({batchProgress?.current}/{batchProgress?.total})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBatchIndexCheck}
                    disabled={recentPosts.length === 0}
                    className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 text-white text-xs font-black rounded-xl shadow-sm transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw size={13} />
                    <span>실시간 일괄 점검 ({recentPosts.length}편)</span>
                  </button>
                )}
              </div>
            </div>

            {/* 일괄 실측 진행률 바 (50/100편 진행 상황 실시간 표시) */}
            {isBatchChecking && batchProgress && (
              <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-indigo-900">
                  <span>🔬 실시간 본문 DOM · robots · sitemap · TTFB 정밀 크롤링 진행 중...</span>
                  <span>
                    {batchProgress.current} / {batchProgress.total}편 (
                    {Math.round((batchProgress.current / Math.max(1, batchProgress.total)) * 100)}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-indigo-200/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300 rounded-full"
                    style={{
                      width: `${Math.round((batchProgress.current / Math.max(1, batchProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* A-2. 30개 사각 타일 그리드 (블라이식 한눈에 보기) */}
            <div className="p-5 bg-slate-900 text-white rounded-3xl space-y-4 shadow-sm border border-slate-800">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="font-extrabold text-sm text-slate-100">
                    내가 쓴 포스팅 구글 색인 현황 타일 ({recentPosts.length}건)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">
                  💡 타일을 클릭하면 해당 글의 <b>구글 실제 검색결과(site:URL)</b>가 1초 만에 열립니다.
                </span>
              </div>

              {/* 타일 그리드 */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {recentPosts.map((post, idx) => {
                  const isIndexed = post.indexStatus === 'indexed';
                  const isPending = post.indexStatus === 'pending';
                  const isMissing = post.indexStatus === 'missing';
                  const isCannibalized = Boolean(post.diagnostic.cannibalizationWarning);

                  return (
                    <a
                      key={post.id}
                      href={post.googleSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`[${idx + 1}번 글] ${post.title}\n상태: ${isIndexed ? '🟢 구글 색인 완료' : isPending ? '🟡 수집·색인 대기' : '🔴 색인 누락(의심)'}\n클릭 시 구글에서 site:검색 실행`}
                      className={`h-11 sm:h-12 rounded-2xl flex flex-col items-center justify-center font-black text-xs transition-all hover:scale-110 cursor-pointer shadow-md relative group ${
                        isCannibalized
                          ? 'bg-orange-500 text-white hover:bg-orange-600 ring-2 ring-orange-300'
                          : isIndexed
                          ? 'bg-emerald-500 text-white hover:bg-emerald-600 ring-1 ring-emerald-300'
                          : isPending
                          ? 'bg-amber-400 text-amber-950 hover:bg-amber-500 ring-1 ring-amber-300'
                          : 'bg-rose-600 text-white hover:bg-rose-700 ring-2 ring-rose-400'
                      }`}
                    >
                      <span className="text-sm">{idx + 1}</span>
                      <span className="text-[9px] opacity-90 leading-none">
                        {isCannibalized ? '잠식' : isIndexed ? '색인' : isPending ? '대기' : '누락'}
                      </span>
                    </a>
                  );
                })}
              </div>

              {/* 타일 범례 */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-slate-800 text-slate-300">
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-lg bg-emerald-500" />
                    <span className="font-bold text-emerald-300">🟢 구글 색인 정상 ({indexSummary.indexedCount}건)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-lg bg-amber-400" />
                    <span className="font-bold text-amber-300">🟡 수집·색인 대기 ({indexSummary.pendingCount}건)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-lg bg-rose-600" />
                    <span className="font-bold text-rose-300">🔴 색인 누락(의심) ({indexSummary.missingCount}건)</span>
                  </div>
                  {indexSummary.cannibalizationCount > 0 && (
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded-lg bg-orange-500" />
                      <span className="font-bold text-orange-300">⚠️ TF-IDF 팀킬 ({indexSummary.cannibalizationCount}건)</span>
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  💡 [실시간 일괄 점검] 시 실제 HTML·robots·sitemap·TTFB로 O/X 자동 재계산
                </span>
              </div>
            </div>

            {/* A-2.5. 🎯 지능형 v2.0 누락 복구 최우선 처방전 TOP 3 */}
            {priorityRecoveryQueue.length > 0 && (
              <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-50/90 via-amber-50/70 to-indigo-50/70 rounded-2xl border border-rose-200/80 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black">
                      v2.0 AI 우선순위
                    </span>
                    <h4 className="text-xs sm:text-sm font-black text-slate-900">
                      🎯 지금 당장 고치면 색인 복구 효과가 가장 큰 TOP {priorityRecoveryQueue.length}
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    심각도 · 최신성 · 수정 난이도 종합 산출
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {priorityRecoveryQueue.map((item, qIdx) => (
                    <div
                      key={item.postId}
                      className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            item.severity === 'critical'
                              ? 'bg-rose-600 text-white'
                              : item.severity === 'high'
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}>
                            {qIdx + 1}순위 · #{item.postIndex}번 글
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFilterStatus('all');
                              setVisibleCount(recentPosts.length);
                              setExpandedPostId(item.postId);
                              setDiagSubTab(prev => ({ ...prev, [item.postId]: 'dom' }));
                              handleRunDeepAudit(item.postId, item.link);
                            }}
                            className="text-[10px] font-extrabold text-indigo-600 hover:text-indigo-800 underline"
                          >
                            정밀 진단 열기 →
                          </button>
                        </div>
                        <div className="text-xs font-extrabold text-slate-900 line-clamp-1" title={item.title}>
                          {item.title}
                        </div>
                        <div className="text-[11px] font-bold text-rose-700 line-clamp-1">
                          원인: {item.reason}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                          💡 {item.actionGuide}
                        </p>
                      </div>
                      {item.suggestedTitle && (
                        <div className="pt-1.5 border-t border-slate-100 text-[10px] text-indigo-700 font-bold truncate" title={item.suggestedTitle}>
                          ✂️ 추천 제목: {item.suggestedTitle}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 필터 탭 & 검색창 */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    filterStatus === 'all' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  전체 ({recentPosts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('indexed')}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                    filterStatus === 'indexed' ? 'bg-emerald-600 text-white shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>
                  정상 ({indexSummary.indexedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('pending')}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                    filterStatus === 'pending' ? 'bg-amber-500 text-white shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-200"></span>
                  대기 ({indexSummary.pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('missing')}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                    filterStatus === 'missing' ? 'bg-rose-600 text-white shadow-2xs font-black' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-200"></span>
                  누락 ({indexSummary.missingCount})
                </button>
                {indexSummary.cannibalizationCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilterStatus('cannibalized')}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                      filterStatus === 'cannibalized' ? 'bg-orange-600 text-white shadow-2xs font-black' : 'text-orange-700 hover:text-orange-900'
                    }`}
                  >
                    <Flame size={12} />
                    잠식 ({indexSummary.cannibalizationCount})
                  </button>
                )}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input
                  type="text"
                  placeholder="내가 쓴 포스팅 제목 검색..."
                  value={postSearchTerm}
                  onChange={(e) => setPostSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {/* A-3. 블라이 스타일의 1:1 직관적인 포스팅 O/X 점검 리스트 */}
            <div className="space-y-3 pt-1">
              {filteredPosts.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  조건에 일치하는 포스팅이 없습니다.
                </div>
              ) : (
                filteredPosts.slice(0, visibleCount).map((post, idx) => {
                  const isExpanded = expandedPostId === post.id;
                  const subTab = diagSubTab[post.id] || 'dom';
                  const setPostSubTab = (tab: 'dom' | 'errors' | 'serp' | 'eeat' | 'accelerate') => {
                    setDiagSubTab((prev) => ({ ...prev, [post.id]: tab }));
                  };

                  return (
                    <div
                      key={post.id}
                      className={`rounded-2xl border transition-all ${
                        post.diagnostic.cannibalizationWarning
                          ? 'border-orange-300 bg-orange-50/20'
                          : post.indexStatus === 'missing'
                          ? 'border-rose-200 bg-rose-50/30'
                          : post.indexStatus === 'pending'
                          ? 'border-amber-200 bg-amber-50/20'
                          : 'border-slate-200/90 bg-white hover:border-blue-200'
                      }`}
                    >
                      {/* 포스팅 메인 행 (블라이처럼 시원하게 O/X 노출) */}
                      <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* 상태 뱃지 */}
                            {post.indexStatus === 'indexed' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-600 text-white shadow-2xs flex items-center gap-1">
                                <CheckCircle2 size={12} />
                                🟢 구글 색인 정상
                              </span>
                            ) : post.indexStatus === 'pending' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500 text-white shadow-2xs flex items-center gap-1">
                                <AlertTriangle size={12} />
                                🟡 수집·색인 대기
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white shadow-2xs flex items-center gap-1">
                                <XCircle size={12} />
                                🔴 구글 색인 누락
                              </span>
                            )}

                            {post.diagnostic.cannibalizationWarning && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-orange-100 text-orange-900 border border-orange-300 flex items-center gap-1">
                                <Flame size={12} className="text-orange-600" />
                                ⚠️ 키워드 잠식
                              </span>
                            )}

                            {post.diagnostic.isDeepVerified && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-200">
                                ✅ 실측완료{post.deepAudit?.ttfbMs ? ` · ${post.deepAudit.ttfbMs}ms` : ''}
                              </span>
                            )}

                            <span className="text-[11px] text-slate-400 font-bold">{post.pubDate}</span>
                            <span className="text-[11px] text-slate-500 font-semibold">
                              글자 수: <strong className="text-slate-800">{post.charCount.toLocaleString()}자</strong>
                            </span>
                            <span className="text-[11px] text-slate-500 font-semibold">
                              사진: <strong className="text-slate-800">{post.totalImages}장</strong>
                            </span>
                          </div>

                          {/* 실제 글 제목 */}
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <span className="font-extrabold text-blue-600 text-xs">#{idx + 1}</span>
                            <a
                              href={post.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-sm sm:text-base text-slate-900 hover:text-blue-600 transition-colors line-clamp-1 flex items-center gap-1"
                            >
                              <span>{post.title}</span>
                              <ExternalLink size={12} className="shrink-0 text-slate-400" />
                            </a>
                          </div>

                          <p className="text-xs text-slate-500 line-clamp-1">
                            <strong className="text-slate-700 font-semibold">구글봇 예측:</strong> {post.diagnostic.consoleErrorTitle}
                          </p>
                        </div>

                        {/* 우측 실시간 검증 액션 버튼 그룹 (방법 1, 2, 4 완벽 장착) */}
                        <div className="flex items-center gap-1.5 shrink-0 pt-2 md:pt-0 flex-wrap">
                          <a
                            href={post.googleSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-xs flex items-center gap-1 active:scale-95"
                            title="구글에서 site:검색으로 실제 색인 여부 1초 팩트체크"
                          >
                            <Search size={12} />
                            <span>구글 색인 확인 ↗</span>
                          </a>

                          <a
                            href={post.googleTitleSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1"
                            title="구글에서 큰따옴표 제목 일치 검색"
                          >
                            <FileText size={12} />
                            <span>제목 일치 ↗</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => {
                              const willExpand = !isExpanded || subTab !== 'dom';
                              setExpandedPostId(willExpand ? post.id : null);
                              setPostSubTab('dom');
                              handleRunDeepAudit(post.id, post.link);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                              isExpanded && subTab === 'dom'
                                ? 'bg-indigo-900 text-white shadow-xs'
                                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 shadow-2xs'
                            }`}
                          >
                            <Sparkles size={12} className={isExpanded && subTab === 'dom' ? 'text-amber-300' : 'text-indigo-600'} />
                            <span>본문 100% 정밀 파싱</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                            className={`p-1.5 rounded-xl text-slate-400 hover:text-slate-700 transition-colors ${
                              isExpanded ? 'bg-slate-100 text-slate-700' : ''
                            }`}
                            title={isExpanded ? '접기' : '더보기'}
                          >
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>
                        </div>
                      </div>

                      {/* 아코디언 확장 영역 */}
                      {isExpanded && (
                        <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-slate-100 bg-white/80 rounded-b-2xl space-y-4 text-xs animate-in fade-in duration-150">
                          {/* 서브 탭 네비게이션 */}
                          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto text-xs font-bold">
                            <button
                              type="button"
                              onClick={() => {
                                setPostSubTab('dom');
                                handleRunDeepAudit(post.id, post.link);
                              }}
                              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                                subTab === 'dom' || !subTab
                                  ? 'bg-indigo-600 text-white shadow-2xs font-black'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <FileCode2 size={13} className={subTab === 'dom' || !subTab ? 'text-white' : 'text-indigo-600'} />
                              <span>🔬 1. 본문 100% 정밀 DOM 파싱</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostSubTab('errors')}
                              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                                subTab === 'errors'
                                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <ShieldCheck size={13} className="text-blue-600" />
                              <span>2. 서치콘솔 6대 오류 진단</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostSubTab('serp')}
                              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                                subTab === 'serp'
                                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <Smartphone size={13} className="text-indigo-600" />
                              <span>3. 모바일 구글 SERP 미리보기</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostSubTab('eeat')}
                              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                                subTab === 'eeat'
                                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <Award size={13} className="text-amber-600" />
                              <span>4. E-E-A-T 신뢰도 & 출처</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPostSubTab('accelerate')}
                              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                                subTab === 'accelerate'
                                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <Send size={13} className="text-emerald-600" />
                              <span>5. 색인 가속 도구</span>
                            </button>
                          </div>

                          {/* [서브 탭 1] 본문 100% 정밀 DOM 파싱 결과 */}
                          {(subTab === 'dom' || !subTab) && (
                            <div className="space-y-3">
                              {deepAudits[post.id] === 'loading' ? (
                                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                                  <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                                  <span className="font-bold text-slate-700 block text-xs">실제 웹페이지(HTML) 접속 및 H1~H3 태그, Alt 누락 전수 분석 중...</span>
                                  <span className="text-[11px] text-slate-400">구글봇 모바일 에이전트 기준 DOM 크롤링 실행</span>
                                </div>
                              ) : deepAudits[post.id] === 'error' ? (
                                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-xs text-rose-800">
                                  <span>⚠️ 해당 포스팅의 실제 웹페이지를 불러오지 못했습니다.</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRunDeepAudit(post.id, post.link)}
                                    className="px-3 py-1 bg-rose-600 text-white font-bold rounded-lg text-xs"
                                  >
                                    다시 시도
                                  </button>
                                </div>
                              ) : deepAudits[post.id] ? (
                                (() => {
                                  const audit = deepAudits[post.id] as DeepAuditResult;
                                  return (
                                    <div className="space-y-3">
                                      {/* 요약 알림 배너 */}
                                      <div className="p-3.5 bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl flex items-center justify-between flex-wrap gap-2">
                                        <div className="flex items-center gap-2">
                                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                          <span className="font-extrabold text-slate-900 text-xs">
                                            실제 웹페이지 DOM + 6중 색인 저해 요소 실측 완료
                                            {audit.isNaverConverted && (
                                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                                                네이버 모바일 실본문 파싱
                                              </span>
                                            )}
                                          </span>
                                        </div>
                                        <span className="text-[11px] text-indigo-700 font-bold bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200">
                                          대상 URL: {post.link.replace(/^https?:\/\//, '').slice(0, 40)}...
                                        </span>
                                      </div>

                                      {/* 4대 정밀 분석 카드 그리드 */}
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                        {/* 카드 1: 실제 글자수 */}
                                        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-1">
                                          <span className="text-[10px] text-slate-400 font-bold block">1. 순수 본문 글자수</span>
                                          <strong className="text-sm font-black text-slate-900 block">
                                            {audit.charCount.withSpaces.toLocaleString()}자
                                          </strong>
                                          <span className="text-[10px] text-slate-500 block">
                                            (공백 제외 {audit.charCount.withoutSpaces.toLocaleString()}자)
                                          </span>
                                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded block text-center ${
                                            audit.charCount.status === 'good' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                            audit.charCount.status === 'warning' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                            'bg-rose-50 text-rose-700 border border-rose-200'
                                          }`}>
                                            {audit.charCount.isThinContent ? '🔴 Thin Content 주의' : '🟢 구글봇 최적 분량'}
                                          </span>
                                        </div>

                                        {/* 카드 2: H1~H3 헤딩 구조 */}
                                        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-1">
                                          <span className="text-[10px] text-slate-400 font-bold block">2. H1~H3 소제목 계층</span>
                                          <strong className="text-sm font-black text-slate-900 block">
                                            H1 {audit.headings.h1Count}개 ｜ H2 {audit.headings.h2Count}개
                                          </strong>
                                          <span className="text-[10px] text-slate-500 block">
                                            H3 세부소제목: {audit.headings.h3Count}개
                                          </span>
                                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded block text-center ${
                                            audit.headings.isH1Single && audit.headings.hasSubheadings
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                                          }`}>
                                            {audit.headings.isH1Single ? '🟢 H1 단일성 준수' : '⚠️ H1 중복 또는 누락'}
                                          </span>
                                        </div>

                                        {/* 카드 3: 이미지 Alt 누락 전수검사 */}
                                        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-1">
                                          <span className="text-[10px] text-slate-400 font-bold block">3. 이미지 Alt 누락률</span>
                                          <strong className="text-sm font-black text-slate-900 block">
                                            {audit.images.totalImages}개 중 {audit.images.missingAltCount}개 누락
                                          </strong>
                                          <span className="text-[10px] text-slate-500 block">
                                            Alt 태그 준수율: {audit.images.altCoverageRate}%
                                          </span>
                                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded block text-center ${
                                            audit.images.missingAltCount === 0
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                                          }`}>
                                            {audit.images.missingAltCount === 0 ? '🟢 전체 Alt 완벽' : `🔴 Alt 누락 ${audit.images.missingAltCount}개`}
                                          </span>
                                        </div>

                                        {/* 카드 4: 캐노니컬 대표 주소 */}
                                        <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-1">
                                          <span className="text-[10px] text-slate-400 font-bold block">4. Canonical 표준 URL</span>
                                          <strong className="text-xs font-black text-slate-900 block truncate" title={audit.canonical.canonicalUrl}>
                                            {audit.canonical.canonicalUrl ? audit.canonical.canonicalUrl.replace(/^https?:\/\//, '') : '태그 없음'}
                                          </strong>
                                          <span className="text-[10px] text-slate-500 block">
                                            외부 인용: {audit.links.externalLinksCount}개 · 내부: {audit.links.internalLinksCount}개
                                          </span>
                                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded block text-center ${
                                            audit.canonical.isCanonicalSelf
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                                          }`}>
                                            {audit.canonical.isCanonicalSelf ? '🟢 대표 주소 수렴' : '⚠️ Canonical 점검 필요'}
                                          </span>
                                        </div>
                                      </div>

                                      {/* v2.0 6중 색인 차단/신뢰 실측 배지 그리드 */}
                                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">robots.txt</span>
                                          <span className={`text-[11px] font-black block mt-0.5 ${
                                            audit.robotsTxt?.isBlocked ? 'text-rose-600' : 'text-emerald-700'
                                          }`}>
                                            {audit.robotsTxt?.isBlocked ? '🔴 차단됨' : audit.robotsTxt?.checked ? '🟢 허용' : '⚪ 미확인'}
                                          </span>
                                        </div>
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">sitemap.xml</span>
                                          <span className={`text-[11px] font-black block mt-0.5 ${
                                            audit.sitemap?.inSitemap === true
                                              ? 'text-emerald-700'
                                              : audit.sitemap?.inSitemap === false
                                              ? 'text-amber-700'
                                              : 'text-slate-500'
                                          }`}>
                                            {audit.sitemap?.inSitemap === true
                                              ? '🟢 등재됨'
                                              : audit.sitemap?.inSitemap === false
                                              ? '🟡 미등재'
                                              : '⚪ RSS/인덱스'}
                                          </span>
                                        </div>
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">noindex / 헤더</span>
                                          <span className={`text-[11px] font-black block mt-0.5 ${
                                            audit.isNoIndex || audit.xRobotsNoIndex ? 'text-rose-600' : 'text-emerald-700'
                                          }`}>
                                            {audit.isNoIndex || audit.xRobotsNoIndex ? '🔴 차단됨' : '🟢 색인허용'}
                                          </span>
                                        </div>
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">Soft 404</span>
                                          <span className={`text-[11px] font-black block mt-0.5 ${
                                            audit.isSoft404 || (audit.httpStatus && audit.httpStatus >= 400)
                                              ? 'text-rose-600'
                                              : 'text-emerald-700'
                                          }`}>
                                            {audit.isSoft404 ? '🔴 감지됨' : `🟢 HTTP ${audit.httpStatus || 200}`}
                                          </span>
                                        </div>
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">JSON-LD 스키마</span>
                                          <span className={`text-[11px] font-black block mt-0.5 truncate ${
                                            audit.jsonLd?.hasSchema ? 'text-emerald-700' : 'text-amber-700'
                                          }`} title={audit.jsonLd?.types?.join(', ')}>
                                            {audit.jsonLd?.hasSchema ? `🟢 ${audit.jsonLd.types[0] || '적용'}` : '🟡 미적용'}
                                          </span>
                                        </div>
                                        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-center">
                                          <span className="text-[10px] text-slate-400 font-bold block">실제 TTFB</span>
                                          <span className={`text-[11px] font-black block mt-0.5 ${
                                            (audit.ttfbMs || 0) <= 800
                                              ? 'text-emerald-700'
                                              : (audit.ttfbMs || 0) <= 1500
                                              ? 'text-amber-700'
                                              : 'text-rose-600'
                                          }`}>
                                            {audit.ttfbMs ? `${audit.ttfbMs}ms` : '-'}
                                          </span>
                                        </div>
                                      </div>

                                      {/* 실제 H2 소제목 목록 */}
                                      {audit.headings.h2List.length > 0 && (
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                                          <span className="text-[11px] font-bold text-slate-700 block flex items-center gap-1">
                                            <FileCode2 size={12} className="text-indigo-600" />
                                            <span>실제 감지된 H2 소제목 ({audit.headings.h2List.length}개):</span>
                                          </span>
                                          <div className="flex flex-wrap gap-1.5">
                                            {audit.headings.h2List.map((h2, hIdx) => (
                                              <span key={hIdx} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-800 text-[11px]">
                                                {h2}
                                              </span>
                                            ))}
                                          </div>
                                        </div>
                                      )}

                                      {/* Alt 누락 이미지 파일명 샘플 */}
                                      {audit.images.missingAltSampleImages.length > 0 && (
                                        <div className="p-3 bg-rose-50/70 rounded-xl border border-rose-200 space-y-1 text-[11px]">
                                          <span className="font-bold text-rose-900 block">⚠️ Alt(대체 텍스트)가 비어 있는 이미지 샘플:</span>
                                          <div className="flex flex-wrap gap-1">
                                            {audit.images.missingAltSampleImages.map((src, sIdx) => (
                                              <span key={sIdx} className="px-2 py-0.5 bg-white border border-rose-200 text-rose-800 rounded font-mono text-[10px]">
                                                {src}
                                              </span>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()
                              ) : (
                                <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                                  <span className="text-slate-600 block font-medium text-xs">
                                    [본문 100% 정밀 파싱] 버튼을 누르면 실제 웹페이지를 직접 방문하여 H1~H3 소제목과 Alt 누락 이미지를 전수 조사합니다.
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRunDeepAudit(post.id, post.link)}
                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs shadow-xs"
                                  >
                                    지금 본문 정밀 크롤링 실행
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* [서브 탭 1] 서치콘솔 오류 및 키워드 잠식 진단 */}
                          {subTab === 'errors' && (
                            <div className="space-y-3">
                              <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                                post.diagnostic.consoleErrorCode === 'none'
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                  : 'bg-rose-50/70 border-rose-200 text-rose-950'
                              }`}>
                                <Info size={17} className={`shrink-0 mt-0.5 ${
                                  post.diagnostic.consoleErrorCode === 'none' ? 'text-emerald-600' : 'text-rose-600'
                                }`} />
                                <div>
                                  <strong className="block font-black text-sm">
                                    {post.diagnostic.consoleErrorTitle}
                                  </strong>
                                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                    {post.diagnostic.consoleErrorDescription}
                                  </p>
                                </div>
                              </div>

                              {post.diagnostic.cannibalizationWarning && (
                                <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200 flex items-start gap-2 text-xs">
                                  <Flame size={16} className="text-orange-600 shrink-0 mt-0.5" />
                                  <div className="space-y-1">
                                    <strong className="text-orange-950 font-bold block">
                                      {post.diagnostic.cannibalizationWarning}
                                    </strong>
                                    <p className="text-slate-600 text-[11px] leading-relaxed">
                                      충돌 포스팅: <b>&quot;{post.diagnostic.conflictingPostTitle}&quot;</b><br />
                                      타깃 키워드가 겹쳐 구글이 어떤 글을 띄울지 결정하지 못합니다. 롱테일 키워드로 수정하세요.
                                    </p>
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                                  <span className="text-[10px] text-slate-400 font-bold block">1. 본문 텍스트 분량</span>
                                  <span className={`text-xs font-black block mt-0.5 ${
                                    post.diagnostic.charStatus === 'good' ? 'text-emerald-700' :
                                    post.diagnostic.charStatus === 'warning' ? 'text-amber-700' : 'text-rose-700'
                                  }`}>
                                    {post.diagnostic.charText}
                                  </span>
                                </div>

                                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                                  <span className="text-[10px] text-slate-400 font-bold block">2. 이미지 Alt(대체 텍스트)</span>
                                  <span className={`text-xs font-black block mt-0.5 ${
                                    post.diagnostic.altStatus === 'good' ? 'text-emerald-700' :
                                    post.diagnostic.altStatus === 'warning' ? 'text-amber-700' : 'text-rose-700'
                                  }`}>
                                    {post.diagnostic.altText}
                                  </span>
                                </div>

                                <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50">
                                  <span className="text-[10px] text-slate-400 font-bold block">3. H2·H3 소제목 계층</span>
                                  <span className={`text-xs font-black block mt-0.5 ${
                                    post.diagnostic.headingStatus === 'good' ? 'text-emerald-700' : 'text-amber-700'
                                  }`}>
                                    {post.diagnostic.headingText}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 space-y-1.5">
                                <span className="font-extrabold text-blue-900 block text-[11px] flex items-center gap-1">
                                  <Sparkles size={12} className="text-blue-600" />
                                  <span>구글 검색 누락 탈출 & 색인 가속 처방전:</span>
                                </span>
                                <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px] leading-relaxed">
                                  {post.diagnostic.indexTips.map((tip, tIdx) => (
                                    <li key={tIdx}>{tip}</li>
                                  ))}
                                </ul>
                              </div>

                              {/* v2.0 TF-IDF 관련 글 내부 링크 추천 (고아 페이지 탈출) */}
                              {post.diagnostic.internalLinkSuggestions && post.diagnostic.internalLinkSuggestions.length > 0 && (
                                <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1.5">
                                  <span className="font-extrabold text-emerald-900 block text-[11px]">
                                    🔗 TF-IDF 주제 연관 내부 링크 추천 (서로 링크 연결 시 크롤링·체류시간 상승):
                                  </span>
                                  <div className="space-y-1">
                                    {post.diagnostic.internalLinkSuggestions.map((sug, sIdx) => (
                                      <a
                                        key={sIdx}
                                        href={sug.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-emerald-200/80 hover:border-emerald-400 transition-colors text-[11px]"
                                      >
                                        <span className="font-bold text-slate-800 truncate">{sug.title}</span>
                                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                                          연관도 {sug.similarityPercent}%
                                        </span>
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* [서브 탭 2] 모바일 구글 SERP 실시간 미리보기 */}
                          {subTab === 'serp' && (
                            <div className="space-y-3">
                              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 shadow-inner">
                                <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-slate-800">
                                  <span className="flex items-center gap-1.5">
                                    <Smartphone size={13} className="text-cyan-400" />
                                    <span>실제 구글 모바일 검색 결과 화면 (SERP Preview)</span>
                                  </span>
                                  <span>화면 폭: 580px 기준</span>
                                </div>

                                <div className="bg-white rounded-xl p-3.5 text-slate-900 space-y-1 shadow-sm font-sans">
                                  <div className="flex items-center gap-2 text-[11px] text-slate-600">
                                    <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[9px] font-black">
                                      G
                                    </div>
                                    <span className="font-bold text-slate-800">{domain}</span>
                                    <span className="text-slate-400 line-clamp-1">{post.diagnostic.serpPreview.displayBreadcrumb}</span>
                                  </div>

                                  <h4 className="text-blue-700 hover:underline font-bold text-sm sm:text-base leading-snug cursor-pointer line-clamp-2">
                                    {post.diagnostic.serpPreview.displayTitle}
                                  </h4>

                                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 pt-0.5">
                                    <span className="text-slate-400 text-[11px] mr-1">{post.pubDate} —</span>
                                    {post.diagnostic.serpPreview.displaySnippet}
                                  </p>
                                </div>
                              </div>

                              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                <div>
                                  <strong className="text-slate-800 block">
                                    제목 길이: {post.diagnostic.serpPreview.titleCharCount}자 (추정 {post.diagnostic.serpPreview.pixelEstimate}px / 최대 600px)
                                  </strong>
                                  <span className="text-slate-500 text-[11px]">
                                    {post.diagnostic.serpPreview.isTitleTruncated
                                      ? '⚠️ 모바일 검색 화면에서 제목 뒷부분이 말줄임표(...)로 잘릴 위험이 있습니다.'
                                      : '✅ 구글 모바일 검색창에 잘림 없이 100% 온전하게 노출됩니다.'}
                                  </span>
                                </div>
                                <span className={`px-2.5 py-1 rounded-lg text-xs font-black shrink-0 ${
                                  post.diagnostic.serpPreview.isTitleTruncated
                                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}>
                                  {post.diagnostic.serpPreview.isTitleTruncated ? '길이 최적화 권장' : '길이 완벽'}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* [서브 탭 3] E-E-A-T 신뢰도 & 출처 진단 */}
                          {subTab === 'eeat' && (
                            <div className="space-y-3">
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                    <Award size={15} className="text-amber-500" />
                                    <span>구글 E-E-A-T 종합 품질 지수</span>
                                  </span>
                                  <span className="text-base font-black text-indigo-700">
                                    {post.diagnostic.eeat.eeatScore}점 / 100점
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                    <span className="text-[10px] text-slate-400 font-bold block">Experience (경험)</span>
                                    <span className="text-sm font-black text-blue-600">{post.diagnostic.eeat.experienceScore}점</span>
                                  </div>
                                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                    <span className="text-[10px] text-slate-400 font-bold block">Expertise (전문성)</span>
                                    <span className="text-sm font-black text-indigo-600">{post.diagnostic.eeat.expertiseScore}점</span>
                                  </div>
                                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                    <span className="text-[10px] text-slate-400 font-bold block">Authoritativeness (권위)</span>
                                    <span className="text-sm font-black text-purple-600">{post.diagnostic.eeat.authoritativenessScore}점</span>
                                  </div>
                                  <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                                    <span className="text-[10px] text-slate-400 font-bold block">Trust (신뢰도)</span>
                                    <span className="text-sm font-black text-emerald-600">{post.diagnostic.eeat.trustworthinessScore}점</span>
                                  </div>
                                </div>

                                <p className="text-[11px] text-slate-600 pt-1 leading-relaxed">
                                  💡 <strong>구글 평가 요약:</strong> {post.diagnostic.eeat.inboundContextNote}. 외부 공신력 인용 링크: <b>{post.diagnostic.eeat.outboundLinksCount}개</b> 검출.
                                </p>
                              </div>
                            </div>
                          )}

                          {/* [서브 탭 4] 원클릭 색인 가속 도구 */}
                          {subTab === 'accelerate' && (
                            <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 rounded-2xl border border-emerald-200/80 space-y-3">
                              <div className="flex items-center gap-2 text-emerald-950 font-black">
                                <Send size={16} className="text-emerald-600 shrink-0" />
                                <span>G-FastIndex™ 원클릭 검색엔진 수집 가속기</span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">
                                누락되었거나 수집 대기 중인 글을 구글 및 검색엔진 로봇에게 즉시 재크롤링하도록 신호(Ping)를 보냅니다.
                              </p>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                                <a
                                  href={post.sitemapPingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-3 bg-white hover:bg-emerald-500 hover:text-white rounded-xl border border-emerald-200 transition-all text-center group flex flex-col items-center justify-center gap-1 shadow-2xs"
                                >
                                  <span className="font-bold text-xs text-slate-800 group-hover:text-white">1. 구글 사이트맵 핑 전송</span>
                                  <span className="text-[10px] text-slate-400 group-hover:text-emerald-100">sitemap.xml 갱신 통지</span>
                                </a>

                                <a
                                  href={post.searchConsoleInspectUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-3 bg-white hover:bg-blue-600 hover:text-white rounded-xl border border-blue-200 transition-all text-center group flex flex-col items-center justify-center gap-1 shadow-2xs"
                                >
                                  <span className="font-bold text-xs text-slate-800 group-hover:text-white">2. 서치콘솔 색인 생성 요청</span>
                                  <span className="text-[10px] text-slate-400 group-hover:text-blue-100">공식 수동 색인 신청</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => handleCopyUrl(post.link, post.id)}
                                  className="p-3 bg-white hover:bg-slate-800 hover:text-white rounded-xl border border-slate-200 transition-all text-center group flex flex-col items-center justify-center gap-1 shadow-2xs"
                                >
                                  <span className="font-bold text-xs text-slate-800 group-hover:text-white flex items-center gap-1">
                                    {copiedPostId === post.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                                    <span>{copiedPostId === post.id ? 'URL 복사 완료!' : '3. 포스팅 URL 복사'}</span>
                                  </span>
                                  <span className="text-[10px] text-slate-400 group-hover:text-slate-300">외부 백링크 배포용</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* 50~100편 쾌적 열람용 페이지네이션 컨트롤 */}
              {filteredPosts.length > visibleCount && (
                <div className="pt-3 flex items-center justify-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 20)}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-sm transition-all active:scale-95"
                  >
                    + 20편 더 보기 (현재 {Math.min(visibleCount, filteredPosts.length)} / {filteredPosts.length}편)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredPosts.length)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-extrabold transition-colors"
                  >
                    전체 {filteredPosts.length}편 한 번에 펼치기
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5-B. [상세 모드] 종합 테크니컬 SEO 지표 (G-Rank, 속도, 점검표 등) */}
      {/* ========================================================================= */}
      {viewMode === 'technical' && (
        <div className="space-y-6">
          {/* 구글 5대 테크니컬 SEO 세부 진단 리포트 */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <FileCode2 className="text-blue-600" size={22} />
                <h3 className="text-lg sm:text-xl font-black text-slate-900">
                  구글 5대 테크니컬 SEO 정밀 점검표
                </h3>
              </div>
              <button
                type="button"
                onClick={handleMeasureRealPageSpeed}
                disabled={isMeasuringSpeed}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 text-white text-xs font-black shadow-sm flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-50"
              >
                <Zap size={13} className={isMeasuringSpeed ? 'animate-spin' : 'text-yellow-300'} />
                <span>
                  {isMeasuringSpeed
                    ? '구글 본사 서버 실측 중...'
                    : isRealSpeedMeasured
                    ? '✅ 구글 PageSpeed 실측 반영됨 (재측정)'
                    : '⚡ 구글 PageSpeed 공식 실측하기'}
                </span>
              </button>
            </div>

            <div className="space-y-4">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 transition-colors space-y-2.5"
                >
                  <div className="flex items-start sm:items-center justify-between gap-3 flex-col sm:flex-row">
                    <div className="flex items-center gap-2.5">
                      {item.status === 'good' ? (
                        <div className="p-1 rounded-full bg-emerald-100 text-emerald-600">
                          <CheckCircle2 size={16} />
                        </div>
                      ) : item.status === 'warning' ? (
                        <div className="p-1 rounded-full bg-amber-100 text-amber-600">
                          <AlertTriangle size={16} />
                        </div>
                      ) : (
                        <div className="p-1 rounded-full bg-rose-100 text-rose-600">
                          <XCircle size={16} />
                        </div>
                      )}
                      <h4 className="text-sm sm:text-base font-bold text-slate-800">
                        {idx + 1}. {item.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      {item.realMetric && (
                        <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
                          {item.realMetric}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                        item.status === 'good'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {item.status === 'good' ? '최적화 양호' : '개선 필요 권장'}
                      </span>
                      <span className="text-sm font-black text-slate-700">{item.score}점</span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-7">
                    {item.message}
                  </p>

                  <div className="ml-7 p-3 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-700 flex items-start gap-2">
                    <span className="font-bold text-blue-600 shrink-0">💡 개선 꿀팁:</span>
                    <span className="leading-relaxed">{item.recommendation}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Gifty 솔루션 연동 배너 */}
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold">
                <Zap size={14} /> 구글 SEO 핵심 팁
              </div>
              <h4 className="text-xl sm:text-2xl font-black">
                구글 LCP 감점의 70%는 고용량 이미지·움짤 때문입니다!
              </h4>
              <p className="text-xs sm:text-sm text-white/90 max-w-xl leading-relaxed">
                무거운 포토샵 대신, Gifty에서 동영상과 GIF를 5초 만에 2MB 이하로 가볍게 무손실 압축하여 구글 코어 웹 바이탈 점수를 즉시 올리세요.
              </p>
            </div>
            <Link
              href="/"
              className="px-6 py-3.5 bg-white text-indigo-700 hover:bg-slate-100 rounded-2xl font-black text-sm shadow-md transition-all active:scale-95 shrink-0 flex items-center gap-2"
            >
              <span>Gifty로 움짤 용량 줄이기</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Google 공식 검사 도구 원클릭 연동 배너 */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <Globe className="text-blue-600" size={20} />
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                구글 공식 웹마스터 도구 원클릭 실시간 검사
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              구글 본사 서버의 공식 측정 화면을 새 창에서 직접 열어 100% 공식 데이터를 교차 확인하세요.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {googleOfficialTools.map((tool, idx) => (
                <a
                  key={idx}
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 rounded-2xl border border-blue-100 bg-blue-50/40 hover:bg-blue-50 hover:border-blue-300 transition-all group flex flex-col justify-between gap-3 shadow-2xs"
                >
                  <div>
                    <span className="text-[11px] font-black text-blue-700 block mb-1">
                      Google 공식 도구 #{idx + 1}
                    </span>
                    <p className="text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-blue-700">
                      {tool.name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {tool.desc}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-extrabold text-blue-600 group-hover:translate-x-1 transition-transform self-end">
                    <span>공식 검사창 열기</span>
                    <ExternalLink size={12} />
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* 구글 실시간 검색 노출 관측 */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                실시간 구글 검색 관측기 (Live Google Search Monitor)
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              구글 검색창을 직접 열어 내 블로그의 실제 색인 여부와 인용 링크를 클릭 한 번으로 확인하세요.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {googleLiveQueries.map((q, idx) => (
                <a
                  key={idx}
                  href={q.googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-blue-50 hover:border-blue-300 transition-all group flex flex-col justify-between gap-3"
                >
                  <div>
                    <span className="text-[11px] font-bold text-blue-600 block mb-1">
                      검색 명령어 #{idx + 1}
                    </span>
                    <p className="text-xs font-bold text-slate-800 line-clamp-1 group-hover:text-blue-700">
                      {q.query}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {q.label}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-extrabold text-blue-600 group-hover:translate-x-1 transition-transform self-end">
                    <span>구글에서 직접 확인</span>
                    <ExternalLink size={12} />
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
