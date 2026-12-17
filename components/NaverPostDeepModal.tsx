/* eslint-disable */
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  X,
  Zap,
  ExternalLink,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Image as ImageIcon,
  Link2,
  Loader2,
  Trophy,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Tag
} from 'lucide-react';
import {
  PostAnalysisItem,
  NaverPostDeepAudit,
  CompetitorSpec,
  CompetitorAvg,
  fetchNaverPostDeepAudit,
  checkNaverPostRank
} from '@/lib/blogRssAnalyzer';

interface NaverPostDeepModalProps {
  blogId: string;
  post: PostAnalysisItem;
  onClose: () => void;
  onHydratePost: (postId: string, patch: Partial<PostAnalysisItem>) => void;
}

export default function NaverPostDeepModal({
  blogId,
  post,
  onClose,
  onHydratePost,
}: NaverPostDeepModalProps) {
  const [activeTab, setActiveTab] = useState<'deep' | 'competitor'>('deep');
  const [deepAudit, setDeepAudit] = useState<NaverPostDeepAudit | null>(post.deepAudit || null);
  const [isLoadingDeep, setIsLoadingDeep] = useState<boolean>(false);
  const [deepError, setDeepError] = useState<string | null>(null);

  const [competitors, setCompetitors] = useState<CompetitorSpec[]>(post.competitors || []);
  const [competitorAvg, setCompetitorAvg] = useState<CompetitorAvg | null>(post.competitorAvg || null);
  const [isLoadingComp, setIsLoadingComp] = useState<boolean>(false);
  const [compError, setCompError] = useState<string | null>(null);
  const [customKeyword, setCustomKeyword] = useState<string>(post.searchKeyword || '');
  const activePostIdRef = useRef<string>(post.id);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const runDeepAudit = async (targetPost: PostAnalysisItem = post, kwOverride?: string) => {
    const targetId = targetPost.id;
    if (!targetPost.link) {
      setDeepError('실제 네이버 포스팅 링크가 없어 본문 크롤링을 진행할 수 없습니다.');
      return;
    }
    setIsLoadingDeep(true);
    setDeepError(null);
    const res = await fetchNaverPostDeepAudit(targetPost.link, kwOverride ?? customKeyword ?? targetPost.searchKeyword);
    if (!mountedRef.current || activePostIdRef.current !== targetId) return;

    if (res) {
      setDeepAudit(res);
      onHydratePost(targetId, {
        charCount: res.charCountWithoutSpaces || targetPost.charCount,
        imageCount: res.imageCount,
        gifCount: res.gifCount,
        videoCount: res.videoCount,
        dwellSeconds: res.dwellSeconds,
        comments: res.comments,
        likes: res.likes,
        isRealMetrics: true,
        isRssEstimated: false,
        deepAudit: res,
        status: res.qualityScore >= 75 ? 'good' : res.qualityScore >= 55 ? 'warning' : 'bad',
        statusText: res.qualityScore >= 75 ? '실측 우수' : res.qualityScore >= 55 ? '보강 권장' : '위험 점검',
      });
    } else {
      setDeepError('모바일 본문 크롤링에 일시 실패했습니다. 다시 시도 버튼을 눌러주세요.');
    }
    setIsLoadingDeep(false);
  };

  const runCompetitorCompare = async (kwOverride?: string, targetPost: PostAnalysisItem = post) => {
    const targetId = targetPost.id;
    const kw = (kwOverride ?? customKeyword ?? targetPost.searchKeyword ?? '').trim();
    if (!kw) return;
    setIsLoadingComp(true);
    setCompError(null);
    try {
      const rankRes = await checkNaverPostRank(
        blogId,
        { title: targetPost.title, link: targetPost.link, searchKeyword: kw },
        { compareTop: true }
      );
      if (!mountedRef.current || activePostIdRef.current !== targetId) return;

      const list = rankRes.competitors || [];
      setCompetitors(list);
      setCompetitorAvg(rankRes.competitorAvg || null);
      if (list.length === 0) {
        setCompError('상위 1~3위 경쟁글을 수집하지 못했습니다. 다른 세부 키워드로 다시 시도해보세요.');
      }
      onHydratePost(targetId, {
        searchKeyword: rankRes.keyword,
        naverRank: rankRes.detectedRank,
        naverRankStatus: rankRes.rankStatus,
        rankText: rankRes.rankText,
        statusBadge: rankRes.statusBadge,
        diagnosticNote: rankRes.diagnosticNote,
        detectedSection: rankRes.detectedSection,
        isIndexed: rankRes.isIndexed,
        indexedRank: rankRes.indexedRank,
        unifiedExposed: rankRes.unifiedExposed,
        mobileUnifiedExposed: rankRes.mobileUnifiedExposed,
        mobileUnifiedRank: rankRes.mobileUnifiedRank,
        mobileUnifiedSection: rankRes.mobileUnifiedSection,
        pcUnifiedExposed: rankRes.pcUnifiedExposed,
        pcUnifiedRank: rankRes.pcUnifiedRank,
        pcUnifiedSection: rankRes.pcUnifiedSection,
        blogTabRank: rankRes.blogTabRank,
        hasAiBriefing: rankRes.hasAiBriefing,
        hasSmartBlock: rankRes.hasSmartBlock,
        serpBlocks: rankRes.serpBlocks,
        naverUnifiedMobileUrl: rankRes.naverUnifiedMobileUrl,
        naverUnifiedPcUrl: rankRes.naverUnifiedPcUrl,
        naverBlogKeywordUrl: rankRes.naverBlogKeywordUrl,
        naverSearchUrl: rankRes.naverSearchUrl,
        naverBlogSearchUrl: rankRes.naverBlogSearchUrl,
        competitors: rankRes.competitors,
        competitorAvg: rankRes.competitorAvg,
      });
    } catch {
      if (mountedRef.current && activePostIdRef.current === targetId) {
        setCompError('경쟁글 비교 요청 중 일시 오류가 발생했습니다. 다시 시도해주세요.');
      }
    } finally {
      if (mountedRef.current && activePostIdRef.current === targetId) {
        setIsLoadingComp(false);
      }
    }
  };

  useEffect(() => {
    activePostIdRef.current = post.id;
    setDeepAudit(post.deepAudit || null);
    setDeepError(null);
    setCompetitors(post.competitors || []);
    setCompetitorAvg(post.competitorAvg || null);
    setCompError(null);
    setCustomKeyword(post.searchKeyword || '');

    if (!post.deepAudit && post.link) {
      runDeepAudit(post, post.searchKeyword);
    }
    if ((!post.competitors || post.competitors.length === 0) && post.searchKeyword) {
      runCompetitorCompare(post.searchKeyword, post);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  const myChar = deepAudit ? deepAudit.charCountWithoutSpaces : post.charCount;
  const myImg = deepAudit ? deepAudit.imageCount : post.imageCount;
  const myGif = deepAudit ? deepAudit.gifCount : post.gifCount;
  const myVideo = deepAudit ? deepAudit.videoCount : post.videoCount || 0;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200">
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-5 sm:p-6 text-white relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
            aria-label="닫기"
          >
            <X size={20} />
          </button>

          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-yellow-200 text-xs font-black">
              <Zap size={12} /> G-Inspect™ v3.0 통합검색 · 실본문 딥-진단
            </span>
            {deepAudit && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-100 text-xs font-black border border-emerald-300/30">
                실측 품질 {deepAudit.qualityScore}점 · {deepAudit.ttfbMs}ms 크롤링 완료
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-xl font-black tracking-tight line-clamp-2 pr-8">
            {post.title}
          </h3>

          <div className="flex items-center gap-2 mt-2.5 text-xs text-indigo-100 flex-wrap">
            <span>발행: {post.publishedAt}</span>
            <span>•</span>
            <span>실측 본문: {myChar.toLocaleString()}자</span>
            <span>•</span>
            <span>사진 {myImg}장 / 움짤 {myGif}개</span>
            {deepAudit && (deepAudit.likes !== null || deepAudit.comments !== null) && (
              <>
                <span>•</span>
                <span>
                  공감 {deepAudit.likes ?? '-'} · 댓글 {deepAudit.comments ?? '-'}
                </span>
              </>
            )}
            {post.link && (
              <>
                <span>•</span>
                <a
                  href={post.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-white inline-flex items-center gap-1 font-bold bg-white/20 px-2 py-0.5 rounded"
                >
                  원문 보기 <ExternalLink size={11} />
                </a>
              </>
            )}
          </div>

          {/* 모달 내부 탭 */}
          <div className="flex items-center gap-2 mt-4">
            <button
              type="button"
              onClick={() => setActiveTab('deep')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                activeTab === 'deep'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <FileText size={13} />
              <span>실본문 4대 정밀 진단</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('competitor')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                activeTab === 'competitor'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Trophy size={13} />
              <span>상위 1~3위 경쟁글 격차 비교</span>
              {competitors.length > 0 && (
                <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded text-[10px]">
                  {competitors.length}건
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 모달 본문 */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto text-left">
          {/* 탭 1: 실본문 4대 정밀 진단 */}
          {activeTab === 'deep' && (
            <>
              {isLoadingDeep ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto" />
                  <div className="text-sm font-black text-slate-800">
                    네이버 모바일 실본문(`m.blog.naver.com`)을 직접 크롤링해 분석 중입니다...
                  </div>
                  <p className="text-xs text-slate-400">
                    형태소 빈도 · 금칙어/과장광고 · 외부 제휴링크 · 실제 댓글/공감을 실측합니다.
                  </p>
                </div>
              ) : deepError ? (
                <div className="p-5 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
                  <p className="text-xs font-bold text-rose-700">⚠️ {deepError}</p>
                  <button
                    type="button"
                    onClick={() => runDeepAudit()}
                    className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <RefreshCw size={13} /> 다시 크롤링하기
                  </button>
                </div>
              ) : deepAudit ? (
                <>
                  {/* 실측 맞춤 처방 요약 */}
                  {deepAudit.prescriptions.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-black text-slate-500">실본문 크롤링 기반 핵심 처방</div>
                      {deepAudit.prescriptions.map((p, idx) => (
                        <div
                          key={idx}
                          className={`p-3.5 rounded-2xl border text-xs ${
                            p.severity === 'critical'
                              ? 'bg-rose-50 border-rose-200 text-rose-900'
                              : p.severity === 'warning'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          }`}
                        >
                          <div className="font-black flex items-center gap-1.5 mb-0.5">
                            {p.severity === 'good' ? (
                              <CheckCircle2 size={14} className="text-emerald-600" />
                            ) : (
                              <AlertTriangle
                                size={14}
                                className={p.severity === 'critical' ? 'text-rose-600' : 'text-amber-600'}
                              />
                            )}
                            <span>[{p.area}] {p.message}</span>
                          </div>
                          {p.action && <p className="pl-5 text-[11px] opacity-90 font-semibold">👉 {p.action}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 1. 실측 형태소 & 키워드 빈도 */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                        <FileText size={16} className="text-indigo-600" />
                        <span>1. 실측 형태소 분석 &amp; 제목-본문 일치도</span>
                      </div>
                      <span
                        className={`text-xs font-black px-2 py-0.5 rounded border ${
                          deepAudit.titleBodyMatchRate >= 60
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : 'text-amber-700 bg-amber-50 border-amber-200'
                        }`}
                      >
                        일치도 {deepAudit.titleBodyMatchRate}%
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                        <div className="text-[10px] text-slate-400 font-bold">공백 제외 글자수</div>
                        <div className="font-black text-slate-900">
                          {deepAudit.charCountWithoutSpaces.toLocaleString()}자
                        </div>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                        <div className="text-[10px] text-slate-400 font-bold">문단 / 긴 문단</div>
                        <div className="font-black text-slate-900">
                          {deepAudit.paragraphCount}개 /{' '}
                          <span className={deepAudit.longParagraphCount >= 4 ? 'text-amber-600' : 'text-emerald-600'}>
                            {deepAudit.longParagraphCount}개
                          </span>
                        </div>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                        <div className="text-[10px] text-slate-400 font-bold">소제목·인용구</div>
                        <div className="font-black text-slate-900">
                          {deepAudit.headingCount + deepAudit.quoteCount}개
                        </div>
                      </div>
                      <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                        <div className="text-[10px] text-slate-400 font-bold">과반복 경고어</div>
                        <div
                          className={`font-black ${
                            deepAudit.overusedKeywords.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {deepAudit.overusedKeywords.length}종
                        </div>
                      </div>
                    </div>

                    {deepAudit.topKeywords.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {deepAudit.topKeywords.map((k) => (
                          <span
                            key={k.word}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                              k.isOverused
                                ? 'bg-rose-50 text-rose-700 border-rose-300'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {k.word} <strong>{k.count}회</strong> ({k.density}%)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 2. 실측 금칙어 & 스팸 필터 */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                        {deepAudit.detectedRisks.length > 0 ? (
                          <ShieldAlert size={16} className="text-rose-600" />
                        ) : (
                          <ShieldCheck size={16} className="text-emerald-600" />
                        )}
                        <span>2. 실제 금칙어 · 과장/의료법 · 공정위 검출</span>
                      </div>
                      <span
                        className={`text-xs font-black px-2 py-0.5 rounded border ${
                          deepAudit.detectedRisks.length > 0
                            ? 'text-rose-700 bg-rose-50 border-rose-200'
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        {deepAudit.detectedRisks.length > 0
                          ? `위험어 ${deepAudit.detectedRisks.length}종 발견`
                          : '위험어 0건 (안전)'}
                      </span>
                    </div>

                    {deepAudit.detectedRisks.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {deepAudit.detectedRisks.map((r, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 bg-rose-100 text-rose-800 border border-rose-300 rounded-lg text-xs font-black"
                          >
                            🚨 {r.word} ({r.category}, {r.count}회)
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100">
                        ✅ 실본문 전체 스캔 결과 비속어·의료법 과장어·금융 스팸어가 전혀 검출되지 않았습니다.
                      </p>
                    )}

                    <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                      <span className="font-bold">공정위/내돈내산 표기:</span>
                      {deepAudit.hasDisclosure ? (
                        <span className="text-emerald-700 font-black bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          감지됨 ({deepAudit.matchedDisclosures.join(', ')})
                        </span>
                      ) : (
                        <span className="text-slate-400 font-bold">미감지</span>
                      )}
                    </div>
                  </div>

                  {/* 3. 미디어 & 링크 실측 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
                      <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                        <ImageIcon size={16} className="text-purple-600" />
                        <span>3. 미디어 &amp; 체류시간 실측</span>
                      </div>
                      <div className="text-xs text-slate-700 space-y-1">
                        <div>• 첨부 사진: <strong>{deepAudit.imageCount}장</strong> (ALT 누락 {deepAudit.missingAltCount}장)</div>
                        <div>• 움짤(GIF): <strong className="text-purple-600">{deepAudit.gifCount}개</strong> · 동영상: <strong>{deepAudit.videoCount}개</strong></div>
                        <div>• 실측 예상 체류: <strong className="text-indigo-600">{deepAudit.dwellSeconds}초</strong></div>
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
                      <div className="flex items-center gap-2 font-black text-slate-800 text-sm">
                        <Link2 size={16} className="text-blue-600" />
                        <span>4. 외부 링크 &amp; 해시태그</span>
                      </div>
                      <div className="text-xs text-slate-700 space-y-1">
                        <div>• 네이버 내부링크: <strong>{deepAudit.internalNaverLinksCount}개</strong> · 외부링크: <strong>{deepAudit.outboundLinksCount}개</strong></div>
                        <div>
                          • 제휴/단축 URL:{' '}
                          <strong className={deepAudit.riskyAffiliateLinks.length > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                            {deepAudit.riskyAffiliateLinks.length}개
                          </strong>
                        </div>
                        <div className="flex items-center gap-1 flex-wrap pt-1">
                          <Tag size={11} className="text-slate-400" />
                          <span className="text-[11px] text-slate-500">
                            해시태그 {deepAudit.tags.length}개
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}

          {/* 탭 2: 상위 1~3위 경쟁글 1:1 격차 비교 */}
          {activeTab === 'competitor' && (
            <div className="space-y-4">
              {/* 비교 키워드 입력 바 */}
              <div className="flex flex-col sm:flex-row gap-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <input
                  type="text"
                  value={customKeyword}
                  onChange={(e) => setCustomKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runCompetitorCompare()}
                  placeholder="비교할 검색 키워드 입력"
                  className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => runCompetitorCompare()}
                  disabled={isLoadingComp}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isLoadingComp ? <Loader2 size={13} className="animate-spin" /> : <Trophy size={13} />}
                  <span>상위 1~3위 실측 비교</span>
                </button>
              </div>

              {isLoadingComp ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 size={30} className="animate-spin text-indigo-600 mx-auto" />
                  <div className="text-sm font-black text-slate-800">
                    &lsquo;{customKeyword}&rsquo; 실제 통합검색 노출 검증 &amp; 상위 1~3위 경쟁글 크롤링 중입니다...
                  </div>
                </div>
              ) : (
                <>
                  {/* 통합검색(모바일·PC) 실노출 & SERP 블록 구성 검증 카드 (v3.0) */}
                  {post.naverRankStatus && post.naverRankStatus !== 'pending' && (
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-black text-slate-900">
                          🔍 실제 네이버 통합검색 노출 교차 검증 ({customKeyword || post.searchKeyword})
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(post.naverUnifiedMobileUrl || post.naverSearchUrl) && (
                            <a
                              href={post.naverUnifiedMobileUrl || post.naverSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-black px-2 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center gap-1"
                            >
                              📱 모바일 통검 확인 <ExternalLink size={10} />
                            </a>
                          )}
                          {post.naverUnifiedPcUrl && (
                            <a
                              href={post.naverUnifiedPcUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-black px-2 py-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 inline-flex items-center gap-1"
                            >
                              💻 PC 통검 확인 <ExternalLink size={10} />
                            </a>
                          )}
                          {post.naverBlogKeywordUrl && (
                            <a
                              href={post.naverBlogKeywordUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-black px-2 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 inline-flex items-center gap-1"
                            >
                              블로그탭 <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div className={`p-3 rounded-xl border ${post.mobileUnifiedExposed ? 'bg-emerald-50/70 border-emerald-200' : 'bg-white border-slate-200'}`}>
                          <div className="text-[10px] font-bold text-slate-500">📱 모바일 통합검색</div>
                          <div className={`text-sm font-black mt-0.5 ${post.mobileUnifiedExposed ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {post.mobileUnifiedExposed ? `${post.mobileUnifiedRank}위 노출` : '1페이지 미노출'}
                          </div>
                          {post.mobileUnifiedSection && (
                            <div className="text-[10px] text-emerald-700 font-semibold mt-0.5 truncate">
                              {post.mobileUnifiedSection}
                            </div>
                          )}
                        </div>
                        <div className={`p-3 rounded-xl border ${post.pcUnifiedExposed ? 'bg-blue-50/70 border-blue-200' : 'bg-white border-slate-200'}`}>
                          <div className="text-[10px] font-bold text-slate-500">💻 PC 통합검색</div>
                          <div className={`text-sm font-black mt-0.5 ${post.pcUnifiedExposed ? 'text-blue-700' : 'text-slate-500'}`}>
                            {post.pcUnifiedExposed ? `${post.pcUnifiedRank}위 노출` : '1페이지 미노출'}
                          </div>
                          {post.pcUnifiedSection && (
                            <div className="text-[10px] text-blue-700 font-semibold mt-0.5 truncate">
                              {post.pcUnifiedSection}
                            </div>
                          )}
                        </div>
                        <div className="p-3 rounded-xl border bg-white border-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">📑 블로그탭 / 색인</div>
                          <div className="text-sm font-black mt-0.5 text-slate-800">
                            {post.blogTabRank != null ? `블로그탭 ${post.blogTabRank}위` : post.isIndexed ? '제목 색인 정상' : '미색인 의심'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                            {post.hasAiBriefing ? '✨ AI 브리핑 감지됨' : post.hasSmartBlock ? '🧩 스마트블록 키워드' : '일반 통합검색'}
                          </div>
                        </div>
                      </div>

                      {post.serpBlocks && post.serpBlocks.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          <span className="text-[10px] font-black text-slate-500">현재 통검 블록 구성:</span>
                          {post.serpBlocks.map((b, bIdx) => (
                            <span
                              key={bIdx}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {competitorAvg && competitors.length > 0 ? (
                <>
                  {/* 내 글 vs 1~3위 평균 스펙 격차 카드 */}
                  <div className="bg-gradient-to-br from-indigo-50 via-white to-purple-50 rounded-2xl p-4 border border-indigo-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-indigo-950">
                        📊 내 글 vs 현재 상위 {competitorAvg.sampleCount}개 평균 스펙 비교
                      </span>
                      <span className="text-[11px] font-bold text-indigo-600">
                        키워드: {customKeyword}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      {[
                        {
                          label: '글자수',
                          mine: myChar,
                          top: competitorAvg.charCount,
                          unit: '자',
                        },
                        {
                          label: '이미지',
                          mine: myImg,
                          top: competitorAvg.imageCount,
                          unit: '장',
                        },
                        {
                          label: '움짤(GIF)',
                          mine: myGif,
                          top: competitorAvg.gifCount,
                          unit: '개',
                        },
                        {
                          label: '동영상',
                          mine: myVideo,
                          top: competitorAvg.videoCount,
                          unit: '개',
                        },
                      ].map((m) => {
                        const diff = Number((m.mine - m.top).toFixed(1));
                        const isAhead = diff >= 0;
                        return (
                          <div key={m.label} className="bg-white p-3 rounded-xl border border-slate-200/80">
                            <div className="text-[11px] text-slate-400 font-bold">{m.label}</div>
                            <div className="mt-1 flex items-baseline justify-between">
                              <span className="font-black text-slate-900">
                                나 {m.mine.toLocaleString()}{m.unit}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              1~3위 평균 {m.top.toLocaleString()}{m.unit}
                            </div>
                            <div
                              className={`mt-1 text-[10px] font-black px-1.5 py-0.5 rounded w-fit ${
                                isAhead ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {isAhead ? `우세 (+${diff})` : `부족 (${diff})`}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 상위 1~3위 개별 경쟁글 리스트 */}
                  <div className="space-y-2">
                    <div className="text-xs font-black text-slate-500">현재 네이버 검색 상위 경쟁 포스팅</div>
                    {competitors.map((comp) => (
                      <div
                        key={comp.url}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          comp.isMyBlog
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : 'bg-slate-50 border-slate-200/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-indigo-600 text-white">
                              {comp.rank}위
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">@{comp.blogId}</span>
                            {comp.isMyBlog && (
                              <span className="text-[10px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                                내 글
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 line-clamp-1">{comp.title}</div>
                          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2.5">
                            <span>글자 {comp.charCount.toLocaleString()}자</span>
                            <span>사진 {comp.imageCount}장</span>
                            <span className="text-purple-600 font-bold">움짤 {comp.gifCount}개</span>
                            <span>동영상 {comp.videoCount}개</span>
                          </div>
                        </div>
                        <a
                          href={comp.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 bg-white hover:bg-indigo-600 text-slate-500 hover:text-white rounded-xl border border-slate-200 shrink-0 transition-colors"
                          title="경쟁글 열기"
                        >
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    ))}
                  </div>
                </>
              ) : compError ? (
                <div className="p-5 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
                  <p className="text-xs font-bold text-rose-700">⚠️ {compError}</p>
                  <button
                    type="button"
                    onClick={() => runCompetitorCompare()}
                    className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <RefreshCw size={13} /> 다시 비교하기
                  </button>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-400 font-bold bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  상단 [상위 1~3위 실측 비교] 버튼을 눌러 현재 검색 결과 1~3위 글의 스펙을 불러오세요.
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>

        {/* 모달 푸터 */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-colors"
            >
              🎞️ 무료 움짤 만들기
            </Link>
            <Link
              href="/sticker"
              className="px-3.5 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded-xl text-xs font-black transition-colors"
            >
              ✨ 요약 스티커 만들기
            </Link>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-black"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
