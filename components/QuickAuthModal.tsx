'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, Cloud, LogOut, ShieldCheck, Smartphone, Sparkles, X } from 'lucide-react';

export interface QuickAuthUser {
  uid: string;
  provider: 'kakao' | 'google';
  name: string;
  email?: string;
  avatar?: string;
}

export interface AuthProviderStatus {
  kakao: boolean;
  google: boolean;
}

interface QuickAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: QuickAuthUser | null;
  providers: AuthProviderStatus;
  localScheduleCount: number;
  onLogout: () => void;
  onOpenSyncCodeModal?: () => void;
}

export default function QuickAuthModal({
  isOpen,
  onClose,
  user,
  providers,
  localScheduleCount,
  onLogout,
  onOpenSyncCodeModal,
}: QuickAuthModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const returnPath = typeof window !== 'undefined' ? window.location.pathname : '/experience-diary';

  const handleStartOAuth = (provider: 'kakao' | 'google') => {
    if (!providers[provider]) {
      alert(
        provider === 'kakao'
          ? '카카오 1초 로그인 키가 아직 Cloudflare 환경변수(KAKAO_CLIENT_ID)에 등록되지 않았습니다.\n관리자 설정 후 바로 사용하실 수 있습니다!'
          : '구글 1초 로그인 키가 아직 Cloudflare 환경변수(GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)에 등록되지 않았습니다.\n관리자 설정 후 바로 사용하실 수 있습니다!'
      );
      return;
    }
    window.location.href = `/api/auth/${provider}?returnTo=${encodeURIComponent(returnPath)}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles size={17} />
            </span>
            <div>
              <h3 className="font-black text-slate-900 text-base">
                {user ? '내 계정 & 클라우드 동기화' : '1초 회원가입 · 로그인'}
              </h3>
              <p className="text-[11px] text-slate-500 font-semibold">
                {user
                  ? 'PC·모바일 어디서나 내 일정과 가계부가 자동 동기화됩니다'
                  : '복잡한 입력 없이 카카오·구글로 1초 만에 안전 보관하세요'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        {/* 본문 */}
        <div className="p-5 space-y-4">
          {user ? (
            /* 로그인 완료 상태 */
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-emerald-50/70 border border-indigo-100">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-12 h-12 rounded-2xl object-cover border-2 border-white shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-black text-lg flex items-center justify-center shrink-0">
                    {user.name.slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-slate-900 text-base truncate">{user.name}</span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        user.provider === 'kakao'
                          ? 'bg-[#FEE500] text-[#191919]'
                          : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      {user.provider === 'kakao' ? '카카오 연동' : '구글 연동'}
                    </span>
                  </div>
                  {user.email && (
                    <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
                  )}
                  <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 mt-1">
                    <Cloud size={12} /> 클라우드 자동 동기화 활성 ({localScheduleCount}건 보관 중)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-3 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs sm:text-sm font-extrabold transition"
              >
                <LogOut size={15} /> 로그아웃 (로컬 데이터는 유지됩니다)
              </button>
            </div>
          ) : (
            /* 비로그인(게스트) 상태 — 1초 로그인 버튼 */
            <div className="space-y-4">
              {/* 혜택 요약 */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-2 text-xs font-bold text-slate-700">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                  <span>
                    지금 적어둔{' '}
                    <strong className="text-indigo-600">
                      {localScheduleCount > 0 ? `일정·가계부 ${localScheduleCount}건` : '모든 일정·가계부'}
                    </strong>
                    이 100% 자동 이관돼요
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Smartphone size={15} className="text-indigo-600 shrink-0" />
                  <span>코드 입력 없이 PC·스마트폰 자동 실시간 동기화</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck size={15} className="text-violet-600 shrink-0" />
                  <span>폰을 바꾸거나 브라우저 캐시를 지워도 평생 안전 보관</span>
                </div>
              </div>

              {/* 소셜 1초 로그인 버튼 2종 */}
              <div className="space-y-2.5">
                {/* 카카오 1초 로그인 */}
                <button
                  type="button"
                  onClick={() => handleStartOAuth('kakao')}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-2xl bg-[#FEE500] hover:bg-[#F6DC00] active:scale-[0.99] text-[#191919] font-black text-sm shadow-sm transition relative"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.62 6.72l-1.18 4.35c-.1.36.31.65.62.44l5.12-3.42c.27.02.54.04.82.04 5.52 0 10-3.58 10-8.13C22 6.58 17.52 3 12 3z" />
                  </svg>
                  <span>카카오로 1초 시작하기</span>
                  {!providers.kakao && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/10 text-[#191919]">
                      키 설정 대기
                    </span>
                  )}
                </button>

                {/* 구글 1초 로그인 */}
                <button
                  type="button"
                  onClick={() => handleStartOAuth('google')}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 border border-slate-200 font-extrabold text-sm shadow-sm transition relative"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Google로 1초 시작하기</span>
                  {!providers.google && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                      키 설정 대기
                    </span>
                  )}
                </button>
              </div>

              {onOpenSyncCodeModal && (
                <div className="pt-2 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSyncCodeModal();
                    }}
                    className="text-xs font-bold text-slate-400 hover:text-indigo-600 underline transition"
                  >
                    가입 없이 기존 6자리 연동 코드로 계속 쓰기
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
