export type WorkspaceToolType = 'gif' | 'remove-bg' | 'sticker' | 'blog-lab' | 'neighbor' | 'diary';

export interface WorkspaceHistoryItem {
  id: string;
  tool: WorkspaceToolType;
  label: string;
  detail: string;
  href: string;
  createdAt: string; // ISO string
}

const HISTORY_STORAGE_KEY = 'gifty_workspace_history_v1';
const MAX_HISTORY_ITEMS = 15;

export function recordWorkspaceActivity(item: Omit<WorkspaceHistoryItem, 'id' | 'createdAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const list: WorkspaceHistoryItem[] = raw ? JSON.parse(raw) : [];
    const next: WorkspaceHistoryItem[] = [
      {
        ...item,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      },
      ...list,
    ].slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getWorkspaceHistory(): WorkspaceHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearWorkspaceHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
}
