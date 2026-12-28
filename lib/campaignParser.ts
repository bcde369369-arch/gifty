export type CampaignType = 'visit' | 'delivery' | 'press' | 'sns';
export type CampaignStatus = 'pending' | 'scheduled' | 'visited' | 'completed';

export interface ParsedCampaign {
  title: string;
  platform: string;
  visitDate: string;
  visitTime?: string;
  deadlineDate: string;
  benefitAmount: number;
  cashAmount: number;
  campaignType?: CampaignType;
  suggestedStatus?: CampaignStatus;
  location?: string;
  keywords?: string;
  guidelines?: string[];
  confidence: 'high' | 'medium';
}

export const CAMPAIGN_TYPE_OPTIONS: {
  id: CampaignType;
  label: string;
  shortLabel: string;
  icon: string;
  dateLabel: string;
  badgeStyle: string;
}[] = [
  {
    id: 'visit',
    label: '🍽️ 방문형',
    shortLabel: '방문형',
    icon: '🍽️',
    dateLabel: '방문일',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'delivery',
    label: '📦 배송형',
    shortLabel: '배송형',
    icon: '📦',
    dateLabel: '수령일',
    badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'press',
    label: '✍️ 기자단',
    shortLabel: '기자단',
    icon: '✍️',
    dateLabel: '시작일',
    badgeStyle: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'sns',
    label: '📸 인스타·클립',
    shortLabel: 'SNS',
    icon: '📸',
    dateLabel: '촬영/시작일',
    badgeStyle: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  },
];

export const CAMPAIGN_STATUS_OPTIONS: {
  id: CampaignStatus;
  label: string;
  shortLabel: string;
  icon: string;
  nextLabel?: string;
  nextStatus?: CampaignStatus;
  badgeStyle: string;
  columnStyle: string;
}[] = [
  {
    id: 'pending',
    label: '📞 예약/수령 전',
    shortLabel: '예약 전',
    icon: '📞',
    nextLabel: '일정 확정 →',
    nextStatus: 'scheduled',
    badgeStyle: 'bg-violet-50 text-violet-700 border-violet-200',
    columnStyle: 'border-violet-200 bg-violet-50/40',
  },
  {
    id: 'scheduled',
    label: '📍 방문/수령 예정',
    shortLabel: '방문 예정',
    icon: '📍',
    nextLabel: '방문·수령 완료 →',
    nextStatus: 'visited',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    columnStyle: 'border-indigo-200 bg-indigo-50/40',
  },
  {
    id: 'visited',
    label: '✍️ 리뷰 작성 대기',
    shortLabel: '리뷰 대기',
    icon: '✍️',
    nextLabel: '리뷰 완료 ✔',
    nextStatus: 'completed',
    badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
    columnStyle: 'border-amber-200 bg-amber-50/40',
  },
  {
    id: 'completed',
    label: '✅ 리뷰 완료',
    shortLabel: '완료됨',
    icon: '✅',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    columnStyle: 'border-emerald-200 bg-emerald-50/40',
  },
];

export const GUIDELINE_PRESETS: { id: string; label: string; shortLabel: string }[] = [
  { id: 'photos', label: '📸 사진 15장+', shortLabel: '사진' },
  { id: 'gif', label: '🎬 움짤/동영상', shortLabel: '움짤/영상' },
  { id: 'map', label: '🗺️ 네이버 지도', shortLabel: '지도' },
  { id: 'keywords', label: '🏷️ 필수 키워드', shortLabel: '키워드' },
  { id: 'sponsor', label: '📌 스폰서 배너', shortLabel: '배너' },
  { id: 'receipt', label: '🧾 영수증/클립', shortLabel: '영수증/클립' },
];

const HEADER_TAG_REGEX = /^\[(리뷰노트|레뷰|REVU|강남맛집|디너의여왕|포포몬|POPOMON|미블|포블로그|서울오빠|슈퍼멤버스|오마이블로그|클립|링블|체리뷰|Web발신|알림톡|안내|당첨|선정)\]/i;

/** 날짜(Date) 객체를 YYYY-MM-DD 문자열로 변환 */
export function toDateInputString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 오늘 기준 N일 뒤 날짜(YYYY-MM-DD) 반환 */
export function getOffsetDateString(daysOffset: number, baseDateStr?: string): string {
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  const validBase = isNaN(base.getTime()) ? new Date() : base;
  const target = new Date(validBase.getTime() + daysOffset * 86400000);
  return toDateInputString(target);
}

