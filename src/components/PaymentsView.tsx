import type { Translations } from '../i18n';
import { formatEtb, formatTimestamp } from '../lib/format';
import type { AppLanguage, PaymentRecord, WorkLogRecord } from '../types';

interface PaymentsViewProps {
  t: Translations;
  lang: AppLanguage;
  payments: PaymentRecord[];
  workLogs: WorkLogRecord[];
  loading: boolean;
}

export function PaymentsView({
  t,
  lang,
  payments,
  workLogs,
  loading,
}: PaymentsViewProps) {
  const totalPaid = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amountEtb, 0);

  const totalProcessing = payments
    .filter((p) => p.status === 'processing')
    .reduce((sum, p) => sum + p.amountEtb, 0);

  const totalApprovedLogs = workLogs
    .filter((l) => l.status === 'approved')
    .reduce((sum, l) => sum + l.requestedAmountEtb, 0);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#101828]">{t.tabs.payments}</h2>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5">
          <div className="text-xs text-[#667085]">{t.totalReceived}</div>
          <div className="mt-2 text-2xl font-bold text-[#0F5132] tabular-nums">
            {formatEtb(totalPaid, lang)}
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5">
          <div className="text-xs text-[#667085]">{t.processingPayments}</div>
          <div className="mt-2 text-2xl font-bold text-[#B45309] tabular-nums">
            {formatEtb(totalProcessing, lang)}
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5">
          <div className="text-xs text-[#667085]">{t.approvedUnpaidEstimate}</div>
          <div className="mt-2 text-2xl font-bold text-[#101828] tabular-nums">
            {formatEtb(totalApprovedLogs, lang)}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="h-44 bg-white border border-[#E4E7EC] rounded-2xl animate-pulse" />
      ) : payments.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center space-y-1.5">
          <h3 className="text-base font-semibold text-[#101828]">{t.noPaymentsTitle}</h3>
          <p className="text-sm text-[#667085]">{t.noPaymentsDesc}</p>
        </div>
      ) : (
        <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E7EC] text-xs font-medium text-[#667085]">
                  <th className="py-3.5 px-5">{t.period}</th>
                  <th className="py-3.5 px-4">{t.method}</th>
                  <th className="py-3.5 px-4">{t.reference}</th>
                  <th className="py-3.5 px-4">{t.date}</th>
                  <th className="py-3.5 px-4">{t.paymentStatus}</th>
                  <th className="py-3.5 px-5 text-right">{t.paymentAmount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F7] text-sm">
                {payments.map((payment) => (
                  <tr key={payment.paymentId} className="hover:bg-[#F9FAFB]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#101828]">{payment.periodLabel}</div>
                      {payment.note && (
                        <div className="text-xs text-[#667085] mt-0.5">{payment.note}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#475467]">
                      {t.paymentMethods[payment.method]}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#475467] tabular-nums">
                      {payment.reference || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#667085] tabular-nums whitespace-nowrap">
                      {formatTimestamp(payment.createdAt, lang)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          payment.status === 'paid'
                            ? 'text-[#0F5132]'
                            : payment.status === 'rejected'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {t.paymentStatuses[payment.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-semibold text-[#101828] tabular-nums whitespace-nowrap">
                      {formatEtb(payment.amountEtb, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <div className="md:hidden divide-y divide-[#F2F4F7]">
            {payments.map((payment) => (
              <div key={payment.paymentId} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-[#101828]">
                    {payment.periodLabel}
                  </div>
                  <div className="text-xs text-[#667085] flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-semibold ${
                        payment.status === 'paid'
                          ? 'text-[#0F5132]'
                          : payment.status === 'rejected'
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {t.paymentStatuses[payment.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.paymentMethods[payment.method]}</span>
                    {payment.reference ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{payment.reference}</span>
                      </>
                    ) : null}
                  </div>
                  <div className="text-xs text-[#667085] tabular-nums">
                    {formatTimestamp(payment.createdAt, lang)}
                  </div>
                  {payment.note && (
                    <div className="text-xs text-[#475467]">{payment.note}</div>
                  )}
                </div>

                <div className="text-sm font-bold text-[#0F5132] tabular-nums shrink-0">
                  {formatEtb(payment.amountEtb, lang)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
