import { Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
}

export function ProfileModal({ open, onClose, t }: ProfileModalProps) {
  const { worker, user, isAdmin } = useAuth();

  if (!open) return null;

  const statusKey = isAdmin ? 'approved' : worker?.approvalStatus || 'pending';
  const statusLabel = t.approvalStatuses[statusKey];
  const roleText = worker?.roleLabel ? t.roles[worker.roleLabel] : '-';

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E7EC] max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1 bg-[#D0D5DD] rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-5 pt-4 pb-3 border-b border-[#E4E7EC] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#101828]">{t.profileTitle}</h2>
            <p className="text-xs text-[#667085] mt-0.5">{t.profileSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#475467] hover:bg-[#F6F7F8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E4E7EC] px-3.5 py-2.5 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#475467] shrink-0 mt-0.5" />
            <p className="text-xs text-[#475467] leading-relaxed">{t.adminOnlyProfileNote}</p>
          </div>

          <dl className="divide-y divide-[#F2F4F7] border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">{t.fullName}</dt>
              <dd className="text-sm font-medium text-[#101828] text-right truncate">
                {worker?.displayName || user?.displayName || '-'}
              </dd>
            </div>
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">Email</dt>
              <dd className="text-sm font-medium text-[#101828] text-right truncate">
                {worker?.email || user?.email || '-'}
              </dd>
            </div>
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">{t.phoneNumber}</dt>
              <dd className="text-sm font-medium text-[#101828] text-right tabular-nums truncate">
                {worker?.phone || '-'}
              </dd>
            </div>
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">{t.roleLabel}</dt>
              <dd className="text-sm font-medium text-[#101828] text-right truncate">{roleText}</dd>
            </div>
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">{t.workZone}</dt>
              <dd className="text-sm font-medium text-[#101828] text-right truncate">
                {worker?.zone || '-'}
              </dd>
            </div>
            <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-white">
              <dt className="text-xs text-[#667085] shrink-0">{t.paymentStatus}</dt>
              <dd
                className={`text-xs font-medium text-right ${
                  statusKey === 'approved'
                    ? 'text-[#0F5132]'
                    : statusKey === 'pending'
                      ? 'text-[#B54708]'
                      : 'text-[#B42318]'
                }`}
              >
                {statusLabel}
              </dd>
            </div>
          </dl>

          <div className="pt-1 flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-sm font-medium whitespace-nowrap"
            >
              {t.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
