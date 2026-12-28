'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageSquareText, Sparkles, User, X } from 'lucide-react';
import { CampaignStatus, CampaignType } from '@/lib/campaignParser';

export interface ReservationTargetItem {
  id: string;
  title: string;
  platform?: string;
  visitDate: string;
  visitTime?: string;
  deadlineDate: string;
  campaignType?: CampaignType;
  status?: CampaignStatus;
}

interface ReservationMessageModalProps {
  schedule: ReservationTargetItem | null;
  onClose: () => void;
  onMarkScheduled?: (id: string) => void;
}

const PROFILE_STORAGE_KEY = 'gifty_blogger_contact_profile_v1';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type TemplateMode = 'new' | 'reschedule' | 'inquiry';

function formatKoreanDate(dateStr?: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (isNaN(dt.getTime())) return dateStr;
  const [, mm, dd] = dateStr.split('-');
  return `${Number(mm)}월 ${Number(dd)}일(${WEEKDAYS[dt.getDay()]})`;
}

function cleanCampaignTitle(title: string): string {
  return title.replace(/^\[[^\]]+\]\s*/, '').trim() || title.trim();
}

export default function ReservationMessageModal({
  schedule,
  onClose,
  onMarkScheduled,
}: ReservationMessageModalProps) {
  const isDeliveryOrPress =
    schedule?.campaignType === 'delivery' || schedule?.campaignType === 'press';

  const [mode, setMode] = useState<TemplateMode>('new');
  const [partySize, setPartySize] = useState<string>('2인');
  const [preferredSlot, setPreferredSlot] = useState<string>('');
  const [nickname, setNickname] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [customText, setCustomText] = useState<string>('');
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);
  const [copied, setCopied] = useState(false);

  // 저장된 블로거 닉네임·연락처 로드
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.nickname) setNickname(parsed.nickname);
        if (parsed.phone) setPhone(parsed.phone);
      }
    } catch {
      // ignore
    }
  }, []);

  // 모달 열릴 때마다 캠페인 유형에 맞게 초기 모드/시간 세팅
  useEffect(() => {
    if (!schedule) return;
    setIsManuallyEdited(false);
    setCopied(false);
    if (schedule.campaignType === 'delivery' || schedule.campaignType === 'press') {
      setMode('inquiry');
    } else {
      setMode('new');
    }
    const formattedDate = formatKoreanDate(schedule.visitDate);
    if (formattedDate) {
      setPreferredSlot(schedule.visitTime ? `${formattedDate} ${schedule.visitTime}` : formattedDate);
    } else {
      setPreferredSlot('이번 주 평일 저녁');
    }
  }, [schedule]);

  // ESC 키로 닫기
  useEffect(() => {
    if (!schedule) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [schedule, onClose]);

  const saveProfile = (nextNick: string, nextPhone: string) => {
    try {
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({ nickname: nextNick.trim(), phone: nextPhone.trim() })
      );
    } catch {
      // ignore
    }
  };

  const generatedMessage = useMemo(() => {
    if (!schedule) return '';
    const plat = schedule.platform?.trim() ? `[${schedule.platform.trim()}] ` : '';
    const channelLabel = schedule.campaignType === 'sns' ? '인스타그램' : '블로그';
    const placeName = cleanCampaignTitle(schedule.title);
    const senderLine = nickname.trim() ? ` ${nickname.trim()}` : '';
    const contactFooter =
      nickname.trim() || phone.trim()
        ? `\n\n- 성함/닉네임: ${nickname.trim() || '-'}${phone.trim() ? `\n- 연락처: ${phone.trim()}` : ''}`
        : '';

    if (mode === 'inquiry') {
      if (schedule.campaignType === 'delivery') {
        return `안녕하세요! ${plat}${channelLabel} 체험단에 선정된${senderLine}입니다 😊\n'${placeName}' 배송형 체험단 관련하여 예상 발송 일정 및 안내 사항이 있을지 여쭤봅니다.\n수령 후 정성껏 꼼꼼히 리뷰 작성하겠습니다. 감사합니다! 🙏${contactFooter}`;
      }
      return `안녕하세요! ${plat}${channelLabel} 체험단에 선정된${senderLine}입니다 😊\n'${placeName}' 진행 관련하여 가이드라인이나 추가 확인 사항이 있을지 문의드립니다.\n확인 부탁드립니다. 감사합니다! 🙏${contactFooter}`;
    }

    if (mode === 'reschedule') {
      return `안녕하세요! ${plat}${channelLabel} 체험단 예약 건으로 연락드리는${senderLine}입니다 😊\n'${placeName}' 방문 예약을 잡았으나 부득이한 사정으로 일정 조율이 가능할지 여쭤봅니다.\n혹시 ${preferredSlot || '다른 편하신 날짜'} / ${partySize} 방문으로 변경 가능할까요?\n번거롭게 해드려 죄송합니다. 확인 부탁드립니다! 🙏${contactFooter}`;
    }

    // 기본: 신규 방문 예약 문의
    return `안녕하세요! ${plat}${channelLabel} 체험단에 선정된${senderLine}입니다 😊\n'${placeName}' 체험 방문 예약 문의드립니다.\n\n혹시 ${preferredSlot || '편하신 날짜/시간'} / ${partySize} 방문 가능할까요?\n확인 부탁드립니다. 감사합니다! 🙏${contactFooter}`;
  }, [schedule, mode, partySize, preferredSlot, nickname, phone]);

  const finalText = isManuallyEdited ? customText : generatedMessage;

  const handleCopy = async () => {
    saveProfile(nickname, phone);
    try {
      await navigator.clipboard.writeText(finalText);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = finalText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  if (!schedule) return null;

  const slotPresets = [
    ...(formatKoreanDate(schedule.visitDate)
      ? [
          schedule.visitTime
            ? `${formatKoreanDate(schedule.visitDate)} ${schedule.visitTime}`
            : formatKoreanDate(schedule.visitDate),
        ]
      : []),
    '이번 주 평일 점심',
    '이번 주 평일 저녁',
    '이번 주 주말 점심',
    '이번 주 주말 저녁',
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <MessageSquareText size={17} className="text-indigo-600 shrink-0" />
              <h3 className="font-black text-slate-900 text-base">예약 문의 멘트 1초 생성</h3>
            </div>
            <p className="text-[11px] text-slate-500 font-semibold truncate mt-0.5">
              {schedule.platform ? `[${schedule.platform}] ` : ''}
              {schedule.title}
            </p>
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

        {/* 스크롤 본문 */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* 1. 상황별 템플릿 탭 */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-extrabold">
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setIsManuallyEdited(false);
              }}
              className={`py-2 rounded-lg transition ${
                mode === 'new' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              📞 신규 예약
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reschedule');
                setIsManuallyEdited(false);
              }}
              className={`py-2 rounded-lg transition ${
                mode === 'reschedule' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              🔄 일정 변경
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('inquiry');
                setIsManuallyEdited(false);
              }}
              className={`py-2 rounded-lg transition ${
                mode === 'inquiry' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isDeliveryOrPress ? '📦 배송·가이드' : '💬 일반 문의'}
            </button>
          </div>

          {/* 2. 방문 인원 & 희망 시간 퀵 칩 (신규/일정변경 모드일 때) */}
          {mode !== 'inquiry' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-500 shrink-0">방문 인원</span>
                <div className="flex items-center gap-1.5">
                  {['1인', '2인', '3인', '4인'].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setPartySize(cnt);
                        setIsManuallyEdited(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                        partySize === cnt
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-extrabold text-slate-500 mb-1.5">희망 방문 날짜·시간</span>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {slotPresets.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setPreferredSlot(slot);
                        setIsManuallyEdited(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        preferredSlot === slot
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-200'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={preferredSlot}
                  onChange={(e) => {
                    setPreferredSlot(e.target.value);
                    setIsManuallyEdited(false);
                  }}
                  placeholder="예: 12월 18일(금) 오후 6시 30분"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>
          )}

          {/* 3. 내 닉네임·연락처 (1회 저장 → 다음부터 자동 입력) */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
                <User size={12} className="text-indigo-500" /> 내 정보 자동 삽입 (1회 저장)
              </span>
              <span className="text-[10px] text-slate-400 font-semibold">선택 입력</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  saveProfile(e.target.value, phone);
                  setIsManuallyEdited(false);
                }}
                placeholder="성함 또는 블로그 닉네임"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  saveProfile(nickname, e.target.value);
                  setIsManuallyEdited(false);
                }}
                placeholder="연락처 (예: 010-1234-5678)"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {/* 4. 실시간 멘트 미리보기 (직접 수정 가능) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1">
                <Sparkles size={12} className="text-amber-500" /> 완성된 멘트 (직접 수정 가능)
              </span>
              {isManuallyEdited && (
                <button
                  type="button"
                  onClick={() => setIsManuallyEdited(false)}
                  className="text-[10px] font-bold text-indigo-600 hover:underline"
                >
                  자동 문구로 초기화
                </button>
              )}
            </div>
            <textarea
              rows={6}
              value={finalText}
              onChange={(e) => {
                setCustomText(e.target.value);
                setIsManuallyEdited(true);
              }}
              className="w-full p-3 rounded-2xl border border-indigo-200 bg-indigo-50/30 text-xs sm:text-sm font-medium text-slate-800 leading-relaxed focus:outline-none focus:border-indigo-500 focus:bg-white transition"
            />
          </div>

          {/* 복사 완료 후 자연스러운 상태 이동 제안 */}
          {copied && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in duration-200">
              <span className="text-xs font-extrabold text-emerald-800">
                ✅ 복사 완료! 업체 카톡·문자·네이버 톡톡에 바로 붙여넣으세요.
              </span>
              {onMarkScheduled && schedule.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => {
                    onMarkScheduled(schedule.id);
                    onClose();
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold transition active:scale-95"
                >
                  방문 예정으로 이동 →
                </button>
              )}
            </div>
          )}
        </div>

        {/* 하단 고정 액션 버튼 */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs sm:text-sm font-bold transition"
          >
            닫기
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className={`flex-1 flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs sm:text-sm font-black shadow-sm transition active:scale-95 ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white'
            }`}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? '복사 완료! 바로 붙여넣기 하세요' : '예약 문의 멘트 복사하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
