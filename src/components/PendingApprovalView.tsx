import { useState } from 'react';
import { Check, Copy, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';
import type { AppLanguage } from '../types';

interface PendingApprovalViewProps {
  t: Translations;
  lang: AppLanguage;
  onToggleLang: () => void;
}

export function PendingApprovalView({
  t,
  lang,
  onToggleLang,
}: PendingApprovalViewProps) {
  const { user, signOut } = useAuth();
  const [copied, setCopied] = useState(false);

  const uid = user?.uid || '';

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
          <div className="w-8 h-8 rounded-lg bg-[#101828] text-white flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-[10px] font-medium text-[#667085] leading-none truncate">
              {t.partOfKasMarket}
            </div>
            <span className="font-semibold text-[#101828] truncate block">{t.appName}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#344054] hover:bg-[#F6F7F8] whitespace-nowrap"
        >
          {lang === 'am' ? 'EN' : 'አማ'}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl border bg-[#FEF3F2] border-[#FECDCA] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#B42318]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#B42318]">{t.restrictedBadge}</p>
              <h1 className="text-lg font-semibold text-[#101828] mt-0.5 leading-snug">
                {t.restrictedTitle}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#475467] leading-relaxed">{t.restrictedMessage}</p>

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
                    {copied ? <Check className="w-3.5 h-3.5 text-[#0F5132]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.copied : t.copyId}</span>
                  </button>
                </div>
                <div className="font-mono text-[11px] text-[#344054] bg-white border border-[#E4E7EC] rounded-lg px-2.5 py-2 break-all select-all">
                  {uid}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#667085] leading-relaxed">
            {t.internalOnlyTag}
          </p>

          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#F6F7F8] text-sm font-medium text-[#101828] flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </main>
    </div>
  );
}
