/* eslint-disable */
'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  FileEdit,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Clock,
  Smartphone,
  Video,
  Layers,
  Tag,
  Link2,
  RotateCcw,
  Wand2
} from 'lucide-react';
import { analyzePrePublishDraft } from '@/lib/prePublishAnalyzer';

const SAMPLE_DRAFT = {
  keyword: '강릉 초당순두부 카페',
  title: '강릉 초당순두부 카페 쵸딩 솔직 후기, 옥수수푸딩 웨이팅과 주차 꿀팁 총정리',
  body: `주말을 맞아 강릉 여행을 다녀오면서 요즘 가장 핫하다는 강릉 초당순두부 카페 쵸딩에 방문했습니다.

주차장이 협소하다는 이야기가 많아 오픈 시간에 맞춰 도착했는데, 초당동 공영주차장을 이용하면 도보 3분 거리라 훨씬 편했습니다.

시그니처 메뉴인 초당옥수수 푸딩은 입에 넣자마자 부드럽게 녹아내리는 식감이 일품이었습니다.
강릉 초당순두부 카페 중에서도 디저트 퀄리티가 확실히 돋보였고, 옥수프레소 라떼와의 궁합도 훌륭했습니다.

매장 내부는 한옥 감성을 현대적으로 재해석한 인테리어라 어느 자리에서 찍어도 사진이 잘 나왔습니다.
주말 오후 1시 이후에는 웨이팅이 30분 이상 길어지니 가급적 오전 11시 이전에 방문하는 것을 추천합니다.
강릉 초당순두부 카페를 찾는 커플이나 가족 단위 여행객에게 모두 만족스러운 코스였습니다.

직접 결제하고 작성한 내돈내산 솔직 리뷰입니다.

#강릉초당순두부카페 #강릉카페추천 #초당동카페 #강릉여행코스 #강릉디저트맛집 #초당옥수수푸딩`,
  plannedImages: 8,
  plannedGifs: 0,
  plannedVideos: 0,
};

