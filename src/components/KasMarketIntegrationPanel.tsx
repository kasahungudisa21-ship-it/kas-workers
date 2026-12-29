import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_EMAIL,
  db,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { Translations } from '../i18n';
import { clampText } from '../lib/format';
import { sanitizeHttpUrl } from '../lib/url';
import type { AppLanguage } from '../types';

interface KasMarketIntegrationPanelProps {
  t: Translations;
  lang: AppLanguage;
}

export function KasMarketIntegrationPanel({ t, lang }: KasMarketIntegrationPanelProps) {
  const { user, isAdmin, kasMarketSettings } = useAuth();
  const [parentAppName, setParentAppName] = useState('Kas Market');
  const [kasMarketUrl, setKasMarketUrl] = useState('');
  const [embedEnabled, setEmbedEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!kasMarketSettings) return;
    setParentAppName(kasMarketSettings.parentAppName || 'Kas Market');
    setKasMarketUrl(kasMarketSettings.kasMarketUrl || '');
    setEmbedEnabled(Boolean(kasMarketSettings.embedEnabled));
  }, [kasMarketSettings]);

  if (!isAdmin) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const safeSavedUrl = sanitizeHttpUrl(kasMarketSettings?.kasMarketUrl);

  const connectorSnippet = `import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const kasApp = getApps().length ? getApp() : initializeApp({
  projectId: '${FIREBASE_PROJECT_ID}',
  authDomain: '${FIREBASE_PROJECT_ID}.firebaseapp.com',
});

// Shared live Kas Workers database under ${FIREBASE_PROJECT_ID}
export const kasWorkersDb = getFirestore(kasApp, '${FIRESTORE_DATABASE_ID}');

// Collections:
// - workers (online/offline status & approved profiles)
// - workerRegistrations (Office submissions approved by Admin)
// - jobs (department assignments)
// - workLogs (submitted work logs & approvals)
// - payments (payouts & processing approvals)
// - officeNotices (bulletins & drafts)
// - officeStaff (authorized Office coordinators)
// - managers (authorized read-only Office Staff supervisors)
// - financeStaff (exclusive Finance Office money/payout tracking)
// - managerNotes (supervision directives to Office Staff)
// - appSettings/kasMarket (parent app URL link)`;

  const embedSnippet = `<iframe
  src="${origin}/?tab=admin&embedded=1"
  title="Kas Workers — Admin Control"
  style="width:100%;min-height:820px;border:0;border-radius:16px;"
  allow="clipboard-write"
></iframe>`;

  const deepLinks = [
    {
      label: lang === 'am' ? 'Admin መግቢያ (ቀጥታ ሊንክ)' : 'Admin Login (Direct)',
      url: `${origin}/?tab=admin`,
    },
    {
      label: lang === 'am' ? 'Admin — የቢሮ ሰራተኞች' : 'Admin — Office Staff Control',
      url: `${origin}/?tab=admin&section=office_staff`,
    },
    {
      label: lang === 'am' ? 'Admin — ሰራተኞች' : 'Admin — Field Workers Control',
      url: `${origin}/?tab=admin&section=workers`,
    },
    {
      label: lang === 'am' ? 'የፋይናንስ ቢሮ መግቢያ (Finance)' : 'Finance Office Login (Direct)',
      url: `${origin}/?tab=finance`,
    },
    {
      label: lang === 'am' ? 'የማናጀር መግቢያ (Manager)' : 'Manager Login (Direct)',
      url: `${origin}/?tab=manager`,
    },
    {
      label: lang === 'am' ? 'የቢሮ ሰራተኛ መግቢያ (Office)' : 'Office Staff Login (Direct)',
      url: `${origin}/?tab=office`,
    },
  ];

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    const rawUrl = kasMarketUrl.trim();
    if (rawUrl && !sanitizeHttpUrl(rawUrl)) {
      setFeedback({ kind: 'err', text: t.invalidUrlMsg });
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'appSettings', 'kasMarket'), {
        settingId: 'kasMarket',
        parentAppName: clampText(parentAppName.trim() || 'Kas Market', 60),
        kasMarketUrl: clampText(rawUrl ? sanitizeHttpUrl(rawUrl) : '', 300),
        embedEnabled,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setFeedback({ kind: 'ok', text: t.settingsSaved });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'appSettings/kasMarket');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF3] text-[#0F5132] flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#101828]">
                {t.kasMarketIntegrationTitle}
              </h3>
              <p className="text-xs text-[#667085] mt-0.5 leading-relaxed max-w-2xl">
                {t.kasMarketIntegrationDesc}
              </p>
            </div>
          </div>
          {safeSavedUrl && (
            <a
              href={safeSavedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>{t.openKasMarket}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 pt-2 border-t border-[#F2F4F7]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.parentAppNameLabel}
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={parentAppName}
                onChange={(e) => setParentAppName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                {t.kasMarketUrlLabel}
              </label>
              <input
                type="url"
                maxLength={300}
                value={kasMarketUrl}
                onChange={(e) => setKasMarketUrl(e.target.value)}
                placeholder="https://kasmarket.example.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D0D5DD] text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#344054] cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={embedEnabled}
              onChange={(e) => setEmbedEnabled(e.target.checked)}
              className="w-4 h-4 rounded border-[#D0D5DD] accent-[#0F5132]"
            />
            <span>{t.embedEnabledLabel}</span>
          </label>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-medium border ${
                feedback.kind === 'ok'
                  ? 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]'
                  : 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
            >
              {saving ? t.saving : t.save}
            </button>
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#101828]">{t.connectionDetailsTitle}</h3>
          <dl className="divide-y divide-[#F2F4F7] text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-[#667085] shrink-0">Project ID</dt>
              <dd className="font-mono font-medium text-[#101828] truncate">
                {FIREBASE_PROJECT_ID}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-[#667085] shrink-0">Database ID</dt>
              <dd className="font-mono font-medium text-[#101828] truncate">
                {FIRESTORE_DATABASE_ID}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <dt className="text-[#667085] shrink-0">Admin Email</dt>
              <dd className="font-mono font-medium text-[#101828] truncate">{ADMIN_EMAIL}</dd>
            </div>
          </dl>

          <div className="pt-2 border-t border-[#F2F4F7] space-y-2.5">
            <h4 className="text-xs font-semibold text-[#344054]">{t.deepLinksTitle}</h4>
            <div className="space-y-2">
              {deepLinks.map((item) => (
                <div
                  key={item.url}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F7F8] border border-[#E4E7EC]"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#344054]">{item.label}</div>
                    <div className="text-[11px] font-mono text-[#667085] truncate">{item.url}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(item.url, item.url)}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-white border border-[#E4E7EC] hover:bg-[#EAECF0] text-[#344054] flex items-center justify-center shrink-0"
                    aria-label={t.copySnippet}
                  >
                    {copiedKey === item.url ? (
                      <Check className="w-4 h-4 text-[#0F5132]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="lg:col-span-7 space-y-5">
          <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'የKas Market Admin ማገናኛ ኮድ (Firebase)' : 'Kas Market Firebase Connector'}
              </h3>
              <button
                type="button"
                onClick={() => void copyText('snippet', connectorSnippet)}
                className="min-h-[36px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedKey === 'snippet' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.copySnippet}</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-5 bg-[#0F172A] text-[#E2E8F0] text-xs font-mono leading-relaxed overflow-x-auto">
              <code>{connectorSnippet}</code>
            </pre>
          </section>

          <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#101828]">
                {lang === 'am' ? 'በKas Market Admin ውስጥ መክፈቻ (iframe)' : 'Kas Market Admin Embed Code'}
              </h3>
              <button
                type="button"
                onClick={() => void copyText('embed', embedSnippet)}
                className="min-h-[36px] px-3 rounded-lg border border-[#D0D5DD] hover:bg-[#F6F7F8] text-xs font-medium text-[#101828] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedKey === 'embed' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.copySnippet}</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-5 bg-[#0F172A] text-[#E2E8F0] text-xs font-mono leading-relaxed overflow-x-auto">
              <code>{embedSnippet}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
