'use client';

/**
 * 100% 브라우저 로컬 인스타그램 팔로워/팔로잉 ZIP·JSON·HTML 분석 엔진
 * - 외부 서버 전송 ZERO
 * - JSON 및 HTML 내보내기 형식 모두 자동 지원
 * - 2024~2026 인스타그램 following.json 스키마 변경(title / _u/ href) 완벽 대응
 * - 전체 아카이브 ZIP을 올려도 미디어 파일은 건너뛰고 팔로워/팔로잉 파일만 0.5초 만에 추출
 */

export interface InstaAccount {
  username: string;
  href: string;
  timestamp?: number; // Unix seconds
  dateLabel?: string; // YYYY-MM-DD or HTML raw date
}

export interface InstaAnalysisResult {
  followers: InstaAccount[];
  following: InstaAccount[];
  notFollowingBack: InstaAccount[]; // 내가 팔로잉했지만 나를 팔로우 안 한 계정 (언팔 후보)
  fans: InstaAccount[];             // 나를 팔로우하지만 내가 팔로잉 안 한 계정
  mutuals: InstaAccount[];          // 서로 맞팔 계정
  pendingRequests: InstaAccount[];  // 내가 팔로우 요청 보냈으나 수락 대기 중
  recentlyUnfollowed: InstaAccount[]; // 내가 최근 언팔한 기록
  sourceFormat: 'json' | 'html' | 'mixed';
  matchedFiles: string[];
  analyzedAt: string;
}

export interface InstaSnapshot {
  savedAt: string;
  followerCount: number;
  followingCount: number;
  followers: string[]; // lowercase usernames
  following: string[]; // lowercase usernames
}

const SNAPSHOT_KEY = 'gifty_insta_snapshot_v1';
const WHITELIST_KEY = 'gifty_insta_whitelist_v1';
const DONE_KEY = 'gifty_insta_done_v1';
const HOURLY_LOG_KEY = 'gifty_insta_hourly_log_v1';

// ============================================================================
// 1. 제로-디펜던시 ZIP Central Directory 파서 (Store + Deflate 지원)
// ============================================================================

interface ZipEntryMeta {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function readZipCentralDirectory(buffer: ArrayBuffer): ZipEntryMeta[] {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const len = bytes.length;