export default function NaverPrePublishStudio() {
  const [keyword, setKeyword] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [plannedImages, setPlannedImages] = useState<number>(6);
  const [plannedGifs, setPlannedGifs] = useState<number>(0);
  const [plannedVideos, setPlannedVideos] = useState<number>(0);

  // 체험단 매니저에서 넘어온 필수 키워드(?keyword=...) 자동 입력
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const kw = new URLSearchParams(window.location.search).get('keyword');
    if (kw && kw.trim()) setKeyword(kw.trim().slice(0, 60));
  }, []);

  const analysis = useMemo(
    () =>
      analyzePrePublishDraft({
        keyword,
        title,
        body,
        plannedImages,
        plannedGifs,
        plannedVideos,
      }),
    [keyword, title, body, plannedImages, plannedGifs, plannedVideos]
  );

  const handleLoadSample = () => {
    setKeyword(SAMPLE_DRAFT.keyword);
    setTitle(SAMPLE_DRAFT.title);
    setBody(SAMPLE_DRAFT.body);
    setPlannedImages(SAMPLE_DRAFT.plannedImages);
    setPlannedGifs(SAMPLE_DRAFT.plannedGifs);
    setPlannedVideos(SAMPLE_DRAFT.plannedVideos);
  };

  const handleReset = () => {
    setKeyword('');
    setTitle('');
    setBody('');
    setPlannedImages(6);
    setPlannedGifs(0);
    setPlannedVideos(0);
  };

  const isEmpty = !title.trim() && !body.trim();

  const gradeColor =
    analysis.grade === 'S'
      ? 'from-emerald-500 to-teal-500'
      : analysis.grade === 'A'
      ? 'from-indigo-500 to-purple-500'
      : analysis.grade === 'B'
      ? 'from-blue-500 to-cyan-500'
      : analysis.grade === 'C'
      ? 'from-amber-500 to-orange-500'
      : 'from-rose-500 to-red-600';

  return (
    <div className="space-y-6">
      {/* 상단 헤더 */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-7 text-white border border-indigo-900/60 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black border border-emerald-400/30 mb-2">
              <FileEdit size={13} />
              <span>Pre-Publish Studio v2.0 ｜ 발행 직전 0ms 실시간 원고 검수</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              네이버 블로그 <span className="text-emerald-400">발행 전 원고 정밀 검수기</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
              발행 버튼을 누르기 전, <strong>제목 SEO · 형태소 과반복 · 금칙어/스팸 위험어 · 홈피드 가독성 · 예상 체류시간</strong>을 즉시 점검하세요.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-black border border-white/20 transition-all flex items-center gap-1.5"
            >
              <Wand2 size={14} />
              <span>샘플 원고 불러오기</span>
            </button>
            {!isEmpty && (
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold border border-slate-700 transition-all flex items-center gap-1"
              >
                <RotateCcw size={13} />
                <span>초기화</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2컬럼 메인 레이아웃: 좌측 에디터 | 우측 실시간 정밀 리포트 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 좌측: 원고 입력 패널 (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-extrabold text-slate-600 mb-1.5">
                  🎯 타겟 메인 키워드
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="예: 강릉 초당순두부 카페"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-extrabold text-slate-600">
                    📝 포스팅 제목 (권장 20~40자)
                  </label>
                  <span
                    className={`text-[11px] font-black ${
                      analysis.titleLength >= 20 && analysis.titleLength <= 40
                        ? 'text-emerald-600'
                        : analysis.titleLength > 40
                        ? 'text-rose-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {analysis.titleLength}자 / 40자
                  </span>
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="블로그 제목을 입력하세요 (타겟 키워드를 앞 14자 안에 넣는 것이 유리합니다)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            {/* 본문 입력 영역 */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-slate-600">
                  📄 본문 원고 (초안 붙여넣기 — 자동 실시간 검수)
                </label>
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                  <span>공백 포함 {analysis.charWithSpaces.toLocaleString()}자</span>
                  <span>·</span>
                  <span className="text-indigo-600 font-black">
                    공백 제외 {analysis.charWithoutSpaces.toLocaleString()}자
                  </span>
                </div>
              </div>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={13}
                placeholder="네이버 스마트에디터에서 작성 중인 본문과 해시태그(#)를 붙여넣으세요.&#10;금칙어, 형태소 과반복, 모바일 가독성(텍스트 벽), 예상 체류시간을 0.1초 만에 분석합니다."
                className="w-full p-4 bg-slate-50 border border-slate-300 rounded-2xl text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white resize-y"
              />
            </div>

            {/* 첨부 예정 미디어 슬라이더 (체류시간 시뮬레이터) */}
            <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                  <Clock size={14} className="text-indigo-600" />
                  <span>체류시간 시뮬레이터 (첨부 예정 미디어 수 조절)</span>
                </span>
                <span className="text-xs font-black text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                  예상 체류 {analysis.baseDwellSeconds}초
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-white p-3 rounded-xl border border-indigo-100">
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>📷 사진 수</span>
                    <span className="text-indigo-600 font-black">{plannedImages}장</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={plannedImages}
                    onChange={(e) => setPlannedImages(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
                <div className="bg-white p-3 rounded-xl border border-purple-100">
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>🎞️ 움짤(GIF)</span>
                    <span className="text-purple-600 font-black">{plannedGifs}개</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    value={plannedGifs}
                    onChange={(e) => setPlannedGifs(Number(e.target.value))}
                    className="w-full accent-purple-600"
                  />
                </div>
                <div className="bg-white p-3 rounded-xl border border-emerald-100">
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>🎬 클립/동영상</span>
                    <span className="text-emerald-600 font-black">{plannedVideos}개</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    value={plannedVideos}
                    onChange={(e) => setPlannedVideos(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>

              {plannedGifs === 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-purple-50 border border-purple-200 rounded-xl p-3 text-xs">
                  <span className="text-purple-900 font-bold">
                    💡 움짤 2개만 추가해도 예상 체류시간이{' '}
                    <strong className="text-purple-700">
                      {analysis.baseDwellSeconds}초 → {analysis.boostedDwellSeconds}초 (+
                      {analysis.boostedDwellSeconds - analysis.baseDwellSeconds}초)
                    </strong>
                    로 급증합니다!
                  </span>
                  <Link
                    href="/"
                    className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-black text-[11px] shrink-0 text-center"
                  >
                    무료 움짤 만들기 &rarr;
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* 네이버 모바일 검색 SERP 미리보기 */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <Smartphone size={15} className="text-emerald-600" />
                <span>네이버 모바일 스마트블록 노출 미리보기</span>
              </h3>
              <span className="text-[11px] font-bold text-slate-400">모바일 360px 기준</span>
            </div>
            <div className="max-w-sm mx-auto bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white font-black flex items-center justify-center text-[10px]">
                  N
                </span>
                <span className="font-bold text-slate-700">내 네이버 블로그</span>
                <span>· 방금 전</span>
              </div>
              <div className="text-sm font-extrabold text-blue-700 leading-snug line-clamp-2">
                {title || '포스팅 제목을 입력하면 모바일 스마트블록 노출 형태가 여기에 표시됩니다'}
              </div>
              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                {body || '본문 첫 2줄이 검색 결과 스니펫으로 노출됩니다. 핵심 결론과 키워드를 도입부에 배치하세요.'}
              </p>
              {analysis.titleLength > 38 && (
                <div className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-md border border-rose-200">
                  ⚠️ 제목이 38자를 초과해 모바일에서 말줄임(...) 처리될 가능성이 높습니다.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 우측: 실시간 정밀 진단 리포트 (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* 종합 점수 카드 */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-400">발행 준비도 종합 등급</div>
                <div className="text-3xl font-black text-slate-900 mt-0.5">
                  {isEmpty ? '-' : `${analysis.totalScore}점`}
                </div>
              </div>
              <div
                className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${gradeColor} text-white font-black text-2xl flex items-center justify-center shadow-md`}
              >
                {isEmpty ? '?' : analysis.grade}
              </div>
            </div>

            {/* 4대 세부 점수 바 */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: '제목 SEO', score: analysis.titleScore, color: 'bg-indigo-600' },
                { label: '가독성·체류', score: analysis.readabilityScore, color: 'bg-purple-600' },
                { label: '저품질 안전도', score: analysis.safetyScore, color: 'bg-emerald-600' },
                { label: '홈피드 적합도', score: analysis.homefeedScore, color: 'bg-amber-500' },
              ].map((m) => (
                <div key={m.label} className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>{m.label}</span>
                    <span className="font-black">{isEmpty ? '-' : `${m.score}점`}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${m.color} transition-all duration-300`}
                      style={{ width: `${isEmpty ? 0 : m.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* 발행 전 6대 체크리스트 */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="text-xs font-black text-slate-700 mb-2">발행 전 필수 6대 체크리스트</div>
              {analysis.checklist.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs border ${
                    item.passed
                      ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900'
                      : 'bg-slate-50 border-slate-200/80 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold min-w-0">
                    {item.passed ? (
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className="text-[11px] font-extrabold shrink-0">{item.detail}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 금칙어 & 링크 안전도 실물 검출 */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                {analysis.detectedRisks.length > 0 || analysis.riskyLinks.length > 0 ? (
                  <ShieldAlert size={16} className="text-rose-600" />
                ) : (
                  <ShieldCheck size={16} className="text-emerald-600" />
                )}
                <span>금칙어 · 제휴링크 · 공정위 검수</span>
              </h3>
              <span
                className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                  analysis.detectedRisks.length > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {analysis.detectedRisks.length > 0
                  ? `위험어 ${analysis.detectedRisks.length}종 검출`
                  : '클린 안전'}
              </span>
            </div>

            {analysis.detectedRisks.length > 0 ? (
              <div className="space-y-1.5">
                {analysis.detectedRisks.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl text-xs"
                  >
                    <span className="font-black text-rose-700">🚨 {r.word}</span>
                    <span className="text-[11px] font-bold text-rose-600">
                      {r.category} ({r.count}회)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
                ✅ 비속어, 의료법 과장광고, 금융·스팸 금칙어가 발견되지 않았습니다.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between">
                <span className="text-slate-500 font-bold flex items-center gap-1">
                  <Link2 size={12} /> 주의 링크
                </span>
                <span
                  className={`font-black ${
                    analysis.riskyLinks.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {analysis.riskyLinks.length}건
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between">
                <span className="text-slate-500 font-bold flex items-center gap-1">
                  <Tag size={12} /> 공정위/내돈내산
                </span>
                <span
                  className={`font-black ${
                    analysis.hasDisclosure ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {analysis.hasDisclosure ? '표기됨' : '미감지'}
                </span>
              </div>
            </div>
          </div>

          {/* 형태소 빈도 & 텍스트 벽(Visual Desert) 경고 */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Layers size={15} className="text-indigo-600" />
              <span>본문 형태소 빈도 &amp; 시각 공백(이탈 구간)</span>
            </h3>

            {analysis.topKeywords.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {analysis.topKeywords.slice(0, 10).map((k) => (
                  <span
                    key={k.word}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      k.isOverused
                        ? 'bg-rose-50 text-rose-700 border-rose-300'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {k.word} <strong className="ml-0.5">{k.count}회</strong>
                    {k.isOverused && ' ⚠️'}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">본문을 입력하면 핵심 형태소 빈도가 자동 집계됩니다.</p>
            )}

            {analysis.visualDeserts.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                  <Video size={14} className="text-amber-600" />
                  <span>텍스트 뭉침 구간 {analysis.visualDeserts.length}곳 발견 (이탈 주의)</span>
                </div>
                {analysis.visualDeserts.slice(0, 2).map((d, idx) => (
                  <div key={idx} className="text-[11px] text-amber-800 bg-white/80 p-2 rounded-xl border border-amber-100">
                    <strong>{d.paragraphIndex}번째 문단 부근 ({d.charLength}자 연속):</strong> &ldquo;{d.preview}&rdquo;
                    <div className="text-indigo-700 font-bold mt-1">
                      👉 이 구간에 3초 움짤(GIF)이나 3줄 요약 스티커를 넣으면 스크롤 이탈을 막을 수 있습니다.
                    </div>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href="/"
                    className="flex-1 text-center py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-black"
                  >
                    움짤 만들기
                  </Link>
                  <Link
                    href="/sticker"
                    className="flex-1 text-center py-1.5 bg-pink-600 hover:bg-pink-700 text-white rounded-lg text-[11px] font-black"
                  >
                    요약 스티커 만들기
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
