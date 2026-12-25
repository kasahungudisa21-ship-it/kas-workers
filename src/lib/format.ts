import type { Timestamp } from 'firebase/firestore';
import { DATE_PATTERN, FIELD_LIMITS, type AppLanguage } from '../types';

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ensureIsoDate(value: string): string {
  const trimmed = value.trim();
  return DATE_PATTERN.test(trimmed) ? trimmed : todayIsoDate();
}

export function formatEtb(amount: number, lang: AppLanguage): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return lang === 'am' ? `${formatted} ብር` : `ETB ${formatted}`;
}

export function formatTimestamp(ts: Timestamp | null | undefined, lang: AppLanguage): string {
  if (!ts) return '—';
  const date = typeof ts.toDate === 'function' ? ts.toDate() : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'am' ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(isoDate: string): string {
  if (!isoDate || !DATE_PATTERN.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatRelativeTime(ts: Timestamp | null | undefined, lang: AppLanguage): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return lang === 'am' ? 'አሁን' : 'Just now';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - ts.toDate().getTime()) / 1000));
  if (diffSec < 60) {
    return lang === 'am' ? 'አሁን' : 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === 'am' ? `ከ${diffMin} ደቂቃ በፊት` : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === 'am' ? `ከ${diffHr} ሰዓት በፊት` : `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return lang === 'am' ? `ከ${diffDay} ቀን በፊት` : `${diffDay}d ago`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function sanitizeWorkerName(raw: string, fallback: string): string {
  const cleaned = clampText(raw, FIELD_LIMITS.displayName);
  return cleaned.length > 0 ? cleaned : clampText(fallback, FIELD_LIMITS.displayName) || 'Worker';
}
