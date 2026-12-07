/* eslint-disable */
'use client';

import React, { useState, useEffect } from 'react';
import {
  Swords,
  Search,
  RefreshCw,
  Trophy,
  ExternalLink,
  Zap,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Users
} from 'lucide-react';
import {
  BlogAnalysisResult,
  fetchRealNaverBlogAnalysis,
  extractNaverBlogId
} from '@/lib/blogRssAnalyzer';

interface NaverBlogVsViewProps {
  defaultMyBlogId?: string;
  defaultMyBlogData?: BlogAnalysisResult | null;
  onSelectBlogForAudit?: (blogId: string) => void;
}

export default function NaverBlogVsView({
  defaultMyBlogId = 'masining',
  defaultMyBlogData,
  onSelectBlogForAudit,
}: NaverBlogVsViewProps) {
  const [myId, setMyId] = useState<string>(defaultMyBlogId);
  const [rivalId, setRivalId] = useState<string>('');
  const [myData, setMyData] = useState<BlogAnalysisResult | null>(defaultMyBlogData || null);
  const [rivalData, setRivalData] = useState<BlogAnalysisResult | null>(null);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (defaultMyBlogId) {
      setMyId(defaultMyBlogId);
    }
    if (defaultMyBlogData) {
      setMyData(defaultMyBlogData);
    }
  }, [defaultMyBlogId, defaultMyBlogData]);

  const handleRunVs = async (e?: React.FormEvent, customRival?: string) => {
    if (e) e.preventDefault();
    const cleanMy = extractNaverBlogId(myId);
    const cleanRival = extractNaverBlogId(customRival ?? rivalId);

    if (!cleanMy || !cleanRival) {
      setErrorMsg('내 블로그 ID와 비교할 경쟁 블로그 ID를 모두 입력해주세요.');
      return;
    }
    if (cleanMy.toLowerCase() === cleanRival.toLowerCase()) {
      setErrorMsg('서로 다른 두 네이버 블로그 ID를 입력해주세요.');
      return;
    }

    if (customRival) setRivalId(cleanRival);
    setErrorMsg(null);
    setIsComparing(true);

    try {
      const [resMy, resRival] = await Promise.all([
        myData && myData.blogId.toLowerCase() === cleanMy.toLowerCase() && myData.isRealData
          ? Promise.resolve(myData)
          : fetchRealNaverBlogAnalysis(cleanMy, 30),
        fetchRealNaverBlogAnalysis(cleanRival, 30),
      ]);

      if (!resMy || !resRival) {
        setErrorMsg(
          !resMy && !resRival
            ? '두 블로그 모두 RSS/공개 데이터를 불러오지 못했습니다. 아이디를 확인해주세요.'
            : !resMy
            ? `'${cleanMy}' 블로그의 공개 데이터를 찾을 수 없습니다.`
            : `'${cleanRival}' 블로그의 공개 데이터를 찾을 수 없습니다.`
        );
      } else {
        setMyData(resMy);
        setRivalData(resRival);
      }
    } catch {
      setErrorMsg('비교 데이터 수집 중 일시 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setIsComparing(false);
    }
  };

  // 이중 겹침 5각 레이더 차트 좌표 생성 헬퍼
  const buildRadarPolygon = (scores: BlogAnalysisResult['radarScores']) => {
    const qR = 65 * (scores.quality / 100);
    const eR = 65 * (scores.exposure / 100);
    const cR = 65 * (scores.communication / 100);
    const iR = 65 * (scores.inflow / 100);
    const aR = 65 * (scores.activity / 100);
    return [
      [100, 100 - qR],
      [100 + eR * 0.95, 100 - eR * 0.31],
      [100 + cR * 0.59, 100 + cR * 0.81],
      [100 - iR * 0.59, 100 + iR * 0.81],
      [100 - aR * 0.95, 100 - aR * 0.31],
    ]
      .map((pt) => pt.join(','))
      .join(' ');
  };

  const comparisons =
    myData && rivalData
      ? [
          {
            label: '이웃 수 (소통 체급)',
            myVal: myData.neighborCount,
            rivalVal: rivalData.neighborCount,
            hideWinWhenZero: true,
            format: (v: number) => (v > 0 ? `${v.toLocaleString()}명` : '비공개'),
          },
          {
            label: '오늘 방문자 (유입 체급)',
            myVal: myData.avgDailyVisitors,
            rivalVal: rivalData.avgDailyVisitors,
            hideWinWhenZero: true,
            format: (v: number) => (v > 0 ? `${v.toLocaleString()}명` : '비공개'),
          },
          {
            label: '최근 30일 발행량 (활동성)',
            myVal: myData.monthlyPostCount,
            rivalVal: rivalData.monthlyPostCount,
            hideWinWhenZero: false,
            format: (v: number) => `${v}편`,
          },
          {
            label: 'C-Rank 주제 집중도',
            myVal: myData.topicConsistency,
            rivalVal: rivalData.topicConsistency,
            hideWinWhenZero: false,
            format: (v: number) => `${v}%`,
          },
          {
            label: '평균 글자수 (RSS 추정)',
            myVal: myData.avgCharCount,
            rivalVal: rivalData.avgCharCount,
            hideWinWhenZero: false,
            format: (v: number) => `${v.toLocaleString()}자`,
          },
          {
            label: '평균 이미지 수',
            myVal: myData.avgImageCount,
            rivalVal: rivalData.avgImageCount,
            hideWinWhenZero: false,
            format: (v: number) => `${v}장`,
          },
          {
            label: '움짤(GIF) 활용률',
            myVal: myData.gifUsageRate,
            rivalVal: rivalData.gifUsageRate,
            hideWinWhenZero: false,
            format: (v: number) => `${v}%`,
          },
        ]
      : [];

  // 이기기 위한 3대 맞춤 전략 도출
  const winningActions = (() => {
    if (!myData || !rivalData) return [];
    const tips: string[] = [];
    if (rivalData.monthlyPostCount > myData.monthlyPostCount) {
      tips.push(
        `📅 발행 빈도 격차: 상대 블로그는 최근 30일간 ${rivalData.monthlyPostCount}편을 발행했습니다(내 블로그 ${myData.monthlyPostCount}편). 주 ${Math.max(
          2,
          Math.ceil((rivalData.monthlyPostCount - myData.monthlyPostCount) / 4)
        )}회 이상 발행 리듬을 끌어올리세요.`
      );
    }
    if (rivalData.topicConsistency > myData.topicConsistency) {
      tips.push(
        `🎯 C-Rank 주제 집중도: 상대는 '${rivalData.category}' 집중도가 ${rivalData.topicConsistency}%입니다(나 ${myData.topicConsistency}%). 최근 10편을 주력 카테고리 중심으로 묶으면 출처 신뢰도가 빠르게 상승합니다.`
      );
    }
    if (rivalData.avgCharCount > myData.avgCharCount) {
      tips.push(
        `📝 본문 깊이 보강: 상대 평균 분량이 약 ${(rivalData.avgCharCount - myData.avgCharCount).toLocaleString()}자 더 깁니다. 비교표·실사용 장단점·FAQ 문단을 추가해 체류시간을 늘리세요.`
      );
    }
    if (rivalData.gifUsageRate > myData.gifUsageRate) {
      tips.push(
        `🎞️ Gifty 움짤 차별화: 상대 움짤 활용률은 ${rivalData.gifUsageRate}%로 내 블로그(${myData.gifUsageRate}%)보다 높습니다. 핵심 장면에 3~5초 고화질 움짤 2개를 배치해 체류시간 격차를 뒤집으세요.`
      );
    } else if (myData.gifUsageRate === 0 && rivalData.gifUsageRate === 0) {
      tips.push(
        `🎞️ Gifty 움짤 선점 기회: 두 블로그 모두 움짤(GIF) 활용률이 0%입니다. 먼저 핵심 장면에 3~5초 움짤 1~2개를 도입하면 동일 키워드에서 체류시간 우위를 선점할 수 있습니다.`
      );
    }
    if (tips.length === 0) {
      tips.push(
        `🏆 핵심 지표 전반에서 우세합니다! 이제 1:1 정밀 진단 탭에서 상대 블로그가 1위를 먹은 세부 키워드를 공략해 점유율을 확대하세요.`
      );
    }
    return tips.slice(0, 3);
  })();

  return (
    <div className="space-y-6">
      {/* VS 입력 헤더 */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-rose-950 rounded-3xl p-6 sm:p-7 text-white border border-slate-800 shadow-sm space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 text-xs font-black border border-rose-400/30 mb-2">
            <Swords size={13} />
            <span>100% 실시간 네이버 공개 데이터 기반 맞대결</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            경쟁 블로그 <span className="text-rose-400">1:1 정밀 맞대결 (VS 모드)</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            벤치마킹하고 싶은 상위 블로그 아이디를 넣으면, 실제 RSS·방문자·이웃·발행주기·주제집중도를 나란히 비교합니다.
          </p>
        </div>

        <form onSubmit={handleRunVs} className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-indigo-300">
              MY
            </span>
            <input
              type="text"
              value={myId}
              onChange={(e) => setMyId(e.target.value)}
              placeholder="내 블로그 ID (예: masining)"
              className="w-full pl-11 pr-3 py-3 bg-white/10 border border-indigo-400/40 rounded-2xl text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>

          <div className="md:col-span-1 flex justify-center">
            <span className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-rose-500 font-black text-xs flex items-center justify-center shadow-lg">
              VS
            </span>
          </div>

          <div className="md:col-span-4 relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[11px] font-black text-rose-300">
              상대
            </span>
            <input
              type="text"
              value={rivalId}
              onChange={(e) => setRivalId(e.target.value)}
              placeholder="벤치마킹/경쟁 블로그 ID 또는 주소"
              className="w-full pl-12 pr-3 py-3 bg-white/10 border border-rose-400/40 rounded-2xl text-sm font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400"
            />
          </div>

          <button
            type="submit"
            disabled={isComparing}
            className="md:col-span-2 py-3 px-4 bg-gradient-to-r from-indigo-500 to-rose-500 hover:from-indigo-600 hover:to-rose-600 text-white font-black text-sm rounded-2xl shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {isComparing ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>수집 중</span>
              </>
            ) : (
              <>
                <Swords size={15} />
                <span>대결 시작</span>
              </>
            )}
          </button>
        </form>

        {/* 빠른 테스트 안내 */}
        <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
          <span>빠른 비교 팁:</span>
          <span className="text-slate-300">
            네이버 검색 1위 블로그 주소(`https://blog.naver.com/상대아이디`)를 통째로 붙여넣어도 자동 인식됩니다.
          </span>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-500/20 border border-rose-400/40 rounded-xl text-xs text-rose-200 font-bold">
            ⚠️ {errorMsg}
          </div>
        )}
      </div>

      {/* 비교 결과 본문 */}
      {myData && rivalData ? (
        <div className="space-y-6">
          {/* 상단 카드: 이중 5각 레이더 + 핵심 승부 스코어 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 이중 겹침 레이더 차트 */}
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm flex flex-col items-center justify-between">
              <div className="w-full flex items-center justify-between mb-2">
                <h3 className="text-sm font-black text-slate-900">5대 역량 이중 레이더 비교</h3>
                <div className="flex items-center gap-3 text-[11px] font-black">
                  <span className="flex items-center gap-1 text-indigo-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                    {myData.nickname}
                  </span>
                  <span className="flex items-center gap-1 text-rose-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    {rivalData.nickname}
                  </span>
                </div>
              </div>

              <svg viewBox="0 0 200 200" className="w-60 h-auto my-2">
                {[0.33, 0.66, 1].map((scale, sIdx) => {
                  const r = 65 * scale;
                  const pts = [
                    [100, 100 - r],
                    [100 + r * 0.95, 100 - r * 0.31],
                    [100 + r * 0.59, 100 + r * 0.81],
                    [100 - r * 0.59, 100 + r * 0.81],
                    [100 - r * 0.95, 100 - r * 0.31],
                  ]
                    .map((p) => p.join(','))
                    .join(' ');
                  return <polygon key={sIdx} points={pts} fill="none" stroke="#e2e8f0" strokeWidth="1" />;
                })}

                {/* 상대 블로그 (로즈) */}
                <polygon
                  points={buildRadarPolygon(rivalData.radarScores)}
                  fill="#f43f5e"
                  fillOpacity="0.2"
                  stroke="#f43f5e"
                  strokeWidth="2.2"
                />
                {/* 내 블로그 (인디고) */}
                <polygon
                  points={buildRadarPolygon(myData.radarScores)}
                  fill="#4f46e5"
                  fillOpacity="0.25"
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                />

                <text x="100" y="24" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">품질</text>
                <text x="175" y="80" textAnchor="start" fontSize="10" fill="#475569" fontWeight="bold">노출</text>
                <text x="145" y="172" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">소통</text>
                <text x="55" y="172" textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">유입</text>
                <text x="25" y="80" textAnchor="end" fontSize="10" fill="#475569" fontWeight="bold">활동</text>
              </svg>

              <div className="w-full grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-center">
                <div className="bg-indigo-50 rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-indigo-600">{myData.nickname}</div>
                  <div className="text-2xl font-black text-indigo-900">
                    {myData.radarScores.totalBalance}점
                  </div>
                  <div className="text-[11px] font-extrabold text-indigo-700">{myData.legacyLevel}</div>
                </div>
                <div className="bg-rose-50 rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-rose-600">{rivalData.nickname}</div>
                  <div className="text-2xl font-black text-rose-900">
                    {rivalData.radarScores.totalBalance}점
                  </div>
                  <div className="text-[11px] font-extrabold text-rose-700">{rivalData.legacyLevel}</div>
                </div>
              </div>
            </div>

            {/* 7대 지표 정면 대결 테이블 */}
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900">핵심 7대 실측 지표 정면 비교</h3>
                <span className="text-xs font-bold text-slate-400">최근 30편 실수집 기준</span>
              </div>

              <div className="space-y-2.5">
                {comparisons.map((row) => {
                  const comparable = !(row.hideWinWhenZero && (row.myVal <= 0 || row.rivalVal <= 0));
                  const myWin = comparable && row.myVal > row.rivalVal;
                  const rivalWin = comparable && row.rivalVal > row.myVal;
                  return (
                    <div
                      key={row.label}
                      className="grid grid-cols-12 items-center gap-2 bg-slate-50 px-4 py-3 rounded-2xl border border-slate-100 text-xs"
                    >
                      <div className="col-span-4 text-right font-black">
                        <span className={myWin ? 'text-indigo-600' : 'text-slate-700'}>
                          {row.format(row.myVal)}
                        </span>
                        {myWin && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                            WIN
                          </span>
                        )}
                      </div>
                      <div className="col-span-4 text-center font-bold text-slate-500 text-[11px]">
                        {row.label}
                      </div>
                      <div className="col-span-4 text-left font-black">
                        {rivalWin && (
                          <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                            WIN
                          </span>
                        )}
                        <span className={rivalWin ? 'text-rose-600' : 'text-slate-700'}>
                          {row.format(row.rivalVal)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 이 블로그를 이기기 위한 핵심 3가지 액션 플랜 */}
          <div className="bg-gradient-to-br from-indigo-50 via-white to-rose-50 rounded-3xl p-6 border border-indigo-200/80 shadow-sm space-y-3">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Zap size={17} className="text-indigo-600" />
              <span>&lsquo;{rivalData.nickname}&rsquo; 블로그를 추월하기 위한 핵심 액션 플랜</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {winningActions.map((tip, i) => (
                <div
                  key={i}
                  className="bg-white p-4 rounded-2xl border border-slate-200/80 text-xs text-slate-700 leading-relaxed font-medium shadow-sm"
                >
                  {tip}
                </div>
              ))}
            </div>
          </div>

          {/* 상대방 최근 포스팅 벤치마킹 리스트 */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  상대 블로그({rivalData.nickname}) 최근 발행 포스팅 벤치마킹 TOP 10
                </h3>
                <p className="text-xs text-slate-500">
                  경쟁 블로그가 어떤 제목 패턴과 키워드로 글을 쓰고 있는지 바로 분석하세요.
                </p>
              </div>
              {onSelectBlogForAudit && (
                <button
                  type="button"
                  onClick={() => onSelectBlogForAudit(rivalData.blogId)}
                  className="px-4 py-2 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0"
                >
                  <span>상대 블로그 전체 딥-진단하기</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rivalData.posts.slice(0, 10).map((post, idx) => (
                <div
                  key={post.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 hover:border-indigo-300 transition-all flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[10px] font-black bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">
                        #{idx + 1}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">{post.publishedAt}</span>
                      {post.searchKeyword && (
                        <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200">
                          {post.searchKeyword}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 line-clamp-1">{post.title}</div>
                  </div>
                  {post.link && (
                    <a
                      href={post.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-white hover:bg-indigo-600 text-slate-500 hover:text-white rounded-xl border border-slate-200 shrink-0 transition-colors"
                      title="원문 보기"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-10 border border-dashed border-slate-300 text-center space-y-2">
          <Users size={34} className="mx-auto text-slate-300" />
          <div className="text-sm font-black text-slate-700">
            비교할 상대 네이버 블로그 아이디를 입력하고 [대결 시작]을 눌러주세요
          </div>
          <p className="text-xs text-slate-400">
            실제 RSS·프로필 데이터를 병렬로 수집해 이중 레이더 차트와 7대 지표 승패를 즉시 계산합니다.
          </p>
        </div>
      )}
    </div>
  );
}
