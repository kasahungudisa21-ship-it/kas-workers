import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  ClipboardList,
  Eye,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { FinanceDashboardView } from './components/FinanceDashboardView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ManagerDashboardView } from './components/ManagerDashboardView';
import { OfficeDashboardView } from './components/OfficeDashboardView';
import { PendingApprovalView } from './components/PendingApprovalView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SignInView } from './components/SignInView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getCopy } from './i18n';
import { getInitials } from './lib/format';
import { isPortalRole, PORTAL_CONFIGS, type PortalRole } from './lib/portals';
import { readLaunchParams, sanitizeHttpUrl } from './lib/url';
import type { ActiveTab, AppLanguage } from './types';

function KasWorkersApp() {
  const {
    user,
    worker,
    kasMarketSettings,
    authReady,
    isAdmin,
    isManager,
    isFinanceStaff,
    isOfficeStaff,
    canAccessApp,
    accessState,
    connectionState,
    signOut,
  } = useAuth();

  const [launchParams] = useState(() => readLaunchParams());
  const isEmbedded =
    launchParams.embedded && (kasMarketSettings ? kasMarketSettings.embedEnabled : true);

  const [lang, setLang] = useState<AppLanguage>(() => {
    if (launchParams.lang) return launchParams.lang;
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('kas_lang') : null;
    return saved === 'en' ? 'en' : 'am';
  });
  const isLockedLink = isPortalRole(launchParams.tab);
  const [selectedPortal, setSelectedPortal] = useState<PortalRole>(() =>
    isPortalRole(launchParams.tab) ? launchParams.tab : 'admin'
  );
  const [portalExplicitlyChosen, setPortalExplicitlyChosen] = useState(() =>
    isPortalRole(launchParams.tab)
  );
  const [mismatchDismissed, setMismatchDismissed] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (isPortalRole(launchParams.tab)) {
      return launchParams.tab;
    }
    return 'office';
  });

  function handleSelectPortal(next: PortalRole) {
    setSelectedPortal(next);
    setPortalExplicitlyChosen(true);
    setMismatchDismissed(false);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('tab', next);
      window.history.replaceState(null, '', nextUrl.toString());
    }
  }

  const t = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    window.localStorage.setItem('kas_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const navItems: {
    key: 'office' | 'manager' | 'finance' | 'admin';
    label: string;
    icon: typeof ClipboardList;
  }[] = useMemo(() => {
    const items: {
      key: 'office' | 'manager' | 'finance' | 'admin';
      label: string;
      icon: typeof ClipboardList;
    }[] = [];
    if (isAdmin) items.push({ key: 'admin', label: t.tabs.admin, icon: ShieldCheck });
    if (isAdmin || isFinanceStaff) items.push({ key: 'finance', label: t.tabs.finance, icon: Banknote });
    if (isAdmin || isManager) items.push({ key: 'manager', label: t.tabs.manager, icon: Eye });
    if (isAdmin || isOfficeStaff) items.push({ key: 'office', label: t.tabs.office, icon: ClipboardList });
    return items;
  }, [isAdmin, isFinanceStaff, isManager, isOfficeStaff, t]);

  // Set default tab strictly within the user's authorized workspaces
  useEffect(() => {
    if (!canAccessApp || navItems.length === 0) return;
    if (portalExplicitlyChosen && navItems.some((item) => item.key === selectedPortal)) {
      setActiveTab(selectedPortal);
      return;
    }
    setActiveTab(navItems[0].key);
  }, [canAccessApp, navItems, portalExplicitlyChosen, selectedPortal]);

  // Restrict visible navigation strictly to the requested portal when opened via a direct role link
  const visibleNavItems = isLockedLink
    ? navItems.filter((item) => item.key === selectedPortal)
    : navItems;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F5132]/20 border-t-[#0F5132] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        t={t}
        lang={lang}
        onChangeLang={setLang}
        portal={selectedPortal}
        onSelectPortal={handleSelectPortal}
        locked={isLockedLink}
      />
    );
  }

  if (accessState === 'loading') {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F5132]/20 border-t-[#0F5132] rounded-full animate-spin" />
      </div>
    );
  }

  if (!canAccessApp || visibleNavItems.length === 0) {
    return (
      <PendingApprovalView
        t={t}
        lang={lang}
        onChangeLang={setLang}
        portal={selectedPortal}
        onSelectPortal={isLockedLink ? undefined : handleSelectPortal}
        locked={isLockedLink}
      />
    );
  }

  const currentTab: 'office' | 'manager' | 'finance' | 'admin' = visibleNavItems.some(
    (i) => i.key === activeTab
  )
    ? (activeTab as 'office' | 'manager' | 'finance' | 'admin')
    : visibleNavItems[0].key;

  const displayName = worker?.displayName || user.displayName || user.email || 'Staff';
  const parentName = kasMarketSettings?.parentAppName || t.partOfKasMarket;
  const safeParentUrl = sanitizeHttpUrl(kasMarketSettings?.kasMarketUrl);
  const roleCaption = isLockedLink
    ? PORTAL_CONFIGS[selectedPortal].label[lang]
    : isAdmin
      ? 'Kas Market Admin'
      : isFinanceStaff
        ? lang === 'am'
          ? 'ፋይናንስ ቢሮ'
          : 'Finance Office'
        : isManager
          ? lang === 'am'
            ? 'ማናጀር'
            : 'Manager'
          : lang === 'am'
            ? 'የቢሮ ሰራተኛ'
            : 'Office Staff';

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (hidden when ?embedded=1 inside Kas Market Admin) */}
      {!isEmbedded && (
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E4E7EC]">
          <div className="h-16 px-6 flex flex-col justify-center border-b border-[#E4E7EC]">
            <span className="text-[11px] font-medium text-[#667085] leading-none truncate">
              {parentName}
            </span>
            <span className="text-lg font-bold tracking-tight text-[#101828] whitespace-nowrap leading-tight mt-0.5">
              {t.appName}
            </span>
          </div>

          <nav className="flex-1 p-4 space-y-1">
            {safeParentUrl && (
              <a
                href={safeParentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[40px] mb-2 px-3.5 rounded-xl border border-[#E4E7EC] bg-[#F6F7F8] hover:bg-[#EAECF0] flex items-center gap-2.5 text-xs font-medium text-[#344054] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.backToKasMarket}</span>
              </a>
            )}
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = currentTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0F5132] text-white'
                      : 'text-[#475467] hover:bg-[#F6F7F8] hover:text-[#101828]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#E4E7EC] space-y-3">
            <div className="p-2.5 rounded-xl bg-[#F6F7F8] flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#0F5132]/10 text-[#0F5132] text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-[#101828] truncate">{displayName}</div>
                <div className="text-xs text-[#667085] truncate">{roleCaption}</div>
              </div>
            </div>

            <div className="space-y-2">
              <PWAInstallButton lang={lang} variant="sidebar" />
              <LanguageSwitcher lang={lang} onChangeLang={setLang} fullWidth />
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E4E7EC] text-xs font-medium text-[#475467] hover:bg-red-50 hover:text-[#B91C1C] hover:border-red-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.signOut}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Embedded Strip (shown on desktop only when ?embedded=1) */}
        {isEmbedded && (
          <div className="hidden lg:flex sticky top-0 z-30 h-14 px-6 bg-white/95 backdrop-blur-md border-b border-[#E4E7EC] items-center justify-between gap-4">
            <div className="flex items-center gap-1 overflow-x-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = currentTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`min-h-[38px] px-3 rounded-lg flex items-center gap-2 text-xs font-medium whitespace-nowrap transition-colors ${
                      active ? 'bg-[#0F5132] text-white' : 'text-[#475467] hover:bg-[#F6F7F8]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton lang={lang} variant="compact" />
              <LanguageSwitcher lang={lang} onChangeLang={setLang} compact />
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label={t.signOut}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[#E4E7EC] text-[#475467] hover:bg-red-50 hover:text-[#B91C1C] flex items-center justify-center"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Sticky Top Header (h-14 = 56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <div className="min-w-0 leading-tight">
            <div className="text-[10px] font-medium text-[#667085] leading-none truncate">
              {parentName} · {roleCaption}
            </div>
            <span className="text-base font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0">
              {t.appName}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {safeParentUrl && (
              <a
                href={safeParentUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t.backToKasMarket}
                className="min-h-[40px] min-w-[40px] rounded-lg text-[#475467] hover:bg-[#F6F7F8] inline-flex items-center justify-center"
              >
                <ArrowLeft className="w-4 h-4" />
              </a>
            )}
            <PWAInstallButton lang={lang} variant="compact" />
            <LanguageSwitcher lang={lang} onChangeLang={setLang} compact />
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

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:pb-10 ${
            visibleNavItems.length > 1 ? 'pb-24' : 'pb-10'
          }`}
        >
          {connectionState === 'offline' && (
            <div className="mb-5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
              {t.offlineWarning}
            </div>
          )}

          {!isLockedLink &&
            portalExplicitlyChosen &&
            !mismatchDismissed &&
            !navItems.some((item) => item.key === selectedPortal) && (
              <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-3">
                <p className="text-xs font-medium text-amber-900 leading-relaxed">
                  {PORTAL_CONFIGS[selectedPortal].mismatchNotice[lang]}
                </p>
                <button
                  type="button"
                  onClick={() => setMismatchDismissed(true)}
                  aria-label={lang === 'am' ? 'ዝጋ' : 'Dismiss'}
                  className="min-h-[28px] min-w-[28px] rounded-lg text-amber-800 hover:bg-amber-100 inline-flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

          {currentTab === 'admin' && isAdmin && (
            <AdminView t={t} lang={lang} initialSection={launchParams.section} />
          )}
          {currentTab === 'finance' && (isAdmin || isFinanceStaff) && (
            <FinanceDashboardView t={t} lang={lang} />
          )}
          {currentTab === 'manager' && (isAdmin || isManager) && (
            <ManagerDashboardView t={t} lang={lang} />
          )}
          {currentTab === 'office' && (isAdmin || isOfficeStaff) && (
            <OfficeDashboardView t={t} lang={lang} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (shown when user has multiple role workspaces) */}
      {visibleNavItems.length > 1 && (
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E7EC] pb-safe"
          aria-label="Primary navigation"
        >
          <div
            className={`grid ${
              visibleNavItems.length >= 4
                ? 'grid-cols-4'
                : visibleNavItems.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2'
            } items-center h-16`}
          >
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = currentTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-2 transition-colors ${
                    active ? 'text-[#0F5132]' : 'text-[#667085]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.4 : 1.8} />
                  <span className="text-[11px] font-medium leading-none truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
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
