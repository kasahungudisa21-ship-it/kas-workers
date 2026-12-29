import { useState } from 'react';
import { Check, Copy, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';
import { PORTAL_CONFIGS, PORTAL_ORDER, type PortalRole } from '../lib/portals';
import type { AppLanguage } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface PendingApprovalViewProps {
  t: Translations;
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  portal?: PortalRole;
  onSelectPortal?: (next: PortalRole) => void;
  locked?: boolean;
}

export function PendingApprovalView({
  t,
  lang,
  onChangeLang,
  portal = 'office',
  onSelectPortal,
  locked = false,
}: PendingApprovalViewProps) {
  const { user, signOut } = useAuth();
  const [copied, setCopied] = useState(false);

  const uid = user?.uid || '';
  const cfg = PORTAL_CONFIGS[portal];
  const PortalIcon = cfg.icon;

  async function handleCopyUid() {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col">
      <header className="bg-white border-b border-[#E4E7EC] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${cfg.bgClass}`}
          >
            <PortalIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-[10px] font-medium text-[#667085] leading-none truncate">
              {t.partOfKasMarket} · {cfg.shortLabel[lang]}
            </div>
            <span className="font-semibold text-[#101828] truncate block">{t.appName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton lang={lang} variant="compact" />
          <LanguageSwitcher lang={lang} onChangeLang={onChangeLang} />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 gap-4">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl border bg-[#FEF3F2] border-[#FECDCA] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#B42318]" />
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-semibold ${cfg.textClass}`}>{cfg.label[lang]}</p>
              <h1 className="text-lg font-semibold text-[#101828] mt-0.5 leading-snug">
                {t.restrictedTitle}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#475467] leading-relaxed">{cfg.deniedHint[lang]}</p>

          {!locked && onSelectPortal && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#667085] block">
                {lang === 'am' ? 'መግቢያ ዳሽቦርድ ቀይር' : 'Check another portal'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PORTAL_ORDER.map((roleKey) => {
                  const item = PORTAL_CONFIGS[roleKey];
                  const active = roleKey === portal;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => onSelectPortal(roleKey)}
                      className={`min-h-[38px] px-2 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? `${item.bgClass} text-white border-transparent`
                          : 'bg-[#F6F7F8] border-[#E4E7EC] text-[#344054] hover:bg-[#EAECF0]'
                      }`}
                    >
                      {item.shortLabel[lang]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#F6F7F8] border border-[#E4E7EC] p-3.5 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#667085] shrink-0">{t.signedInAs}</span>
              <span className="text-xs font-medium text-[#101828] truncate">
                {user?.email || '-'}
              </span>
            </div>

            {uid && (
              <div className="space-y-1.5 pt-2 border-t border-[#E4E7EC]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#667085]">{t.yourAccessId}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="min-h-[32px] px-2.5 rounded-lg border border-[#D0D5DD] bg-white hover:bg-[#F2F4F7] text-[11px] font-medium text-[#344054] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? t.copied : t.copyId}</span>
                  </button>
                </div>
                <div className="font-mono text-[11px] text-[#344054] bg-white border border-[#E4E7EC] rounded-lg px-2.5 py-2 break-all select-all">
                  {uid}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#667085] leading-relaxed">{t.internalOnlyTag}</p>

          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-sm font-medium text-[#101828] flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>
              {lang === 'am' ? 'ውጣና በሌላ መለያ ግባ' : 'Sign out & switch account'}
            </span>
          </button>
        </div>
      </main>
    </div>
  );
}