  // End of Central Directory (EOCD) 시그니처 0x06054b50 역방향 탐색
  const maxCommentLen = Math.min(65535, len - 22);
  let eocdOffset = -1;
  for (let i = len - 22; i >= Math.max(0, len - 22 - maxCommentLen); i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error('올바른 ZIP 파일이 아닙니다. 인스타그램에서 다운로드한 원본 ZIP 파일을 올려주세요.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const decoder = new TextDecoder('utf-8');
  const entries: ZipEntryMeta[] = [];
  let offset = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (offset + 46 > len) break;
    const sig = view.getUint32(offset, true);
    if (sig !== 0x02014b50) break;

    const compressionMethod = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const fileNameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);

    const nameBytes = bytes.slice(offset + 46, offset + 46 + fileNameLen);
    const name = decoder.decode(nameBytes);

    entries.push({
      name,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    offset += 46 + fileNameLen + extraLen + commentLen;
  }

  return entries;
}

async function extractZipEntryText(buffer: ArrayBuffer, entry: ZipEntryMeta): Promise<string> {
  const view = new DataView(buffer);
  const localOffset = entry.localHeaderOffset;
  const sig = view.getUint32(localOffset, true);
  if (sig !== 0x04034b50) {
    throw new Error(`ZIP 내부 파일 헤더 오류: ${entry.name}`);
  }

  const fileNameLen = view.getUint16(localOffset + 26, true);
  const extraLen = view.getUint16(localOffset + 28, true);
  const dataStart = localOffset + 30 + fileNameLen + extraLen;
  const compressedSlice = new Uint8Array(buffer, dataStart, entry.compressedSize);

  const decoder = new TextDecoder('utf-8');

  if (entry.compressionMethod === 0) {
    return decoder.decode(compressedSlice);
  }

  if (entry.compressionMethod === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error(
        '현재 브라우저가 ZIP 자동 해제를 지원하지 않습니다. ZIP 압축을 푼 뒤 내부의 followers/following 파일을 직접 선택해 주세요.'
      );
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedSlice);
    writer.close();

    const decompressedBuffer = await new Response(ds.readable).arrayBuffer();
    return decoder.decode(decompressedBuffer);
  }

  throw new Error(`지원하지 않는 ZIP 압축 방식(${entry.compressionMethod})입니다.`);
}

// ============================================================================
// 2. 파일 종류 판별 & 계정 파싱 (JSON + HTML 자동 대응)
// ============================================================================

type TargetFileKind = 'followers' | 'following' | 'pending' | 'unfollowed' | null;

function classifyFileName(path: string): TargetFileKind {
  const normalized = path.replace(/\\/g, '/').toLowerCase();
  const base = normalized.split('/').pop() || '';
  if (!base.endsWith('.json') && !base.endsWith('.html') && !base.endsWith('.htm')) {
    return null;
  }

  // followers_1.json, followers_2.json, followers.json, followers_1.html ...
  if (/^followers(_\d+)?\.(json|html?)$/.test(base)) {
    return 'followers';
  }
  // following.json, following_1.json, following.html ...
  if (/^following(_\d+)?\.(json|html?)$/.test(base)) {
    return 'following';
  }
  // pending_follow_requests.json / html
  if (/^pending_follow_requests(_\d+)?\.(json|html?)$/.test(base)) {
    return 'pending';
  }
  // recently_unfollowed_profiles.json / html (또는 recently_unfollowed_accounts)
  if (/^recently_unfollowed_(profiles|accounts)(_\d+)?\.(json|html?)$/.test(base)) {
    return 'unfollowed';
  }
  return null;
}

function extractUsernameFromHref(href?: string): string {
  if (!href) return '';
  try {
    const url = new URL(href);
    const segments = url.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return '';
    // https://www.instagram.com/_u/username 대응
    if (segments[0] === '_u' && segments[1]) {
      return segments[1].replace(/^@/, '');
    }
    return segments[0].replace(/^@/, '');
  } catch {
    const m = href.match(/instagram\.com\/(?:_u\/)?([a-zA-Z0-9._]+)/i);
    return m ? m[1] : '';
  }
}

function formatUnixTimestamp(ts?: number): string | undefined {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return undefined;
  const d = new Date(ts * 1000);
  if (isNaN(d.getTime())) return undefined;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface RawInstaJsonNode {
  title?: string;
  string_list_data?: Array<{
    href?: string;
    value?: string;
    timestamp?: number;
  }>;
}

function parseJsonAccounts(text: string): InstaAccount[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }

  let list: RawInstaJsonNode[] = [];
  if (Array.isArray(parsed)) {
    list = parsed as RawInstaJsonNode[];
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) {
        list = list.concat(val as RawInstaJsonNode[]);
      }
    }
  }

  const results: InstaAccount[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const firstData = Array.isArray(item.string_list_data) ? item.string_list_data[0] : undefined;
    const rawValue = firstData?.value?.trim() || '';
    const rawTitle = typeof item.title === 'string' ? item.title.trim() : '';
    const rawHref = firstData?.href?.trim() || '';

    const username = (rawValue || rawTitle || extractUsernameFromHref(rawHref)).replace(/^@/, '').trim();
    if (!username) continue;

    const cleanHref = `https://www.instagram.com/${username}/`;
    const timestamp = typeof firstData?.timestamp === 'number' ? firstData.timestamp : undefined;

    results.push({
      username,
      href: cleanHref,
      timestamp,
      dateLabel: formatUnixTimestamp(timestamp),
    });
  }

  return results;
}

function parseHtmlAccounts(text: string): InstaAccount[] {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const anchors = Array.from(doc.querySelectorAll('a[href*="instagram.com"]'));
  const results: InstaAccount[] = [];

  for (const a of anchors) {
    const href = a.getAttribute('href') || '';
    const fromHref = extractUsernameFromHref(href);
    const fromText = (a.textContent || '').trim().replace(/^@/, '');
    const username = (fromHref || fromText).trim();
    if (!username || ['instagram', 'www.instagram.com'].includes(username.toLowerCase())) continue;

    // HTML 내보내기에서 날짜 텍스트 추출 시도 (a 태그 부모 다음 형제 요소에 주로 위치)
    let dateLabel: string | undefined;
    const parent = a.parentElement;
    if (parent && parent.nextElementSibling) {
      const siblingText = (parent.nextElementSibling.textContent || '').trim();
      if (siblingText && siblingText.length <= 40) {
        dateLabel = siblingText;
      }
    }

    results.push({
      username,
      href: `https://www.instagram.com/${username}/`,
      dateLabel,
    });
  }

  return results;
}

function deduplicateAccounts(list: InstaAccount[]): InstaAccount[] {
  const map = new Map<string, InstaAccount>();
  for (const acc of list) {
    const key = acc.username.toLowerCase();
    if (!map.has(key)) {
      map.set(key, acc);
    }
  }
  return Array.from(map.values());
}

