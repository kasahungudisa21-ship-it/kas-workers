import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ClipboardList,
  ClipboardPlus,
  Globe,
  LogOut,
  Power,
  ShieldCheck,
  UserCog,
  Wallet,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AdminView } from './components/AdminView';
import { JobsView } from './components/JobsView';
import { OfficeDashboardView } from './components/OfficeDashboardView';
import { PaymentsView } from './components/PaymentsView';
import { PendingApprovalView } from './components/PendingApprovalView';
import { ProfileModal } from './components/ProfileModal';
import { SignInView } from './components/SignInView';
import { StatusView } from './components/StatusView';
import { WorkLogView } from './components/WorkLogView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getCopy } from './i18n';
import { DEPARTMENT_CONFIGS, resolveDepartment } from './lib/departments';
import { getInitials } from './lib/format';
import type {
  ActiveTab,
  AppLanguage,
  JobRecord,
  OfficeNoticeRecord,
  PaymentRecord,
  WorkLogPrefill,
  WorkLogRecord,
} from './types';

function sortByCreatedDesc<T extends { createdAt: { toMillis?: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const am = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const bm = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

function KasWorkersApp() {
  const {
    user,
    worker,
    authReady,
    isAdmin,
    isApproved,
    approvalState,
    canAccessOffice,
    connectionState,
    signOut,
  } = useAuth();

  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('kas_lang') : null;
    return saved === 'en' ? 'en' : 'am';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('status');
  const [profileOpen, setProfileOpen] = useState(false);
  const [logPrefill, setLogPrefill] = useState<WorkLogPrefill | null>(null);

  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notices, setNotices] = useState<OfficeNoticeRecord[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [loadingPayments, setLoadingPayments] = useState(true);

  const t = useMemo(() => getCopy(lang), [lang]);
  const uid = user?.uid ?? null;
  const activeDept = resolveDepartment(worker?.roleLabel);
  const deptConfig = DEPARTMENT_CONFIGS[activeDept];

  useEffect(() => {
    window.localStorage.setItem('kas_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!authReady || !uid || !isApproved) {
      setJobs([]);
      setWorkLogs([]);
      setPayments([]);
      setLoadingJobs(false);
      setLoadingLogs(false);
      setLoadingPayments(false);
      return;
    }

    setLoadingJobs(true);
    setLoadingLogs(true);
    setLoadingPayments(true);

    const jobsQuery = isAdmin
      ? query(collection(db, 'jobs'), where('workerId', '==', uid), limit(100))
      : query(
          collection(db, 'jobs'),
          where('workerId', '==', uid),
          where('approvalStatus', '==', 'approved'),
          limit(100)
        );

    const unsubJobs = onSnapshot(
      jobsQuery,
      (snap) => {
        setJobs(sortByCreatedDesc(snap.docs.map((d) => d.data() as JobRecord)));
        setLoadingJobs(false);
      },
      (error) => {
        setLoadingJobs(false);
        handleFirestoreError(error, OperationType.LIST, 'jobs');
      }
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'workLogs'), where('workerId', '==', uid), limit(100)),
      (snap) => {
        setWorkLogs(sortByCreatedDesc(snap.docs.map((d) => d.data() as WorkLogRecord)));
        setLoadingLogs(false);
      },
      (error) => {
        setLoadingLogs(false);
        handleFirestoreError(error, OperationType.LIST, 'workLogs');
      }
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), where('workerId', '==', uid), limit(100)),
      (snap) => {
        setPayments(sortByCreatedDesc(snap.docs.map((d) => d.data() as PaymentRecord)));
        setLoadingPayments(false);
      },
      (error) => {
        setLoadingPayments(false);
        handleFirestoreError(error, OperationType.LIST, 'payments');
      }
    );

    return () => {
      unsubJobs();
      unsubLogs();
      unsubPayments();
    };
  }, [authReady, uid, isApproved, isAdmin]);

  // Subscribe to active office bulletins matching this worker's department
  useEffect(() => {
    if (!authReady || !uid || !isApproved || !worker) {
      setNotices([]);
      return;
    }
    const noticesQuery = canAccessOffice
      ? query(collection(db, 'officeNotices'), limit(10))
      : query(
          collection(db, 'officeNotices'),
          where('active', '==', true),
          where('department', 'in', ['all', activeDept]),
          limit(10)
        );
    const unsubNotices = onSnapshot(
      noticesQuery,
      (snap) => {
        setNotices(sortByCreatedDesc(snap.docs.map((d) => d.data() as OfficeNoticeRecord)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'officeNotices');
      }
    );
    return unsubNotices;
  }, [authReady, uid, isApproved, worker, activeDept, canAccessOffice]);

  const handleStartLog = useCallback((prefill?: WorkLogPrefill) => {
    if (prefill) setLogPrefill(prefill);
    setActiveTab('log');
  }, []);

  const handleConsumePrefill = useCallback(() => {
    setLogPrefill(null);
  }, []);

  function toggleLang() {
    setLang((prev) => (prev === 'am' ? 'en' : 'am'));
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F5132]/20 border-t-[#0F5132] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <SignInView t={t} lang={lang} onToggleLang={toggleLang} />;
  }

  if (approvalState === 'loading') {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F5132]/20 border-t-[#0F5132] rounded-full animate-spin" />
      </div>
    );
  }

  if (!isApproved) {
    return <PendingApprovalView t={t} lang={lang} onToggleLang={toggleLang} />;
  }

  const navItems: { key: ActiveTab; label: string; icon: typeof Power }[] = [
    { key: 'status', label: t.tabs.status, icon: Power },
    { key: 'jobs', label: t.tabs.jobs, icon: Briefcase },
    { key: 'log', label: t.tabs.log, icon: ClipboardPlus },
    { key: 'payments', label: t.tabs.payments, icon: Wallet },
    ...(canAccessOffice ? [{ key: 'office' as ActiveTab, label: t.tabs.office, icon: ClipboardList }] : []),
    ...(isAdmin ? [{ key: 'admin' as ActiveTab, label: t.tabs.admin, icon: ShieldCheck }] : []),
  ];

  const displayName = worker?.displayName || user.displayName || user.email || 'Worker';
  const isOnline = Boolean(worker?.isOnline);

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E4E7EC]">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC]">
          <span className="text-lg font-bold tracking-tight text-[#101828] whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-white'
                    : 'text-[#475467] hover:bg-[#F6F7F8] hover:text-[#101828]'
                }`}
                style={active ? { backgroundColor: deptConfig.accentHex } : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] space-y-3">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="w-full p-2.5 rounded-xl hover:bg-[#F6F7F8] flex items-center gap-3 text-left transition-colors"
          >
            <div
              className={`w-9 h-9 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${deptConfig.softBgClass} ${deptConfig.textAccentClass}`}
            >
              {getInitials(displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-[#101828] truncate">{displayName}</div>
              <div className="text-xs text-[#667085] flex items-center gap-1.5 truncate">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isOnline ? 'bg-[#12B76A]' : 'bg-[#98A2B3]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{t.roles[activeDept]}</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#E4E7EC] text-xs font-medium text-[#475467] hover:bg-[#F6F7F8] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'am' ? 'EN' : 'አማ'}</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#E4E7EC] text-xs font-medium text-[#475467] hover:bg-red-50 hover:text-[#B91C1C] hover:border-red-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sticky Top Header (h-14 = 56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <span className="text-base font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0">
            {t.appName}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Language"
              className="min-h-[40px] min-w-[40px] px-2 rounded-lg text-xs font-medium text-[#475467] hover:bg-[#F6F7F8] inline-flex items-center justify-center"
            >
              {lang === 'am' ? 'EN' : 'አማ'}
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label={t.viewProfile}
              className="min-h-[40px] min-w-[40px] rounded-lg text-[#475467] hover:bg-[#F6F7F8] inline-flex items-center justify-center"
            >
              <UserCog className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label={t.signOut}
              className="min-h-[40px] min-w-[40px] rounded-lg text-[#475467] hover:bg-red-50 hover:text-[#B91C1C] inline-flex items-center justify-center"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 lg:pb-10">
          {connectionState === 'offline' && (
            <div className="mb-5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
              {t.offlineWarning}
            </div>
          )}

          {activeTab === 'status' && (
            <StatusView
              t={t}
              lang={lang}
              jobs={jobs}
              workLogs={workLogs}
              payments={payments}
              notices={notices}
              onNavigate={setActiveTab}
              onStartLog={handleStartLog}
              onOpenProfile={() => setProfileOpen(true)}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsView
              t={t}
              lang={lang}
              jobs={jobs}
              loading={loadingJobs}
              onLogJob={handleStartLog}
            />
          )}

          {activeTab === 'log' && (
            <WorkLogView
              t={t}
              lang={lang}
              jobs={jobs}
              workLogs={workLogs}
              loading={loadingLogs}
              prefill={logPrefill}
              onConsumePrefill={handleConsumePrefill}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsView
              t={t}
              lang={lang}
              payments={payments}
              workLogs={workLogs}
              loading={loadingPayments}
            />
          )}

          {activeTab === 'office' && canAccessOffice && (
            <OfficeDashboardView t={t} lang={lang} />
          )}

          {activeTab === 'admin' && isAdmin && <AdminView t={t} lang={lang} />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (h-16 = 64px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E7EC] pb-safe"
        aria-label="Primary navigation"
      >
        <div
          className={`grid items-center h-16 ${
            navItems.length === 6
              ? 'grid-cols-6'
              : navItems.length === 5
                ? 'grid-cols-5'
                : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 transition-colors"
                style={{ color: active ? deptConfig.accentHex : '#667085' }}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.4 : 1.8} />
                <span className="text-[10px] font-medium leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} t={t} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <KasWorkersApp />
    </AuthProvider>
  );
}
