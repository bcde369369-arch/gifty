/* eslint-disable */
'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Globe,
  RefreshCw,
  Loader2,
  ExternalLink,
  Zap,
  AlertTriangle,
  CheckCircle2,
  Square,
  ArrowRight,
  Layers
} from 'lucide-react';
import {
  BlogAnalysisResult,
  PostAnalysisItem,
  checkNaverPostRank
} from '@/lib/blogRssAnalyzer';
import { checkGoogleIndexStatus } from '@/lib/googleSeoAnalyzer';

interface CrossEngineMatrixViewProps {
  blogData: BlogAnalysisResult | null;
  onUpdatePosts: (posts: PostAnalysisItem[]) => void;
  onOpenDeepModal: (post: PostAnalysisItem) => void;
  onJumpToGoogleLab: () => void;
}

type QuadrantKey = 'all' | 'double_win' | 'google_only' | 'naver_only' | 'double_miss';

interface GoogleCheckState {
  status: 'indexed' | 'missing' | 'unverified' | 'pending';
  isOfficialApi?: boolean;
  googleSerpUrl?: string;
  searchConsoleInspectUrl?: string;
}

export default function CrossEngineMatrixView({
  blogData,
  onUpdatePosts,
  onOpenDeepModal,
  onJumpToGoogleLab,
}: CrossEngineMatrixViewProps) {
  const [googleMap, setGoogleMap] = useState<Record<string, GoogleCheckState>>({});
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [quadrantFilter, setQuadrantFilter] = useState<QuadrantKey>('all');
  const abortRef = useRef<boolean>(false);
  const activeBlogIdRef = useRef<string>(blogData?.blogId || '');

  useEffect(() => {
    activeBlogIdRef.current = blogData?.blogId || '';
    abortRef.current = true;
    setGoogleMap({});
    setQuadrantFilter('all');
    setIsRunning(false);
    setProgress(null);
    return () => {
      abortRef.current = true;
    };
  }, [blogData?.blogId]);

  const posts = blogData?.posts || [];

  const getNaverExposed = (p: PostAnalysisItem): boolean | null => {
    const st = p.naverRankStatus;
    if (!st || st === 'pending') return null;
    return st === 'rank1' || st === 'rank2_5' || st === 'rank6_30' || st === 'rank2_30';
  };

  const getGoogleExposed = (p: PostAnalysisItem): boolean | null => {
    const g = googleMap[p.id];
    if (!g || g.status === 'pending') return null;
    if (g.status === 'indexed') return true;
    if (g.status === 'missing') return false;
    // API 키 미설정 환경에서는 URL 구조/분량/링크 존재 기반 적격성 표시 (unverified)
    return null;
  };

  // 네이버 + 구글 동시 4병렬 고속 통합 진단
  const handleRunCrossScan = async () => {
    if (!blogData || isRunning || posts.length === 0) return;
    const scanBlogId = blogData.blogId;
    abortRef.current = false;
    setIsRunning(true);

    const targetPosts = posts.slice(0, 30);
    setProgress({ current: 0, total: targetPosts.length });

    const updatedPosts = [...posts];
    let completed = 0;
    const CONCURRENCY = 4;

    const worker = async (startIdx: number) => {
      for (let i = startIdx; i < targetPosts.length; i += CONCURRENCY) {
        if (abortRef.current || activeBlogIdRef.current !== scanBlogId) break;
        const p = updatedPosts[i];
        try {
          const [naverRes, googleRes] = await Promise.all([
            p.naverRankStatus && p.naverRankStatus !== 'pending'
              ? Promise.resolve(null)
              : checkNaverPostRank(scanBlogId, p),
            p.link
              ? checkGoogleIndexStatus(p.link, p.title).catch(() => null)
              : Promise.resolve(null),
          ]);

          if (activeBlogIdRef.current !== scanBlogId) break;

          if (naverRes) {
            updatedPosts[i] = {
              ...p,
              searchKeyword: naverRes.keyword,
              naverRank: naverRes.detectedRank,
              naverRankStatus: naverRes.rankStatus,
              rankText: naverRes.rankText,
              statusBadge: naverRes.statusBadge,
              diagnosticNote: naverRes.diagnosticNote,
              detectedSection: naverRes.detectedSection,
              isIndexed: naverRes.isIndexed,
              indexedRank: naverRes.indexedRank,
              naverSearchUrl: naverRes.naverSearchUrl,
              naverBlogSearchUrl: naverRes.naverBlogSearchUrl,
            };
          }

          if (googleRes) {
            setGoogleMap((prev) => ({
              ...prev,
              [p.id]: {
                status:
                  googleRes.isIndexed === true
                    ? 'indexed'
                    : googleRes.isIndexed === false
                    ? 'missing'
                    : 'unverified',
                isOfficialApi: googleRes.isOfficialApi,
                googleSerpUrl: googleRes.googleSerpUrl,
                searchConsoleInspectUrl: googleRes.searchConsoleInspectUrl,
              },
            }));
          }
        } catch {
          // ignore
        } finally {
          completed++;
          if (activeBlogIdRef.current === scanBlogId) {
            setProgress({ current: completed, total: targetPosts.length });
          }
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, (_, idx) => worker(idx)));
    if (activeBlogIdRef.current !== scanBlogId) return;

    onUpdatePosts(updatedPosts);
    setIsRunning(false);
    setProgress(null);
  };

  // 사분면 분류 집계 (실제 구글 색인 확인된 항목만 4분면 확정, 미확인 항목은 별도 집계)
  const classified = useMemo(() => {
    const doubleWin: PostAnalysisItem[] = [];
    const googleOnly: PostAnalysisItem[] = [];
    const naverOnly: PostAnalysisItem[] = [];
    const doubleMiss: PostAnalysisItem[] = [];
    const unverifiedGoogleList: PostAnalysisItem[] = [];
    const pendingList: PostAnalysisItem[] = [];

    for (const p of posts.slice(0, 30)) {
      const nOk = getNaverExposed(p);
      const gOk = getGoogleExposed(p);

      if (nOk === null) {
        pendingList.push(p);
      } else if (gOk === null) {
        unverifiedGoogleList.push(p);
      } else if (nOk && gOk) {
        doubleWin.push(p);
      } else if (!nOk && gOk) {
        googleOnly.push(p);
      } else if (nOk && !gOk) {
        naverOnly.push(p);
      } else {
        doubleMiss.push(p);
      }
    }

    return { doubleWin, googleOnly, naverOnly, doubleMiss, unverifiedGoogleList, pendingList };
  }, [posts, googleMap]);

  const filteredPosts = useMemo(() => {
    if (quadrantFilter === 'double_win') return classified.doubleWin;
    if (quadrantFilter === 'google_only') return classified.googleOnly;
    if (quadrantFilter === 'naver_only') return classified.naverOnly;
    if (quadrantFilter === 'double_miss') return classified.doubleMiss;
    return posts.slice(0, 30);
  }, [quadrantFilter, classified, posts]);

  if (!blogData) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 text-sm text-slate-500 font-bold">
        먼저 1:1 블로그 정밀 진단에서 블로그를 분석해주세요.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 상단 배너 */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-blue-950 rounded-3xl p-6 sm:p-7 text-white border border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-black border border-cyan-400/30 mb-2">
            <Globe size={13} />
            <span>Gifty 독점 ｜ Naver × Google 듀얼 검색엔진 매트릭스</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            네이버 × 구글 <span className="text-cyan-400">통합 노출 4분면 매트릭스</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            <strong>{blogData.nickname} (@{blogData.blogId})</strong>의 최근 30편을 네이버 스마트블록과 구글 색인 기준으로 교차 분석해 리라이팅 우선순위를 한눈에 보여줍니다.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRunning ? (
            <button
              type="button"
              onClick={() => {
                abortRef.current = true;
              }}
              className="px-4 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black flex items-center gap-1.5 shadow-lg"
            >
              <Square size={13} />
              <span>중지 ({progress?.current}/{progress?.total})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunCrossScan}
              className="px-5 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 text-slate-950 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg active:scale-95 transition-all"
            >
              <RefreshCw size={15} />
              <span>⚡ 네이버+구글 동시 4병렬 스캔</span>
            </button>
          )}
        </div>
      </div>

      {/* 구글 미확인 안내 배너 (허위 확정 분류 방지) */}
      {classified.unverifiedGoogleList.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900">
          <div className="font-bold">
            ℹ️ 네이버 노출 진단이 완료된 <strong>{classified.unverifiedGoogleList.length}편</strong>은 구글 공식 API 미연동 또는 구글 스캔 전 상태라 4분면 확정 수치에 임의 포함하지 않았습니다. 상단 스캔 실행 또는 아래 표의 <strong>site: 직접확인</strong>으로 실제 구글 색인을 검증하세요.
          </div>
        </div>
      )}

      {/* 2x2 전략 매트릭스 사분면 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1사분면: 더블 효자 글 */}
        <button
          type="button"
          onClick={() => setQuadrantFilter(quadrantFilter === 'double_win' ? 'all' : 'double_win')}
          className={`text-left p-5 rounded-3xl border transition-all ${
            quadrantFilter === 'double_win'
              ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
              : 'bg-white border-slate-200/90 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
              🏆 네이버 O × 구글 O
            </span>
            <span className="text-2xl font-black text-emerald-700">{classified.doubleWin.length}편</span>
          </div>
          <h3 className="text-sm font-black text-slate-900">더블 효자 글 (양대 포털 동시 유입)</h3>
          <p className="text-xs text-slate-500 mt-1">
            네이버와 구글 모두에서 경쟁력이 높은 핵심 자산입니다. 수익화 링크와 최신 정보 업데이트로 수명을 극대화하세요.
          </p>
        </button>

        {/* 2사분면: 구글 생존 글 */}
        <button
          type="button"
          onClick={() => setQuadrantFilter(quadrantFilter === 'google_only' ? 'all' : 'google_only')}
          className={`text-left p-5 rounded-3xl border transition-all ${
            quadrantFilter === 'google_only'
              ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-200'
              : 'bg-white border-slate-200/90 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full">
              🔵 네이버 X × 구글 O
            </span>
            <span className="text-2xl font-black text-blue-700">{classified.googleOnly.length}편</span>
          </div>
          <h3 className="text-sm font-black text-slate-900">구글 생존 글 (네이버 재노출 1순위)</h3>
          <p className="text-xs text-slate-500 mt-1">
            문서 품질은 충분해 구글엔 유리하지만 네이버 스마트블록에서 밀린 글입니다. 제목 키워드 조정과 움짤 보강으로 네이버 유입을 되살리세요.
          </p>
        </button>

        {/* 3사분면: 구글 기회 손실 */}
        <button
          type="button"
          onClick={() => setQuadrantFilter(quadrantFilter === 'naver_only' ? 'all' : 'naver_only')}
          className={`text-left p-5 rounded-3xl border transition-all ${
            quadrantFilter === 'naver_only'
              ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
              : 'bg-white border-slate-200/90 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">
              🟢 네이버 O × 구글 X
            </span>
            <span className="text-2xl font-black text-amber-700">{classified.naverOnly.length}편</span>
          </div>
          <h3 className="text-sm font-black text-slate-900">구글 기회 손실 글 (구글 색인 보강 대상)</h3>
          <p className="text-xs text-slate-500 mt-1">
            네이버에선 상위 노출 중이나 구글 색인이 약한 글입니다. 구글 웹 연구소의 누락 복구 큐에서 소제목·메타를 점검하세요.
          </p>
        </button>

        {/* 4사분면: 긴급 리라이팅 */}
        <button
          type="button"
          onClick={() => setQuadrantFilter(quadrantFilter === 'double_miss' ? 'all' : 'double_miss')}
          className={`text-left p-5 rounded-3xl border transition-all ${
            quadrantFilter === 'double_miss'
              ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-200'
              : 'bg-white border-slate-200/90 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-rose-700 bg-rose-100 px-2.5 py-1 rounded-full">
              🚨 네이버 X × 구글 X
            </span>
            <span className="text-2xl font-black text-rose-700">{classified.doubleMiss.length}편</span>
          </div>
          <h3 className="text-sm font-black text-slate-900">긴급 리라이팅 대상 (양쪽 모두 취약)</h3>
          <p className="text-xs text-slate-500 mt-1">
            분량 부족·금칙어·키워드 과다 경쟁 가능성이 높습니다. 실본문 딥-진단으로 원인을 바로 확인하세요.
          </p>
        </button>
      </div>

      {/* 필터링된 매트릭스 테이블 */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-indigo-600" />
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              통합 매트릭스 상세 목록 ({filteredPosts.length}편)
            </h3>
            {quadrantFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setQuadrantFilter('all')}
                className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md"
              >
                전체 보기
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onJumpToGoogleLab}
            className="text-xs font-black text-blue-600 hover:text-blue-800 flex items-center gap-1"
          >
            <span>구글 누락 점검 센터로 이동</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold">
                <th className="py-2.5 px-3">포스팅 제목</th>
                <th className="py-2.5 px-3 text-center">🟢 네이버 노출</th>
                <th className="py-2.5 px-3 text-center">🔵 구글 색인</th>
                <th className="py-2.5 px-3 text-center">빠른 검증 / 액션</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPosts.map((post) => {
                const g = googleMap[post.id];
                const googleSerpUrl =
                  g?.googleSerpUrl ||
                  (post.link
                    ? `https://www.google.com/search?q=${encodeURIComponent(`site:${post.link.split('?')[0]}`)}`
                    : '');
                return (
                  <tr key={post.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-bold text-slate-900 line-clamp-1">{post.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {post.publishedAt} · 키워드: {post.searchKeyword || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`px-2 py-1 rounded-lg font-black text-[11px] ${
                          post.naverRankStatus === 'rank1'
                            ? 'bg-rose-500 text-white'
                            : post.naverRankStatus === 'rank2_5' || post.naverRankStatus === 'rank6_30'
                            ? 'bg-emerald-500 text-white'
                            : post.naverRankStatus === 'smartblock_miss'
                            ? 'bg-amber-100 text-amber-900'
                            : post.naverRankStatus === 'total_missing'
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {post.rankText || '진단 대기'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {g?.status === 'indexed' ? (
                        <span className="px-2 py-1 rounded-lg font-black text-[11px] bg-blue-600 text-white">
                          구글 색인 O
                        </span>
                      ) : g?.status === 'missing' ? (
                        <span className="px-2 py-1 rounded-lg font-black text-[11px] bg-rose-100 text-rose-700">
                          구글 누락 X
                        </span>
                      ) : googleSerpUrl ? (
                        <a
                          href={googleSerpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold text-[11px] bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
                        >
                          <span>site: 직접확인</span>
                          <ExternalLink size={10} />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-bold">링크 없음</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenDeepModal(post)}
                        className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Zap size={11} />
                        <span>딥진단</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
