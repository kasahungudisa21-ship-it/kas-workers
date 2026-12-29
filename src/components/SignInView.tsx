import { Banknote, ClipboardList, Eye, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Translations } from '../i18n';
import type { AppLanguage } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';

interface SignInViewProps {
  t: Translations;
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
}

export function SignInView({ t, lang, onChangeLang }: SignInViewProps) {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col">
      <header className="h-14 px-4 sm:px-8 flex items-center justify-between border-b border-[#E4E7EC] bg-white">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-xs font-medium text-[#667085]">{t.partOfKasMarket}</span>
          <span className="text-[#D0D5DD]" aria-hidden="true">/</span>
          <span className="text-base font-bold tracking-tight text-[#101828]">
            {t.appName}
          </span>
        </div>
        <LanguageSwitcher lang={lang} onChangeLang={onChangeLang} />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="md:col-span-6 p-6 sm:p-10 bg-[#0F5132] text-white flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 tracking-wide">
                <Lock className="w-3.5 h-3.5" />
                <span>{t.restrictedBadge}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
                {t.appName}
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                {t.tagline}
              </p>
            </div>

            <div className="space-y-4 border-t border-white/15 pt-6">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-white/85 shrink-0 mt-0.5" />
                <div className="text-sm text-white/90">
                  {lang === 'am'
                    ? 'የKas Market Admin ሙሉ መቆጣጠሪያ እና ማጽደቂያ'
                    : 'Full Kas Market Admin approvals & access control'}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Eye className="w-5 h-5 text-white/85 shrink-0 mt-0.5" />
                <div className="text-sm text-white/90">
                  {lang === 'am'
                    ? 'የማናጀር የቢሮ ሰራተኞች መቆጣጠሪያ እና መመሪያ መላኪያ'
                    : 'Manager desk to monitor Office Staff and send directives'}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ClipboardList className="w-5 h-5 text-white/85 shrink-0 mt-0.5" />
                <div className="text-sm text-white/90">
                  {lang === 'am'
                    ? 'ፈቃድ ለተሰጣቸው የቢሮ ሰራተኞች ብቻ የተገደበ ዳሽቦርድ'
                    : 'Office Desk restricted strictly to authorized staff'}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Banknote className="w-5 h-5 text-white/85 shrink-0 mt-0.5" />
                <div className="text-sm text-white/90">
                  {lang === 'am'
                    ? 'የገንዘብ መጠን እና ክፍያ መከታተል ለፋይናንስ ቢሮ ብቻ የተገደበ'
                    : 'Money amounts & payouts restricted exclusively to Finance Office'}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-white/85 shrink-0 mt-0.5" />
                <div className="text-sm text-white/90">
                  {lang === 'am'
                    ? 'ለህዝብ እና ፈቃድ ለሌላቸው መለያዎች አይታይም'
                    : 'Not visible to public or unauthorized accounts'}
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6 p-6 sm:p-10 flex flex-col justify-center gap-6">
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[#101828]">
                {t.signInTitle}
              </h2>
              <p className="text-sm text-[#475467] leading-relaxed">
                {t.signInSubtitle}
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
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors active:scale-[0.99]"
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
                {signingIn ? t.signingIn : t.signInWithGoogle}
              </span>
            </button>

            <p className="text-xs text-[#667085] leading-relaxed">
              {t.authOnlyNotice}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
