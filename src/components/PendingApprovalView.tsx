import { Clock, ShieldAlert, ShieldX, LogOut, UserX } from 'lucide-react';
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
  const { user, worker, myRegistration, approvalState, signOut } = useAuth();

  const isPending = approvalState === 'pending';
  const isRejected = approvalState === 'rejected';
  const isSuspended = approvalState === 'suspended';

  const statusTone = isPending
    ? {
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
        text: 'text-[#92400E]',
        icon: Clock,
        label: t.approvalStatuses.pending,
        message: t.pendingGatePending,
      }
    : isRejected
      ? {
          bg: 'bg-[#FEF3F2]',
          border: 'border-[#FECDCA]',
          text: 'text-[#B42318]',
          icon: ShieldX,
          label: t.approvalStatuses.rejected,
          message: t.pendingGateRejected,
        }
      : isSuspended
        ? {
            bg: 'bg-[#FEF3F2]',
            border: 'border-[#FECDCA]',
            text: 'text-[#B42318]',
            icon: ShieldAlert,
            label: t.approvalStatuses.suspended,
            message: t.pendingGateSuspended,
          }
        : {
            bg: 'bg-[#F8FAFC]',
            border: 'border-[#E4E7EC]',
            text: 'text-[#344054]',
            icon: UserX,
            label: t.pendingGateTitle,
            message: t.pendingGateUnregistered,
          };

  const Icon = statusTone.icon;
  const noteText = myRegistration?.adminNote?.trim() || '';
  const displayName = worker?.displayName || myRegistration?.displayName || user?.displayName || '';
  const roleLabel = worker?.roleLabel || myRegistration?.roleLabel || null;
  const zone = worker?.zone || myRegistration?.zone || '';

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col">
      <header className="bg-white border-b border-[#E4E7EC] px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0F5132] text-white flex items-center justify-center font-bold text-sm shrink-0">
            K
          </div>
          <span className="font-semibold text-[#101828] truncate">{t.appName}</span>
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
            <div
              className={`w-11 h-11 rounded-xl border ${statusTone.bg} ${statusTone.border} flex items-center justify-center shrink-0`}
            >
              <Icon className={`w-5 h-5 ${statusTone.text}`} />
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-medium ${statusTone.text}`}>{statusTone.label}</p>
              <h1 className="text-lg font-semibold text-[#101828] mt-0.5 leading-snug">
                {t.pendingGateTitle}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#475467] leading-relaxed">{statusTone.message}</p>

          {noteText && (
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#667085]">{t.adminNoteLabel}</p>
              <p className="text-sm text-[#101828] mt-0.5">{noteText}</p>
            </div>
          )}

          <div className="rounded-xl bg-[#F6F7F8] border border-[#E4E7EC] p-3.5 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#667085] shrink-0">{t.signedInAs}</span>
              <span className="text-xs font-medium text-[#101828] truncate">
                {user?.email || '-'}
              </span>
            </div>
            {displayName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#667085] shrink-0">{t.fullName}</span>
                <span className="text-xs font-medium text-[#101828] truncate">{displayName}</span>
              </div>
            )}
            {roleLabel && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#667085] shrink-0">{t.roleLabel}</span>
                <span className="text-xs font-medium text-[#101828] truncate">
                  {t.roles[roleLabel]}
                </span>
              </div>
            )}
            {zone && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#667085] shrink-0">{t.workZone}</span>
                <span className="text-xs font-medium text-[#101828] truncate">{zone}</span>
              </div>
            )}
          </div>

          <p className="text-xs text-[#667085] leading-relaxed">{t.adminOnlyProfileNote}</p>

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