// ============================================================================
// 3. 메인 분석 진입점 (ZIP 1개 또는 JSON/HTML 다중 파일 모두 지원)
// ============================================================================

export async function analyzeInstagramFiles(files: File[]): Promise<InstaAnalysisResult> {
  let followersRaw: InstaAccount[] = [];
  let followingRaw: InstaAccount[] = [];
  let pendingRaw: InstaAccount[] = [];
  let unfollowedRaw: InstaAccount[] = [];

  const matchedFiles: string[] = [];
  let usedJson = false;
  let usedHtml = false;

  const processTextFile = (name: string, content: string) => {
    const kind = classifyFileName(name);
    if (!kind) return;

    const isJson = name.toLowerCase().endsWith('.json');
    const accounts = isJson ? parseJsonAccounts(content) : parseHtmlAccounts(content);

    if (isJson) usedJson = true;
    else usedHtml = true;

    matchedFiles.push(name.split('/').pop() || name);

    if (kind === 'followers') followersRaw = followersRaw.concat(accounts);
    else if (kind === 'following') followingRaw = followingRaw.concat(accounts);
    else if (kind === 'pending') pendingRaw = pendingRaw.concat(accounts);
    else if (kind === 'unfollowed') unfollowedRaw = unfollowedRaw.concat(accounts);
  };

  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.zip')) {
      const buffer = await file.arrayBuffer();
      const entries = readZipCentralDirectory(buffer);
      const targetEntries = entries.filter((e) => classifyFileName(e.name) !== null);

      for (const entry of targetEntries) {
        const text = await extractZipEntryText(buffer, entry);
        processTextFile(entry.name, text);
      }
    } else if (lowerName.endsWith('.json') || lowerName.endsWith('.html') || lowerName.endsWith('.htm')) {
      const text = await file.text();
      processTextFile(file.name, text);
    }
  }

  const followers = deduplicateAccounts(followersRaw);
  const following = deduplicateAccounts(followingRaw);
  const pendingRequests = deduplicateAccounts(pendingRaw);
  const recentlyUnfollowed = deduplicateAccounts(unfollowedRaw);

  if (followers.length === 0 && following.length === 0) {
    throw new Error(
      '팔로워/팔로잉 데이터를 찾지 못했습니다. 인스타그램 [내 정보 다운로드]에서 "팔로워 및 팔로잉"을 체크해 받은 ZIP 파일(또는 followers/following 파일)인지 확인해 주세요!'
    );
  }

  const followerSet = new Set(followers.map((a) => a.username.toLowerCase()));
  const followingSet = new Set(following.map((a) => a.username.toLowerCase()));

  const notFollowingBack = following
    .filter((a) => !followerSet.has(a.username.toLowerCase()))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const mutuals = following
    .filter((a) => followerSet.has(a.username.toLowerCase()))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const fans = followers
    .filter((a) => !followingSet.has(a.username.toLowerCase()))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const sourceFormat: 'json' | 'html' | 'mixed' =
    usedJson && usedHtml ? 'mixed' : usedHtml ? 'html' : 'json';

  return {
    followers,
    following,
    notFollowingBack,
    fans,
    mutuals,
    pendingRequests,
    recentlyUnfollowed,
    sourceFormat,
    matchedFiles,
    analyzedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 4. 체험용 샘플 데이터 생성 (파일 받기 전 1초 미리보기용)
// ============================================================================

export function getSampleInstaResult(): InstaAnalysisResult {
  const nowSec = Math.floor(Date.now() / 1000);
  const day = 86400;

  const notFollowingBack: InstaAccount[] = [
    { username: 'seoul_cafe_official', href: 'https://www.instagram.com/seoul_cafe_official/', timestamp: nowSec - day * 3, dateLabel: formatUnixTimestamp(nowSec - day * 3) },
    { username: 'daily_ootd_shop', href: 'https://www.instagram.com/daily_ootd_shop/', timestamp: nowSec - day * 11, dateLabel: formatUnixTimestamp(nowSec - day * 11) },
    { username: 'foodie_magazine_kr', href: 'https://www.instagram.com/foodie_magazine_kr/', timestamp: nowSec - day * 24, dateLabel: formatUnixTimestamp(nowSec - day * 24) },
    { username: 'event_promo_account', href: 'https://www.instagram.com/event_promo_account/', timestamp: nowSec - day * 45, dateLabel: formatUnixTimestamp(nowSec - day * 45) },
    { username: 'ghost_user_2025', href: 'https://www.instagram.com/ghost_user_2025/', timestamp: nowSec - day * 92, dateLabel: formatUnixTimestamp(nowSec - day * 92) },
    { username: 'brand_collab_store', href: 'https://www.instagram.com/brand_collab_store/', timestamp: nowSec - day * 130, dateLabel: formatUnixTimestamp(nowSec - day * 130) },
  ];

  const mutuals: InstaAccount[] = [
    { username: 'minji_blog_diary', href: 'https://www.instagram.com/minji_blog_diary/', timestamp: nowSec - day * 5, dateLabel: formatUnixTimestamp(nowSec - day * 5) },
    { username: 'matzip_hunter_j', href: 'https://www.instagram.com/matzip_hunter_j/', timestamp: nowSec - day * 18, dateLabel: formatUnixTimestamp(nowSec - day * 18) },
    { username: 'camping_lover_k', href: 'https://www.instagram.com/camping_lover_k/', timestamp: nowSec - day * 40, dateLabel: formatUnixTimestamp(nowSec - day * 40) },
    { username: 'review_creator_s', href: 'https://www.instagram.com/review_creator_s/', timestamp: nowSec - day * 60, dateLabel: formatUnixTimestamp(nowSec - day * 60) },
  ];

  const fans: InstaAccount[] = [
    { username: 'new_neighbor_hana', href: 'https://www.instagram.com/new_neighbor_hana/', timestamp: nowSec - day * 2, dateLabel: formatUnixTimestamp(nowSec - day * 2) },
    { username: 'cafe_tour_lover', href: 'https://www.instagram.com/cafe_tour_lover/', timestamp: nowSec - day * 9, dateLabel: formatUnixTimestamp(nowSec - day * 9) },
    { username: 'weekend_brunch_log', href: 'https://www.instagram.com/weekend_brunch_log/', timestamp: nowSec - day * 21, dateLabel: formatUnixTimestamp(nowSec - day * 21) },
  ];

  const pendingRequests: InstaAccount[] = [
    { username: 'private_secret_cafe', href: 'https://www.instagram.com/private_secret_cafe/', timestamp: nowSec - day * 19, dateLabel: formatUnixTimestamp(nowSec - day * 19) },
    { username: 'hidden_bakery_seongsu', href: 'https://www.instagram.com/hidden_bakery_seongsu/', timestamp: nowSec - day * 52, dateLabel: formatUnixTimestamp(nowSec - day * 52) },
  ];

  return {
    followers: [...mutuals, ...fans],
    following: [...notFollowingBack, ...mutuals],
    notFollowingBack,
    fans,
    mutuals,
    pendingRequests,
    recentlyUnfollowed: [],
    sourceFormat: 'json',
    matchedFiles: ['followers_1.json (샘플)', 'following.json (샘플)'],
    analyzedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 5. 로컬 스토리지 헬퍼 (스냅샷 비교 · 화이트리스트 · 정리완료 · 1시간 안전 카운터)
// ============================================================================

export function loadInstaSnapshot(): InstaSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as InstaSnapshot;
  } catch {
    return null;
  }
}

export function saveInstaSnapshot(result: InstaAnalysisResult): InstaSnapshot {
  const snap: InstaSnapshot = {
    savedAt: result.analyzedAt,
    followerCount: result.followers.length,
    followingCount: result.following.length,
    followers: result.followers.map((a) => a.username.toLowerCase()),
    following: result.following.map((a) => a.username.toLowerCase()),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
    } catch {
      // ignore storage quota errors
    }
  }
  return snap;
}

export function loadStringSet(key: 'whitelist' | 'done'): string[] {
  if (typeof window === 'undefined') return [];
  const storageKey = key === 'whitelist' ? WHITELIST_KEY : DONE_KEY;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStringSet(key: 'whitelist' | 'done', values: string[]): void {
  if (typeof window === 'undefined') return;
  const storageKey = key === 'whitelist' ? WHITELIST_KEY : DONE_KEY;
  try {
    localStorage.setItem(storageKey, JSON.stringify(values));
  } catch {
    // ignore
  }
}

/** 최근 1시간 동안 정리 완료 체크한 타임스탬프 목록(ms) */
export function loadRecentHourlyCount(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HOURLY_LOG_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as number[];
    const oneHourAgo = Date.now() - 3600_000;
    return Array.isArray(list) ? list.filter((ts) => typeof ts === 'number' && ts > oneHourAgo) : [];
  } catch {
    return [];
  }
}

export function recordHourlyUnfollowAction(): number[] {
  const valid = loadRecentHourlyCount();
  const next = [...valid, Date.now()];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HOURLY_LOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
