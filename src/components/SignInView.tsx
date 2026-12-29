import { useState } from 'react';
import { Check, CheckCircle2, Copy, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';
import {
  buildPortalLoginUrl,
  PORTAL_CONFIGS,
  PORTAL_ORDER,
  type PortalRole,
} from '../lib/portals';
import type { AppLanguage } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface SignInViewProps {
  t: Translations;
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  portal: PortalRole;
  onSelectPortal: (next: PortalRole) => void;
  locked?: boolean;
}

export function SignInView({
  t,
  lang,
  onChangeLang,
  portal,
  onSelectPortal,
  locked = false,
}: SignInViewProps) {
  const { signInWithGoogle, signingIn, authError } = useAuth();
  const [copiedUrl, setCopiedUrl] = useState(false);

  const cfg = PORTAL_CONFIGS[portal];
  const ActiveIcon = cfg.icon;
  const loginUrl = buildPortalLoginUrl(portal);

  async function handleCopyLoginLink() {
    try {
      await navigator.clipboard.writeText(loginUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col">
      <header className="h-14 px-4 sm:px-8 flex items-center justify-between border-b border-[#E4E7EC] bg-white">
        <div className="flex items-center gap-2 whitespace-nowrap min-w-0">
          <span className="text-xs font-medium text-[#667085] hidden sm:inline">
            {t.partOfKasMarket}
          </span>
          <span className="text-[#D0D5DD] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="text-base font-bold tracking-tight text-[#101828]">
            {t.appName}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton lang={lang} variant="compact" />
          <LanguageSwitcher lang={lang} onChangeLang={onChangeLang} />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 gap-4">
        {!locked && (
          <div className="w-full max-w-4xl space-y-2">
            <p className="text-xs font-medium text-[#667085] px-1">
              {lang === 'am'
                ? 'የሚገቡበትን ዳሽቦርድ መግቢያ ይምረጡ'
                : 'Choose your dashboard sign-in portal'}
            </p>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              role="tablist"
              aria-label={lang === 'am' ? 'የዳሽቦርድ መግቢያዎች' : 'Dashboard portals'}
            >
              {PORTAL_ORDER.map((roleKey) => {
                const item = PORTAL_CONFIGS[roleKey];
                const Icon = item.icon;
                const isSelected = roleKey === portal;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setCopiedUrl(false);
                      onSelectPortal(roleKey);
                    }}
                    className={`min-h-[46px] px-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                      isSelected
                        ? `${item.bgClass} text-white border-transparent`
                        : 'bg-white text-[#344054] border-[#E4E7EC] hover:bg-[#F2F4F7] hover:text-[#101828]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.shortLabel[lang]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div
            className={`md:col-span-6 p-6 sm:p-10 text-white flex flex-col justify-between gap-8 transition-colors ${cfg.bgClass}`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 tracking-wide">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.restrictedBadge}</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ActiveIcon className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
                  {cfg.title[lang]}
                </h1>
                <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                  {cfg.subtitle[lang]}
                </p>
              </div>
            </div>

            <div className="space-y-3.5 border-t border-white/15 pt-6">
              {cfg.bullets[lang].map((bullet) => (
                <div key={bullet} className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-white/85 shrink-0 mt-0.5" />
                  <p className="text-sm text-white/90 leading-snug">{bullet}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="md:col-span-6 p-6 sm:p-10 flex flex-col justify-center gap-6">
            <div className="space-y-2">
              <div
                className={`inline-flex items-center gap-2 text-xs font-semibold ${cfg.textClass}`}
              >
                <ActiveIcon className="w-4 h-4 shrink-0" />
                <span>{cfg.label[lang]}</span>
              </div>
              <h2 className="text-xl font-semibold text-[#101828]">
                {cfg.signInHeading[lang]}
              </h2>
              <p className="text-sm text-[#475467] leading-relaxed">
                {cfg.signInNote[lang]}
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors active:scale-[0.99] ${cfg.buttonClass}`}
            >
              <svg
                className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span className="whitespace-nowrap">
                {signingIn ? t.signingIn : cfg.cta[lang]}
              </span>
            </button>

            <div className="pt-4 border-t border-[#F2F4F7] space-y-2.5">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F7F8] border border-[#E4E7EC]">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#344054]">
                    {lang === 'am' ? 'ቀጥታ የመግቢያ ሊንክ' : 'Direct login link'}
                  </div>
                  <div className="text-[11px] font-mono text-[#667085] truncate">
                    /?tab={portal}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyLoginLink()}
                  className="min-h-[36px] px-3 rounded-lg bg-white border border-[#D0D5DD] hover:bg-[#EAECF0] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{lang === 'am' ? 'ሊንክ ቅዳ' : 'Copy link'}</span>
                    </>
                  )}
                </button>
              </div>
              <PWAInstallButton lang={lang} variant="login" />
              <p className="text-xs text-[#667085] leading-relaxed">
                {t.authOnlyNotice}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