/** 이번 주 토요일 날짜(YYYY-MM-DD) 반환 */
export function getThisSaturdayString(): string {
  const now = new Date();
  const day = now.getDay(); // 0(일) ~ 6(토)
  const diff = day === 6 ? 7 : 6 - day;
  const sat = new Date(now.getTime() + diff * 86400000);
  return toDateInputString(sat);
}

/** 한국어 금액 문자열(예: "50,000원", "5만원권", "3만 5천원", "15,000P")에서 숫자 추출 */
export function parseKoreanMoney(text: string): number {
  if (!text) return 0;

  // 1) "3만 5천", "5만", "10만원권" 패턴
  const manCheonMatch = text.match(/(\d+)\s*만\s*(?:(\d+)\s*천)?\s*(?:원|원권|포인트|P|p|상당)?/);
  if (manCheonMatch) {
    const man = parseInt(manCheonMatch[1], 10) * 10000;
    const cheon = manCheonMatch[2] ? parseInt(manCheonMatch[2], 10) * 1000 : 0;
    return man + cheon;
  }

  // 2) 일반 "50,000원", "10,000P", "30000원" 패턴
  const commaNumberMatch = text.match(/(\d{1,3}(?:,\d{3})+|\d{4,})\s*(?:원|원권|포인트|P|p|상당)/);
  if (commaNumberMatch) {
    const num = parseInt(commaNumberMatch[1].replace(/,/g, ''), 10);
    if (!isNaN(num) && num >= 1000 && num <= 10000000) {
      return num;
    }
  }

  // 3) "5천원" 패턴
  const cheonOnlyMatch = text.match(/(\d+)\s*천\s*(?:원|원권|포인트|P|p)/);
  if (cheonOnlyMatch) {
    return parseInt(cheonOnlyMatch[1], 10) * 1000;
  }

  return 0;
}

