'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  DEFAULT_OG_BANNER_PRESETS,
  OgBannerPreset,
  SITE_ORIGIN,
  loadOgBannerPresets,
  renderOgBannerToCanvas,
  resetOgBannerPresets,
  saveOgBannerPreset,
} from '@/lib/ogBannerPresets';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Megaphone,
  Package,
  RefreshCw,
  Save,
  Share2,
  Sliders,
} from 'lucide-react';

type PromoChannel = 'kakao' | 'blog' | 'sns';

export default function AdminOgBannerStudio() {
  const [presets, setPresets] = useState<OgBannerPreset[]>(DEFAULT_OG_BANNER_PRESETS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_OG_BANNER_PRESETS[0].id);
  const [draft, setDraft] = useState<OgBannerPreset>(DEFAULT_OG_BANNER_PRESETS[0]);
  const [showEditor, setShowEditor] = useState(false);
  const [promoChannel, setPromoChannel] = useState<PromoChannel>('kakao');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const loaded = loadOgBannerPresets();
    setPresets(loaded);
    setDraft(loaded[0]);
    setSelectedId(loaded[0].id);
  }, []);

  const handleSelectCategory = (preset: OgBannerPreset) => {
    setSelectedId(preset.id);
    setDraft(preset);
  };

  // 선택된 배너(draft)가 바뀔 때마다 1200x630 Canvas 실시간 렌더링
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    renderOgBannerToCanvas(canvas, draft);
    try {
      setPreviewDataUrl(canvas.toDataURL('image/png'));
    } catch {
      // ignore
    }
  }, [draft]);

  const markCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      markCopied(key);
    }
  };

  const downloadPresetPng = useCallback((preset: OgBannerPreset) => {
    const offscreen = document.createElement('canvas');
    renderOgBannerToCanvas(offscreen, preset);
    const link = document.createElement('a');
    link.download = `gifty-og-${preset.id}-1200x630.png`;
    link.href = offscreen.toDataURL('image/png');
    link.click();
  }, []);

  const handleDownloadAll = async () => {
    if (isDownloadingAll) return;
    setIsDownloadingAll(true);
    try {
      for (const preset of presets) {
        downloadPresetPng(preset);
        await new Promise((resolve) => setTimeout(resolve, 260));
      }
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleSaveCustom = () => {
    const next = saveOgBannerPreset(draft);
    setPresets(next);
    markCopied('saved');
  };

  const handleResetSelected = () => {
    if (!confirm(`'${draft.categoryName}' OG 배너를 기본 디자인 문구로 복원하시겠습니까?`)) return;
    const next = resetOgBannerPresets(draft.id);
    setPresets(next);
    const restored = next.find((p) => p.id === draft.id);
    if (restored) setDraft(restored);
  };

  const fullUrl = `${SITE_ORIGIN}${draft.path === '/' ? '' : draft.path}`;
  const ogShareUrl = `${SITE_ORIGIN}/og/${draft.ogImageFile}`;

  return (
    <section
      id="og-banners-section"
      className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6 scroll-mt-20"
    >
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Megaphone className="text-indigo-600" size={22} />
            <h3 className="text-lg font-black text-slate-900">
              📣 카테고리별 홍보용 OG 배너 스튜디오 (9종)
            </h3>
            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              1200×630 표준 OG · 3×3 전체 보기
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            카톡·네이버 블로그·카페·SNS에 카테고리별로 바로 홍보할 수 있는 고화질 OG 배너와 맞춤 홍보 문구를 원클릭으로 생성·복사합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={isDownloadingAll}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 shrink-0 transition-all disabled:opacity-60 self-start sm:self-auto"
        >
          <Package size={15} />
          <span>{isDownloadingAll ? '9종 다운로드 중...' : '전체 9종 일괄 PNG 저장'}</span>
        </button>
      </div>

      {/* 1. 전체 9종 카테고리 3열 그리드 (3×3 전체 한눈에 보기) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {presets.map((preset) => {
          const isSelected = preset.id === selectedId;
          return (
            <div
              key={preset.id}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectCategory(preset)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectCategory(preset);
                }
              }}
              className={`group relative rounded-2xl p-3 border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/50 shadow-md ring-2 ring-indigo-200'
                  : 'border-slate-200/80 bg-slate-50/70 hover:border-indigo-300 hover:bg-white'
              }`}
            >
              {/* 미니 배너 컬러 프리뷰 (3열 기준 시원한 가독성) */}
              <div
                className="w-full aspect-[1200/630] rounded-xl p-3 flex flex-col justify-between text-white relative overflow-hidden shadow-inner"
                style={{
                  background: `linear-gradient(135deg, ${preset.bgFrom}, ${preset.bgVia}, ${preset.bgTo})`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black bg-white/15 px-2 py-0.5 rounded-md backdrop-blur-sm">
                    ✨ Gifty.
                  </span>
                  <span className="text-xl leading-none drop-shadow">{preset.emoji}</span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-black leading-tight line-clamp-1">
                    {preset.headlineLine1}
                  </div>
                  <div
                    className="text-xs font-black leading-tight line-clamp-1"
                    style={{ color: preset.accentColor }}
                  >
                    {preset.headlineLine2}
                  </div>
                </div>
              </div>

              {/* 카테고리 정보 + 미니 액션 */}
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-slate-800 truncate">
                    {preset.emoji} {preset.categoryName.split(' (')[0]}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    {preset.path}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadPresetPng(preset);
                  }}
                  title={`${preset.categoryName} PNG 다운로드`}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-300 transition-colors shrink-0"
                >
                  <Download size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. 선택된 카테고리 고화질 1200x630 프리뷰 & 액션 바 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 좌측: 1200x630 실시간 캔버스 프리뷰 */}
        <div className="lg:col-span-7 space-y-3">
          <div className="bg-slate-900 rounded-2xl p-3 border border-slate-800 shadow-lg">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                실시간 1200×630 고화질 OG 프리뷰 ({draft.categoryName})
              </span>
              <a
                href={draft.path}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-mono text-indigo-300 hover:text-white inline-flex items-center gap-1"
              >
                {fullUrl} <ExternalLink size={11} />
              </a>
            </div>
            <div className="w-full overflow-hidden rounded-xl border border-white/10 bg-slate-950">
              <canvas
                ref={mainCanvasRef}
                className="w-full h-auto block"
                style={{ aspectRatio: '1200 / 630' }}
              />
            </div>
          </div>

          {/* 핵심 액션 버튼 바 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadPresetPng(draft)}
              className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download size={15} />
              <span>PNG 다운로드 (1200×630)</span>
            </button>

            <button
              type="button"
              onClick={() => copyText(fullUrl, 'url')}
              className="py-2.5 px-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              {copiedKey === 'url' ? (
                <>
                  <Check size={14} className="text-emerald-600" />
                  <span className="text-emerald-600">링크 복사됨</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>홍보 URL 복사</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowEditor(!showEditor)}
              className={`py-2.5 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${
                showEditor
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Sliders size={14} />
              <span>{showEditor ? '문구 편집 닫기' : '배너 문구 수정'}</span>
            </button>
          </div>
        </div>

        {/* 우측: 카톡/블로그 링크 공유 시뮬레이터 + 채널별 홍보 문구 복사 */}
        <div className="lg:col-span-5 space-y-4">
          {/* 실제 링크 공유 시 카톡/SNS 미리보기 */}
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-amber-900 flex items-center gap-1">
                <Share2 size={13} className="text-amber-600" />
                카톡 · 네이버 링크 공유 시 OG 카드 미리보기
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                실제 메타태그 연동됨
              </span>
            </div>

            <div className="bg-white rounded-xl overflow-hidden border border-slate-200 shadow-sm">
              {previewDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewDataUrl}
                  alt={draft.categoryName}
                  className="w-full aspect-[1200/630] object-cover block"
                />
              ) : (
                <div className="w-full aspect-[1200/630] bg-slate-200 animate-pulse" />
              )}
              <div className="p-3 space-y-0.5">
                <div className="text-xs font-black text-slate-900 truncate">
                  {draft.headlineLine1} {draft.headlineLine2} | Gifty
                </div>
                <div className="text-[11px] text-slate-500 line-clamp-1">{draft.subtitle}</div>
                <div className="text-[10px] font-mono text-slate-400 pt-0.5">
                  {fullUrl.replace(/^https?:\/\//, '')}
                </div>
              </div>
            </div>
            <p className="text-[10px] text-amber-800/90 leading-relaxed">
              💡 각 카테고리 URL을 카톡/블로그에 붙여넣으면 전용 <code className="font-mono bg-amber-100 px-1 rounded">{ogShareUrl.replace(SITE_ORIGIN, '')}</code> 배너가 자동 노출됩니다.
            </p>
          </div>

          {/* 채널별 원클릭 홍보 문구 복사 */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-800">
                ✍️ 채널별 맞춤 홍보 문구 (UTM 포함)
              </span>
              <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200">
                {(
                  [
                    { id: 'kakao', label: '카톡' },
                    { id: 'blog', label: '블로그' },
                    { id: 'sns', label: 'SNS' },
                  ] as const
                ).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setPromoChannel(ch.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors ${
                      promoChannel === ch.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={draft.promoCopies[promoChannel]}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  promoCopies: {
                    ...draft.promoCopies,
                    [promoChannel]: e.target.value,
                  },
                })
              }
              rows={4}
              className="w-full p-3 text-xs leading-relaxed rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <button
              type="button"
              onClick={() => copyText(draft.promoCopies[promoChannel], 'promo')}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              {copiedKey === 'promo' ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-300">홍보 문구 + UTM 링크 복사 완료!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>홍보 문구 + 링크 통째로 복사하기</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. 실시간 배너 문구 커스터마이징 패널 (토글) */}
      {showEditor && (
        <div className="bg-slate-50 border-2 border-indigo-100 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
              <Sliders size={15} className="text-indigo-600" />
              <span>&apos;{draft.categoryName}&apos; OG 배너 문구 실시간 편집</span>
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetSelected}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 font-bold text-xs flex items-center gap-1"
              >
                <RefreshCw size={12} />
                기본값 복원
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-1 shadow-sm"
              >
                {copiedKey === 'saved' ? (
                  <>
                    <Check size={13} />
                    저장 완료!
                  </>
                ) : (
                  <>
                    <Save size={13} />
                    편집 내용 저장
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">상단 강조 배지</label>
              <input
                type="text"
                value={draft.badge}
                onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">우측 카드 강조 수치</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.highlightLabel}
                  onChange={(e) => setDraft({ ...draft, highlightLabel: e.target.value })}
                  placeholder="라벨"
                  className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={draft.highlightValue}
                  onChange={(e) => setDraft({ ...draft, highlightValue: e.target.value })}
                  placeholder="수치"
                  className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">메인 헤드라인 1줄</label>
              <input
                type="text"
                value={draft.headlineLine1}
                onChange={(e) => setDraft({ ...draft, headlineLine1: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">메인 헤드라인 2줄 (강조색)</label>
              <input
                type="text"
                value={draft.headlineLine2}
                onChange={(e) => setDraft({ ...draft, headlineLine2: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">서브 설명 문구</label>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">핵심 특징 키워드 3개</label>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={draft.chips[idx]}
                    onChange={(e) => {
                      const nextChips = [...draft.chips] as [string, string, string];
                      nextChips[idx] = e.target.value;
                      setDraft({ ...draft, chips: nextChips });
                    }}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">하단 CTA 버튼 문구</label>
              <input
                type="text"
                value={draft.ctaText}
                onChange={(e) => setDraft({ ...draft, ctaText: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
