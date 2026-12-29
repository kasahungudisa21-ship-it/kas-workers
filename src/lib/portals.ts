import { Banknote, ClipboardList, Eye, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { AppLanguage } from '../types';

export type PortalRole = 'admin' | 'finance' | 'manager' | 'office';

export const PORTAL_ORDER: PortalRole[] = ['admin', 'finance', 'manager', 'office'];

export interface LocalizedText {
  am: string;
  en: string;
}

export interface PortalConfig {
  key: PortalRole;
  accentHex: string;
  hoverHex: string;
  bgClass: string;
  buttonClass: string;
  softBgClass: string;
  borderClass: string;
  textClass: string;
  ringClass: string;
  icon: LucideIcon;
  label: LocalizedText;
  shortLabel: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  cta: LocalizedText;
  signInHeading: LocalizedText;
  signInNote: LocalizedText;
  bullets: {
    am: string[];
    en: string[];
  };
  deniedHint: LocalizedText;
  mismatchNotice: LocalizedText;
}

export const PORTAL_CONFIGS: Record<PortalRole, PortalConfig> = {
  admin: {
    key: 'admin',
    accentHex: '#0F5132',
    hoverHex: '#0b3d26',
    bgClass: 'bg-[#0F5132]',
    buttonClass: 'bg-[#0F5132] hover:bg-[#0B3E26]',
    softBgClass: 'bg-[#E9F5EE]',
    borderClass: 'border-[#0F5132]/25',
    textClass: 'text-[#0F5132]',
    ringClass: 'focus:ring-[#0F5132]',
    icon: ShieldCheck,
    label: {
      am: 'አስተዳዳሪ (Admin)',
      en: 'Admin',
    },
    shortLabel: {
      am: 'አስተዳዳሪ',
      en: 'Admin',
    },
    title: {
      am: 'የአስተዳዳሪ መግቢያ ዳሽቦርድ',
      en: 'Admin Control Sign In',
    },
    subtitle: {
      am: 'የKas Workers ዋና አስተዳደር፣ የፈቃድ ቁጥጥር፣ ክፍያ ማረጋገጫ እና የሁሉም ዳሽቦርዶች ሙሉ መዳረሻ።',
      en: 'Executive control over Kas Workers permissions, final payment approvals, and all office workspaces.',
    },
    cta: {
      am: 'እንደ አስተዳዳሪ በGoogle ግባ',
      en: 'Sign in as Admin with Google',
    },
    signInHeading: {
      am: 'የአስተዳዳሪ መለያ ማረጋገጫ',
      en: 'Admin Account Verification',
    },
    signInNote: {
      am: 'ይህ መግቢያ የተፈቀደለት ለዋና አስተዳዳሪ Google መለያ ብቻ ነው።',
      en: 'Restricted strictly to authorized administrator Google accounts.',
    },
    bullets: {
      am: [
        'የቢሮ ሰራተኛ፣ ማኔጀር እና ፋይናንስ ፈቃድ መስጠትና መሰረዝ',
        'ክፍያዎችን ወደ «ተከፍሏል» ማረጋገጥ እና ስረዛ ማጽደቅ',
        'የKas Market ውህደትና ቀጥታ የመግቢያ ሊንኮች ቁጥጥር',
      ],
      en: [
        'Grant or revoke Office Staff, Manager, and Finance access',
        'Mark payments as paid and approve deletions',
        'Manage Kas Market links and role login URLs',
      ],
    },
    deniedHint: {
      am: 'ይህ መለያ የአስተዳዳሪ (Admin) ፈቃድ የለውም። የመዳረሻ መለያዎን (Access ID) ለዋና አስተዳዳሪ ይላኩ ወይም ትክክለኛውን የዳሽቦርድ መግቢያ ይምረጡ።',
      en: 'This Google account does not have Admin access. Share your Access ID with the primary administrator or switch to your assigned portal.',
    },
    mismatchNotice: {
      am: 'ይህ መለያ የአስተዳዳሪ (Admin) ዳሽቦርድ መዳረሻ የለውም፤ ወደ ተፈቀደልዎ ዳሽቦርድ ተዘዋውረዋል።',
      en: 'This account does not have Admin dashboard access. You were directed to your authorized workspace.',
    },
  },
  finance: {
    key: 'finance',
    accentHex: '#064E3B',
    hoverHex: '#043a2c',
    bgClass: 'bg-[#064E3B]',
    buttonClass: 'bg-[#064E3B] hover:bg-[#043A2C]',
    softBgClass: 'bg-emerald-50',
    borderClass: 'border-[#064E3B]/25',
    textClass: 'text-[#064E3B]',
    ringClass: 'focus:ring-[#064E3B]',
    icon: Banknote,
    label: {
      am: 'ፋይናንስ ቢሮ (Finance)',
      en: 'Finance Office',
    },
    shortLabel: {
      am: 'ፋይናንስ',
      en: 'Finance',
    },
    title: {
      am: 'የፋይናንስ ቢሮ መግቢያ',
      en: 'Finance Office Sign In',
    },
    subtitle: {
      am: 'የገንዘብ መጠን፣ የሰራተኞች ክፍያ መዝገብ እና የሒሳብ እርቅ የሚከታተለው ብቸኛው የፋይናንስ መግቢያ።',
      en: 'Dedicated workspace for payment records, worker balances, and exclusive financial tracking.',
    },
    cta: {
      am: 'እንደ ፋይናንስ በGoogle ግባ',
      en: 'Sign in as Finance with Google',
    },
    signInHeading: {
      am: 'የፋይናንስ ቢሮ መለያ ማረጋገጫ',
      en: 'Finance Office Verification',
    },
    signInNote: {
      am: 'በአስተዳዳሪ የተፈቀደለት የፋይናንስ ቢሮ Google መለያ ብቻ መግባት ይችላል።',
      en: 'Only Admin-authorized Finance Office Google accounts can enter.',
    },
    bullets: {
      am: [
        'አዲስ ክፍያዎችን (ETB) መመዝገብና በሂደት ላይ ያሉትን ማስተካከል',
        'የሰራተኞች ጠቅላላ ክፍያ፣ ቀሪ ሒሳብ እና የዘዴ ትንተና',
        'የፋይናንስ ሪፖርቶችን በCSV ማውረድ',
      ],
      en: [
        'Record new payments (ETB) and edit processing entries',
        'Track worker balances, paid totals, and method breakdowns',
        'Export reconciliation ledgers as CSV',
      ],
    },
    deniedHint: {
      am: 'ይህ መለያ የፋይናንስ ቢሮ (Finance) ፈቃድ የለውም። አስተዳዳሪው በAdmin ዳሽቦርድ በፋይናንስ ዝርዝር ውስጥ እንዲያካትትዎ ከታች ያለውን Access ID ይላኩ።',
      en: 'This account is not authorized for the Finance Office portal. Send your Access ID below to Admin to be added to Authorized Finance Staff.',
    },
    mismatchNotice: {
      am: 'ይህ መለያ የፋይናንስ ቢሮ (Finance) ዳሽቦርድ መዳረሻ የለውም፤ ወደ ተፈቀደልዎ ዳሽቦርድ ተዘዋውረዋል።',
      en: 'This account does not have Finance Office access. You were directed to your authorized workspace.',
    },
  },
  manager: {
    key: 'manager',
    accentHex: '#0F172A',
    hoverHex: '#1e293b',
    bgClass: 'bg-[#0F172A]',
    buttonClass: 'bg-[#0F172A] hover:bg-[#1E293B]',
    softBgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
    textClass: 'text-[#0F172A]',
    ringClass: 'focus:ring-[#0F172A]',
    icon: Eye,
    label: {
      am: 'ማኔጀር (Manager)',
      en: 'Manager',
    },
    shortLabel: {
      am: 'ማኔጀር',
      en: 'Manager',
    },
    title: {
      am: 'የማኔጀር መቆጣጠሪያ መግቢያ',
      en: 'Manager Oversight Sign In',
    },
    subtitle: {
      am: 'የቢሮ ሰራተኞችን አፈጻጸም መከታተል፣ መመሪያ (Directives) መላክ እና የዕለት እንቅስቃሴን መቆጣጠር።',
      en: 'Supervise office staff performance, send actionable directives, and monitor department operations.',
    },
    cta: {
      am: 'እንደ ማኔጀር በGoogle ግባ',
      en: 'Sign in as Manager with Google',
    },
    signInHeading: {
      am: 'የማኔጀር መለያ ማረጋገጫ',
      en: 'Manager Account Verification',
    },
    signInNote: {
      am: 'በአስተዳዳሪ የተፈቀደለት የማኔጀር Google መለያ ብቻ መግባት ይችላል (የገንዘብ መረጃ አይታይም)።',
      en: 'Restricted to Admin-authorized Managers. Financial figures remain hidden in this portal.',
    },
    bullets: {
      am: [
        'የቢሮ ሰራተኞች የስራ አፈጻጸም ውጤትና ንጽጽር',
        'ለቢሮ ሰራተኞች ቀጥተኛ መመሪያ (Directives) መላክና መከታተል',
        'የመምሪያ ስራ መዝገቦችንና የቢሮ ማስታወቂያዎችን ማየት',
      ],
      en: [
        'Review office staff scorecards and activity metrics',
        'Issue and track Manager Directives for office staff',
        'Inspect department logs and office notices (no money data)',
      ],
    },
    deniedHint: {
      am: 'ይህ መለያ የማኔጀር (Manager) ፈቃድ የለውም። አስተዳዳሪው በAdmin ዳሽቦርድ በማኔጀሮች ዝርዝር ውስጥ እንዲያካትትዎ ከታች ያለውን Access ID ይላኩ።',
      en: 'This account is not authorized for the Manager portal. Send your Access ID below to Admin to be added to Authorized Managers.',
    },
    mismatchNotice: {
      am: 'ይህ መለያ የማኔጀር (Manager) ዳሽቦርድ መዳረሻ የለውም፤ ወደ ተፈቀደልዎ ዳሽቦርድ ተዘዋውረዋል።',
      en: 'This account does not have Manager dashboard access. You were directed to your authorized workspace.',
    },
  },
  office: {
    key: 'office',
    accentHex: '#1E293B',
    hoverHex: '#0f172a',
    bgClass: 'bg-[#1E293B]',
    buttonClass: 'bg-[#1E293B] hover:bg-[#0F172A]',
    softBgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
    textClass: 'text-[#1E293B]',
    ringClass: 'focus:ring-[#1E293B]',
    icon: ClipboardList,
    label: {
      am: 'የቢሮ ሰራተኛ (Office)',
      en: 'Office Staff',
    },
    shortLabel: {
      am: 'ቢሮ ሰራተኛ',
      en: 'Office',
    },
    title: {
      am: 'የቢሮ ሰራተኞች መግቢያ',
      en: 'Office Staff Sign In',
    },
    subtitle: {
      am: 'የሰራተኞች ምዝገባ፣ የመምሪያ ስራ ስምሪት፣ የስራ መዝገብ እና የማኔጀር መመሪያዎች ማስተናገጃ።',
      en: 'Manage worker registrations, department dispatch, work logs, notices, and manager directives.',
    },
    cta: {
      am: 'እንደ ቢሮ ሰራተኛ በGoogle ግባ',
      en: 'Sign in as Office Staff with Google',
    },
    signInHeading: {
      am: 'የቢሮ ሰራተኛ መለያ ማረጋገጫ',
      en: 'Office Staff Verification',
    },
    signInNote: {
      am: 'በአስተዳዳሪ የተፈቀደለት የቢሮ ሰራተኛ Google መለያ ብቻ መግባት ይችላል (የገንዘብ መረጃ አይታይም)።',
      en: 'Restricted to Admin-authorized Office Staff. Financial figures remain hidden in this portal.',
    },
    bullets: {
      am: [
        'የ8 መምሪያዎች የስራ መዝገብና የሰራተኛ ስምሪት',
        'የሰራተኛ ምዝገባ እና ማስረጃ ማረጋገጫ',
        'ከማኔጀር የሚመጡ መመሪያዎችን መቀበልና ማጠናቀቅ',
      ],
      en: [
        'Dispatch and log work across all 8 departments',
        'Register workers and update verification statuses',
        'Acknowledge and resolve incoming Manager Directives',
      ],
    },
    deniedHint: {
      am: 'ይህ መለያ የቢሮ ሰራተኛ (Office Staff) ፈቃድ የለውም። አስተዳዳሪው በAdmin ዳሽቦርድ በቢሮ ሰራተኞች ዝርዝር ውስጥ እንዲያካትትዎ ከታች ያለውን Access ID ይላኩ።',
      en: 'This account is not authorized for the Office Staff portal. Send your Access ID below to Admin to be added to Authorized Office Staff.',
    },
    mismatchNotice: {
      am: 'ይህ መለያ የቢሮ ሰራተኛ (Office) ዳሽቦርድ መዳረሻ የለውም፤ ወደ ተፈቀደልዎ ዳሽቦርድ ተዘዋውረዋል።',
      en: 'This account does not have Office Staff access. You were directed to your authorized workspace.',
    },
  },
};

export function isPortalRole(value: string | null | undefined): value is PortalRole {
  return value === 'admin' || value === 'finance' || value === 'manager' || value === 'office';
}

export function buildPortalLoginUrl(portal: PortalRole): string {
  if (typeof window === 'undefined') {
    return `/?tab=${portal}`;
  }
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.searchParams.set('tab', portal);
  return url.toString();
}
