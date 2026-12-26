import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Globe,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { OfficeDashboardView } from './components/OfficeDashboardView';
import { PendingApprovalView } from './components/PendingApprovalView';
import { SignInView } from './components/SignInView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getCopy } from './i18n';
import { getInitials } from './lib/format';
import { readLaunchParams, sanitizeHttpUrl } from './lib/url';
import type { ActiveTab, AppLanguage } from './types';

function KasWorkersApp() {
  const {
    user,
    worker,
    kasMarketSettings,
    authReady,
    isAdmin,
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
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (launchParams.tab === 'office' || launchParams.tab === 'admin') return launchParams.tab;
    return 'office';
  });

  const t = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    window.localStorage.setItem('kas_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Default Admin to 'admin' unless ?tab=office was explicitly requested;
  // lock non-Admin Office Staff strictly to 'office'.
  useEffect(() => {
    if (!canAccessApp) return;
    if (isAdmin) {
      if (launchParams.tab === 'office') {
        setActiveTab('office');
      } else {
        setActiveTab((prev) => (prev === 'office' || prev === 'admin' ? prev : 'admin'));
        if (!launchParams.tab) setActiveTab('admin');
      }
    } else {
      setActiveTab('office');
    }
  }, [canAccessApp, isAdmin, launchParams.tab]);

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

  if (accessState === 'loading') {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F5132]/20 border-t-[#0F5132] rounded-full animate-spin" />
      </div>
    );
  }

  if (!canAccessApp) {
    return <PendingApprovalView t={t} lang={lang} onToggleLang={toggleLang} />;
  }

  const navItems: { key: 'office' | 'admin'; label: string; icon: typeof ClipboardList }[] = [
    ...(isAdmin ? [{ key: 'admin' as const, label: t.tabs.admin, icon: ShieldCheck }] : []),
    { key: 'office', label: t.tabs.office, icon: ClipboardList },
  ];

  const currentTab: 'office' | 'admin' =
    isAdmin && activeTab === 'admin' ? 'admin' : 'office';

  const displayName = worker?.displayName || user.displayName || user.email || 'Staff';
  const parentName = kasMarketSettings?.parentAppName || t.partOfKasMarket;
  const safeParentUrl = sanitizeHttpUrl(kasMarketSettings?.kasMarketUrl);
  const roleCaption = isAdmin
    ? lang === 'am'
      ? 'Kas Market Admin'
      : 'Kas Market Admin'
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
            {navItems.map((item) => {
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
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Embedded Strip (shown on desktop only when ?embedded=1) */}
        {isEmbedded && (
          <div className="hidden lg:flex sticky top-0 z-30 h-14 px-6 bg-white/95 backdrop-blur-md border-b border-[#E4E7EC] items-center justify-between gap-4">
            <div className="flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => {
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
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#475467] hover:bg-[#F6F7F8]"
              >
                {lang === 'am' ? 'EN' : 'አማ'}
              </button>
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
            navItems.length > 1 ? 'pb-24' : 'pb-10'
          }`}
        >
          {connectionState === 'offline' && (
            <div className="mb-5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
              {t.offlineWarning}
            </div>
          )}

          {currentTab === 'admin' && isAdmin && (
            <AdminView t={t} lang={lang} initialSection={launchParams.section} />
          )}
          {currentTab === 'office' && <OfficeDashboardView t={t} lang={lang} />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (only shown for Admin switching between Admin & Office) */}
      {navItems.length > 1 && (
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E7EC] pb-safe"
          aria-label="Primary navigation"
        >
          <div className="grid grid-cols-2 items-center h-16">
            {navItems.map((item) => {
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