/** 텍스트에서 날짜(YYYY-MM-DD) 추출 */
function extractDatesFromLine(line: string): string[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const results: string[] = [];

  // 1. YYYY-MM-DD, YYYY.MM.DD, YYYY/MM/DD
  const fullDateRegex = /(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/g;
  let match: RegExpExecArray | null;
  while ((match = fullDateRegex.exec(line)) !== null) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const d = parseInt(match[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      results.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }
  if (results.length > 0) return results;

  // 2. MM월 DD일, MM.DD, MM/DD (연도 생략형)
  const shortDateRegex = /(?:^|[^\d])(\d{1,2})\s*(?:월|[./])\s*(\d{1,2})\s*일?(?=$|[^\d])/g;
  while ((match = shortDateRegex.exec(line)) !== null) {
    const m = parseInt(match[1], 10);
    const d = parseInt(match[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      let y = currentYear;
      if (m < now.getMonth() + 1 - 3) {
        y = currentYear + 1;
      }
      results.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }
  if (results.length > 0) return results;

  // 3. D-N (예: D-7, 마감 5일 전, 7일 남음)
  const dDayMatch = line.match(/(?:D\s*-\s*(\d{1,2})|(\d{1,2})\s*일\s*남음)/i);
  if (dDayMatch) {
    const daysLeft = parseInt(dDayMatch[1] || dDayMatch[2], 10);
    if (!isNaN(daysLeft) && daysLeft >= 0 && daysLeft <= 90) {
      const target = new Date(now.getTime() + daysLeft * 86400000);
      results.push(toDateInputString(target));
    }
  }

  return results;
}

/** 텍스트에서 플랫폼 자동 감지 (리뷰노트, 강남맛집, 디너의여왕, 레뷰, 포포몬 등) */
export function detectPlatform(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('리뷰노트') || lower.includes('reviewnote')) return '리뷰노트';
  if (lower.includes('강남맛집') || lower.includes('gnm') || lower.includes('xn--9d0b90c26k95c')) return '강남맛집';
  if (lower.includes('디너의여왕') || lower.includes('디너의 여왕') || lower.includes('여왕의 선택') || lower.includes('dinnerqueen')) return '디너의여왕';
  if (lower.includes('레뷰') || lower.includes('revu')) return '레뷰';
  if (lower.includes('포포몬') || lower.includes('popomon')) return '포포몬';
  if (lower.includes('미블') || lower.includes('미스터블로그') || lower.includes('mrblog')) return '미블';
  if (lower.includes('포블로그') || lower.includes('4blog')) return '포블로그';
  if (lower.includes('서울오빠') || lower.includes('seoulouba')) return '서울오빠';
  if (lower.includes('슈퍼멤버스') || lower.includes('supermembers')) return '슈퍼멤버스';
  if (lower.includes('오마이블로그')) return '오마이블로그';
  if (lower.includes('클립') || lower.includes('체리뷰') || lower.includes('링블')) return '기타';
  if (lower.includes('인스타') || lower.includes('협찬') || lower.includes('dm')) return '인스타협찬';
  return '리뷰노트';
}

/** 단일 캠페인 알림톡/문자/마이페이지 텍스트 블록 파싱 */
export function parseSingleCampaignBlock(rawBlock: string): ParsedCampaign | null {
  const cleaned = rawBlock.trim();
  if (!cleaned) return null;

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  const platform = detectPlatform(cleaned);

  // 1. 캠페인 제목(업체명) 추출
  let title = '';

  // (A) 명시적 라벨: "캠페인명 : ...", "매장명: ...", "체험단명 : ...", "상품명 : ..."
  for (const line of lines) {
    const labelMatch = line.match(
      /^(?:[■▶▷•*-]\s*)?(?:캠페인명|캠페인\s*제목|캠페인|체험단명|체험단|업체명|매장명|상호명|상품명|제품명)\s*[:：-]\s*(.+)$/i
    );
    if (labelMatch && labelMatch[1].trim().length >= 2) {
      title = labelMatch[1].trim();
      break;
    }
  }

  // (B) 따옴표/괄호 안 선정 문구: "'[강남] OO식당' 캠페인에 선정되셨습니다"
  if (!title) {
    const quoteMatch = cleaned.match(
      /['"「『]([^'"」』\n\r]{2,50})['"」』]\s*(?:캠페인|체험단|리뷰어)?(?:에|으로)?\s*(?:선정|당첨)/
    );
    if (quoteMatch) {
      title = quoteMatch[1].trim();
    }
  }

  // (C) 대괄호 지역/카테고리형 제목 줄: "[성수/맛집] OO식당"
  if (!title) {
    for (const line of lines) {
      const strippedBullet = line.replace(/^[■▶▷•*-]\s*/, '').trim();
      if (HEADER_TAG_REGEX.test(strippedBullet)) continue;
      const bracketTitle = strippedBullet.match(/^(\[[가-힣a-zA-Z0-9\s/·,-]{1,15}\]\s*[^\n\r]{2,45})$/);
      if (bracketTitle) {
        title = bracketTitle[1].trim();
        break;
      }
    }
  }

  // (D) 첫 번째 의미 있는 줄 fallback
  if (!title) {
    for (const line of lines) {
      const stripped = line.replace(HEADER_TAG_REGEX, '').replace(/^[■▶▷•*-]\s*/, '').trim();
      if (!stripped) continue;
      if (
        /^(축하합니다|안녕하세요|선정\s*안내|캠페인\s*선정|리뷰어\s*선정|인플루언서\s*선정|여왕의\s*선택|리뷰\s*마감|제공\s*내역|방문\s*기간|등록\s*기간|⚠️|※|http)/i.test(
          stripped
        )
      ) {
        continue;
      }
      if (stripped.length >= 2 && stripped.length <= 50) {
        title = stripped;
        break;
      }
    }
  }

  // 2. 확정 방문/예약일(visitDate) 및 마감일(deadlineDate) 스마트 추출
  let deadlineDate = '';
  let visitDate = '';
  let explicitVisitDate = '';

  for (const line of lines) {
    const isDeadlineLine = /(?:마감|등록\s*기간|작성\s*기간|제출\s*기한|리뷰\s*기간|콘텐츠\s*등록|기간|까지|D-\d)/i.test(line);
    const isVisitLine = /(?:방문\s*일|방문\s*예약\s*일|예약\s*일|방문\s*예정|체크인|체험\s*일|수령\s*일)/i.test(line);
    const isRangeLine = /[~～]/.test(line);

    const dates = extractDatesFromLine(line);
    if (dates.length > 0) {
      if (isVisitLine && !isRangeLine) {
        explicitVisitDate = dates[0];
        if (dates.length >= 2 && !deadlineDate) {
          deadlineDate = dates[dates.length - 1];
        }
      } else if (isDeadlineLine || isRangeLine) {
        // 기간(예: 10.25 ~ 11.08)은 체험 가능 구간이므로 마감일만 확정, 방문일은 미확정(예약 전)으로 유지
        deadlineDate = dates[dates.length - 1];
      } else {
        if (!deadlineDate) {
          deadlineDate = dates[dates.length - 1];
        }
      }
    }
  }

  if (explicitVisitDate) {
    visitDate = explicitVisitDate;
  }

  // 마감일이 없으면 방문일(또는 오늘) 기준 +10일로 자동 세팅
  if (!deadlineDate) {
    deadlineDate = getOffsetDateString(10, visitDate || undefined);
  }

  // 3. 제공 혜택(benefitAmount) 및 원고료/포인트(cashAmount) 추출
  let benefitAmount = 0;
  let cashAmount = 0;

  for (const line of lines) {
    const isCashLine = /(?:포인트|원고료|지원금|페이백|캐시|리워드|\d+\s*P\b)/i.test(line);
    const isBenefitLine = /(?:제공\s*내역|제공\s*혜택|제공\s*상품|혜택|식사권|이용권|상품권|상당|제공|지원\s*내역)/i.test(line);
    const isPenaltyLine = /(?:페널티|위약금|과태료|벌금)/i.test(line);
    if (isPenaltyLine) continue;

    if (isBenefitLine && isCashLine && line.includes('+')) {
      const parts = line.split('+');
      for (const part of parts) {
        const amt = parseKoreanMoney(part);
        if (amt > 0) {
          if (/(?:포인트|원고료|지원금|페이백|캐시|\d+\s*P\b)/i.test(part) && !cashAmount) {
            cashAmount = amt;
          } else if (!benefitAmount) {
            benefitAmount = amt;
          }
        }
      }
      continue;
    }

    const amount = parseKoreanMoney(line);
    if (amount > 0) {
      if (isCashLine && !cashAmount) {
        cashAmount = amount;
      } else if (isBenefitLine && !benefitAmount) {
        benefitAmount = amount;
      } else if (!benefitAmount) {
        benefitAmount = amount;
      }
    }
  }

  if (!title) {
    title = `${platform} 당첨 캠페인`;
  }

  // 4. 캠페인 유형 자동 감지 (방문형 / 배송형 / 기자단 / 인스타·클립)
  let campaignType: CampaignType = 'visit';
  if (/(?:배송|택배|제품\s*협찬|상품\s*발송|운송장|수령)/i.test(cleaned)) {
    campaignType = 'delivery';
  } else if (/(?:기자단|원고\s*작성|원고\s*제공|비방문)/i.test(cleaned)) {
    campaignType = 'press';
  } else if (/(?:인스타|릴스|클립|쇼츠|숏폼|틱톡|피드\s*업로드)/i.test(cleaned)) {
    campaignType = 'sns';
  }

  // 5. 방문 시간 자동 추출 (예: 18:30, 오후 6시 30분, 19시)
  let visitTime = '';
  for (const line of lines) {
    const colonTime = line.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (colonTime) {
      visitTime = `${String(parseInt(colonTime[1], 10)).padStart(2, '0')}:${colonTime[2]}`;
      break;
    }
    const korTime = line.match(/(오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
    if (korTime && /(?:방문|예약|시간|체크인|오전|오후)/i.test(line)) {
      let hh = parseInt(korTime[2], 10);
      const mm = korTime[3] ? parseInt(korTime[3], 10) : 0;
      if (korTime[1] === '오후' && hh < 12) hh += 12;
      if (korTime[1] === '오전' && hh === 12) hh = 0;
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        visitTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        break;
      }
    }
  }

  // 6. 주소/위치 & 필수 키워드 자동 추출
  let location = '';
  let keywords = '';
  for (const line of lines) {
    if (!location) {
      const locMatch = line.match(/^(?:[■▶▷•*-]\s*)?(?:주소|위치|매장\s*주소|방문\s*위치|오시는\s*길)\s*[:：-]\s*(.+)$/i);
      if (locMatch && locMatch[1].trim().length >= 2) {
        location = locMatch[1].trim();
      }
    }
    if (!keywords) {
      const kwMatch = line.match(/^(?:[■▶▷•*-]\s*)?(?:필수\s*키워드|키워드|메인\s*키워드|해시태그)\s*[:：-]\s*(.+)$/i);
      if (kwMatch && kwMatch[1].trim().length >= 2) {
        keywords = kwMatch[1].trim();
      }
    }
  }

  // 7. 가이드라인 체크항목 자동 감지
  const guidelines: string[] = [];
  if (/(?:사진\s*\d+장|이미지\s*\d+장|사진\s*필수)/i.test(cleaned)) guidelines.push('photos');
  if (/(?:움짤|gif|동영상|영상\s*\d+개|클립)/i.test(cleaned)) guidelines.push('gif');
  if (/(?:지도|플레이스|위치\s*첨부)/i.test(cleaned)) guidelines.push('map');
  if (keywords || /(?:키워드|태그\s*필수)/i.test(cleaned)) guidelines.push('keywords');
  if (/(?:배너|스폰서|공정위|협찬\s*표기|경제적\s*대가)/i.test(cleaned)) guidelines.push('sponsor');
  if (/(?:영수증|클립\s*리뷰)/i.test(cleaned)) guidelines.push('receipt');

  return {
    title,
    platform,
    visitDate,
    visitTime: visitTime || undefined,
    deadlineDate,
    benefitAmount,
    cashAmount,
    campaignType,
    suggestedStatus: explicitVisitDate ? 'scheduled' : 'pending',
    location: location || undefined,
    keywords: keywords || undefined,
    guidelines: guidelines.length > 0 ? guidelines : undefined,
    confidence: title !== `${platform} 당첨 캠페인` ? 'high' : 'medium',
  };
}

/**
 * 카톡 알림톡 1건 또는 여러 플랫폼(리뷰노트, 강남맛집, 디너의여왕, 레뷰, 포포몬 등)의
 * 당첨 내역 여러 건을 한꺼번에 복사한 텍스트를 분석하여 배열로 반환
 */
export function parseCampaignsFromText(rawText: string): ParsedCampaign[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const blocks = trimmed
    .split(/(?=\[(?:리뷰노트|레뷰|REVU|강남맛집|디너의여왕|포포몬|POPOMON|미블|포블로그|서울오빠)\])|\n\s*\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 6);

  if (blocks.length > 1) {
    const parsedList = blocks
      .map((b) => parseSingleCampaignBlock(b))
      .filter((item): item is ParsedCampaign => item !== null);
    if (parsedList.length > 0) return parsedList;
  }

  const single = parseSingleCampaignBlock(trimmed);
  return single ? [single] : [];
}

/** 플랫폼별 당첨 알림톡 예시 텍스트 반환 */
export function getSampleCampaignText(platform = 'all'): string {
  switch (platform) {
    case '리뷰노트':
      return `[리뷰노트] 캠페인 선정 안내
축하합니다! 신청하신 캠페인에 선정되셨습니다.
■ 캠페인명 : [성수/맛집] 성수동 화덕피자 & 파스타 2인 식사권
■ 제공내역 : 50,000원 자유 이용권 + 리뷰 포인트 10,000P
■ 방문예약일 : 2026.10.28 18:30
■ 주소 : 성수동 연무장길 12
■ 필수 키워드 : 성수동 맛집, 성수 화덕피자, 서울숲 데이트
■ 가이드 : 사진 15장 이상, 움짤/동영상 1개, 네이버 지도 첨부, 스폰서 배너
■ 리뷰 마감일 : 2026.11.05 까지`;
    case '강남맛집':
      return `[강남맛집] 리뷰어 선정 안내
안녕하세요! 신청하신 캠페인 리뷰어로 선정되셨습니다.
▶ 매장명 : [강남/역삼] 프리미엄 숙성 한우 오마카세
▶ 제공내역 : 80,000원 식사권 제공
▶ 방문 및 리뷰마감일 : 2026.10.25 ~ 2026.11.07`;
    case '디너의여왕':
      return `[디너의여왕] 여왕의 선택! 캠페인 선정 안내
축하합니다! '[잠실/송리단길] 수제 버거 & 감자튀김 2인 세트' 캠페인에 선정되셨습니다.
- 제공내역 : 35,000원 상당 식사권
- 콘텐츠 등록기간 : 10월 25일 ~ 11월 6일`;
    case '레뷰':
      return `[레뷰] 인플루언서 선정 안내
신청하신 캠페인의 인플루언서로 선정되었습니다.
• 캠페인 : [홍대/연남] 감성 브런치 카페 & 디저트
• 제공내역 : 4만원 이용권 + 5,000P
• 콘텐츠 등록기간 : 2026.10.26 ~ 2026.11.08`;
    case '포포몬':
      return `[포포몬] 체험단 선정 안내
축하합니다! 포포몬 캠페인에 당첨되셨습니다.
■ 캠페인명 : [종로/익선동] 전통 한옥 다이닝 2인 코스
■ 제공내역 : 60,000원 상당 식사권 + 포인트 15,000원
■ 리뷰 등록기간 : 2026-10-25 ~ 2026-11-09`;
    default:
      return `[리뷰노트] 캠페인 선정 안내
■ 캠페인명 : [성수/맛집] 성수동 화덕피자 2인 식사권
■ 제공내역 : 50,000원 이용권 + 10,000P
■ 리뷰 등록기간 : 2026.10.25 ~ 2026.11.05

[강남맛집] 리뷰어 선정 안내
▶ 매장명 : [강남] 숙성 삼겹살 스페셜 세트
▶ 제공내역 : 45,000원 식사권
▶ 방문 및 리뷰마감일 : 2026.10.26 ~ 2026.11.08

[포포몬] 체험단 선정 안내
■ 캠페인명 : [연남동] 수제 디저트 & 커피 2인 세트
■ 제공내역 : 30,000원 이용권 + 포인트 5,000P
■ 리뷰 등록기간 : 2026.10.25 ~ 2026.11.10`;
  }
}

/**
 * PC 브라우저 즐겨찾기 바에 등록해 리뷰노트·강남맛집·디너의여왕·레뷰·포포몬 등
 * 모든 체험단 사이트에서 1클릭으로 당첨 내역을 Gifty 체험단 매니저로 보내는 북마클릿 생성
 */
export function getQuickImportBookmarklet(siteOrigin = 'https://gifty.run'): string {
  const code = `(function(){var h=location.hostname.toLowerCase();var p='리뷰노트';if(h.indexOf('revu')>-1)p='레뷰';else if(h.indexOf('dinnerqueen')>-1)p='디너의여왕';else if(h.indexOf('popomon')>-1)p='포포몬';else if(h.indexOf('seoulouba')>-1)p='서울오빠';else if(h.indexOf('mrblog')>-1)p='미블';else if(h.indexOf('4blog')>-1)p='포블로그';else if(h.indexOf('gnm')>-1||h.indexOf('xn--9d0b90c26k95c')>-1||document.title.indexOf('강남맛집')>-1)p='강남맛집';var s=window.getSelection?window.getSelection().toString().trim():'';if(!s){var els=document.querySelectorAll('h1,h2,h3,h4,[class*="title"],[class*="campaign"],[class*="item"],[class*="subject"]');var arr=[];for(var i=0;i<Math.min(els.length,15);i++){var t=(els[i].innerText||'').trim();if(t.length>4&&t.length<120)arr.push(t);}s=arr.slice(0,5).join('\\n');}if(!s){s=document.title;}window.open('${siteOrigin}/experience-diary?autoImport='+encodeURIComponent('['+p+']\\n'+s),'_blank');})();`;
  return `javascript:${code}`;
}

/** 네이버 지도 검색 링크 생성 (주소 우선, 없으면 매장명에서 대괄호/불필요 단어 정리) */
export function buildNaverMapUrl(title: string, location?: string): string {
  const rawQuery = (location && location.trim()) || title.replace(/^\[[^\]]+\]\s*/, '').replace(/(?:2인|식사권|이용권|자유|세트|코스|체험단|제공).*/g, '').trim() || title;
  return `https://map.naver.com/p/search/${encodeURIComponent(rawQuery)}`;
}

/** 구글 캘린더 원클릭 추가 URL 생성 */
export function buildGoogleCalendarUrl(item: {
  title: string;
  platform?: string;
  visitDate?: string;
  visitTime?: string;
  deadlineDate: string;
  location?: string;
  keywords?: string;
  memo?: string;
  benefitAmount?: number;
  mode?: 'visit' | 'deadline';
}): string {
  const isVisit = item.mode === 'visit' && !!item.visitDate;
  const targetDate = (isVisit ? item.visitDate! : item.deadlineDate).replace(/-/g, '');
  let datesParam = '';

  if (isVisit && item.visitTime && /^\d{2}:\d{2}$/.test(item.visitTime)) {
    const [hh, mm] = item.visitTime.split(':').map(Number);
    const endH = Math.min(23, hh + 2);
    const startStr = `${targetDate}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const endStr = `${targetDate}T${String(endH).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    datesParam = `${startStr}/${endStr}`;
  } else {
    const base = new Date(`${isVisit ? item.visitDate : item.deadlineDate}T00:00:00`);
    const nextDay = isNaN(base.getTime()) ? targetDate : toDateInputString(new Date(base.getTime() + 86400000)).replace(/-/g, '');
    datesParam = `${targetDate}/${nextDay}`;
  }

  const prefix = isVisit ? '[체험단 방문]' : '[체험단 마감]';
  const summary = `${prefix} ${item.title}${item.platform ? ` (${item.platform})` : ''}`;
  const detailLines = [
    item.platform ? `플랫폼: ${item.platform}` : '',
    item.visitDate ? `방문/수령일: ${item.visitDate}${item.visitTime ? ` ${item.visitTime}` : ''}` : '',
    `리뷰 마감일: ${item.deadlineDate}`,
    item.benefitAmount ? `제공 혜택: ${item.benefitAmount.toLocaleString()}원` : '',
    item.keywords ? `필수 키워드: ${item.keywords}` : '',
    item.memo ? `메모: ${item.memo}` : '',
    'Gifty 체험단 매니저에서 등록됨 (https://gifty.run/experience-diary)',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: datesParam,
    details: detailLines.join('\n'),
    ...(item.location ? { location: item.location } : {}),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** 스마트폰/PC 기본 캘린더용 .ics 파일 생성 및 다운로드 (방문 알림 + 마감 알림 포함) */
export function downloadScheduleIcs(item: {
  id: string;
  title: string;
  platform?: string;
  visitDate?: string;
  visitTime?: string;
  deadlineDate: string;
  location?: string;
  keywords?: string;
  memo?: string;
}): void {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const desc = [
    item.platform ? `플랫폼: ${item.platform}` : '',
    item.keywords ? `필수 키워드: ${item.keywords}` : '',
    item.memo ? `메모: ${item.memo}` : '',
    'Gifty 체험단 매니저 (https://gifty.run/experience-diary)',
  ].filter(Boolean).join('\n');

  const events: string[] = [];

  if (item.visitDate) {
    const vDate = item.visitDate.replace(/-/g, '');
    let dtStart = `DTSTART;VALUE=DATE:${vDate}`;
    let dtEnd = `DTEND;VALUE=DATE:${toDateInputString(new Date(new Date(`${item.visitDate}T00:00:00`).getTime() + 86400000)).replace(/-/g, '')}`;
    if (item.visitTime && /^\d{2}:\d{2}$/.test(item.visitTime)) {
      const [hh, mm] = item.visitTime.split(':').map(Number);
      const endH = Math.min(23, hh + 2);
      dtStart = `DTSTART:${vDate}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
      dtEnd = `DTEND:${vDate}T${String(endH).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    }
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:gifty-visit-${item.id}@gifty.run`,
        `DTSTAMP:${nowStamp}`,
        dtStart,
        dtEnd,
        `SUMMARY:${esc(`[체험단 방문] ${item.title}`)}`,
        `DESCRIPTION:${esc(desc)}`,
        ...(item.location ? [`LOCATION:${esc(item.location)}`] : []),
        'BEGIN:VALARM',
        'TRIGGER:-PT2H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(`${item.title} 방문 2시간 전입니다!`)}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    );
  }

  if (item.deadlineDate) {
    const dDate = item.deadlineDate.replace(/-/g, '');
    const nextD = toDateInputString(new Date(new Date(`${item.deadlineDate}T00:00:00`).getTime() + 86400000)).replace(/-/g, '');
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:gifty-deadline-${item.id}@gifty.run`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${dDate}`,
        `DTEND;VALUE=DATE:${nextD}`,
        `SUMMARY:${esc(`[체험단 마감] ${item.title}`)}`,
        `DESCRIPTION:${esc(desc)}`,
        'BEGIN:VALARM',
        'TRIGGER:-P1D',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(`${item.title} 리뷰 마감 하루 전입니다!`)}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    );
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gifty//Experience Manager//KO',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gifty-schedule-${item.deadlineDate || 'event'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
