import type { ActiveTab, AppLanguage } from '../types';

export function sanitizeHttpUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export type AdminSection =
  | 'approvals'
  | 'office_staff'
  | 'workers'
  | 'jobs'
  | 'logs'
  | 'payments'
  | 'integration';

const VALID_TABS: ActiveTab[] = ['office', 'manager', 'finance', 'admin'];
const VALID_ADMIN_SECTIONS: AdminSection[] = [
  'approvals',
  'office_staff',
  'workers',
  'jobs',
  'logs',
  'payments',
  'integration',
];

export interface LaunchParams {
  tab: ActiveTab | null;
  section: AdminSection | null;
  lang: AppLanguage | null;
  embedded: boolean;
}

export function readLaunchParams(): LaunchParams {
  if (typeof window === 'undefined') {
    return { tab: null, section: null, lang: null, embedded: false };
  }
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab') as ActiveTab | null;
  const rawSection = params.get('section') as AdminSection | null;
  const rawLang = params.get('lang');
  const embedded = params.get('embedded') === '1';

  return {
    tab: rawTab && VALID_TABS.includes(rawTab) ? rawTab : null,
    section: rawSection && VALID_ADMIN_SECTIONS.includes(rawSection) ? rawSection : null,
    lang: rawLang === 'am' || rawLang === 'en' ? rawLang : null,
    embedded,
  };
}
