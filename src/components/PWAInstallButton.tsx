import { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AppLanguage } from '../types';

interface PWAInstallButtonProps {
  lang: AppLanguage;
  variant?: 'header' | 'sidebar' | 'compact' | 'login';
}

export function PWAInstallButton({ lang, variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label = lang === 'am' ? 'አፕ ጫን' : 'Install App';
  const fullLabel = lang === 'am' ? 'አፑን ስልክ/ኮምፒውተር ላይ ጫን' : 'Install Kas Workers App';

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full min-h-[40px] px-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap'
      : variant === 'compact'
        ? 'min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-[#E9F5EE] hover:bg-[#D1FAE5] text-[#0F5132] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
        : variant === 'login'
          ? 'w-full min-h-[42px] px-4 rounded-xl border border-[#0F5132]/25 bg-[#E9F5EE] hover:bg-[#D1FAE5] text-[#0F5132] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap'
          : 'min-h-[38px] px-3 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label={fullLabel}
        title={fullLabel}
        className={buttonClasses}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className={variant === 'compact' ? 'hidden sm:inline' : ''}>
          {variant === 'login' ? fullLabel : label}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E4E7EC] p-6 space-y-5 text-[#101828]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#0F5132] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="pwa-install-title" className="text-base font-semibold leading-snug">
                    {lang === 'am' ? 'Kas Workers አፑን ጫን' : 'Install Kas Workers App'}
                  </h3>
                  <p className="text-xs text-[#667085] mt-0.5">
                    {lang === 'am'
                      ? 'ከPlay Store / App Store ውጭ በቀጥታ ስልክዎ ወይም ኮምፒውተርዎ ላይ ይጫናል'
                      : 'Install directly onto your phone or computer home screen'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={lang === 'am' ? 'ዝጋ' : 'Close'}
                className="min-h-[36px] min-w-[36px] rounded-lg text-[#667085] hover:bg-[#F2F4F7] inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed space-y-2">
                <p>
                  {lang === 'am'
                    ? 'አፑን አሁኑኑ ለመጫን በቅድሚያ ከታች ያለውን ሊንክ ቀድተው በChrome ወይም Safari ብቻውን ይክፈቱት።'
                    : 'To install the app right away, copy the link below and open it directly in Chrome or Safari (outside the preview frame).'}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="min-h-[36px] px-3 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-medium inline-flex items-center gap-1.5"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>{lang === 'am' ? 'ሊንኩ ተቀድቷል' : 'Link copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{lang === 'am' ? 'የአፑን ሊንክ ቅዳ' : 'Copy app link'}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="space-y-3 text-sm text-[#344054]">
              {isIOS ? (
                <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E4E7EC] space-y-2">
                  <div className="text-xs font-semibold text-[#101828] flex items-center gap-1.5">
                    <Share className="w-4 h-4 text-[#0F5132]" />
                    <span>{lang === 'am' ? 'iPhone / iPad (Safari)' : 'iPhone / iPad (Safari)'}</span>
                  </div>
                  <ol className="text-xs text-[#475467] space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>
                      {lang === 'am'
                        ? 'በSafari ታችኛው አሞሌ ላይ ያለውን Share (አጋራ) ምልክት ይጫኑ።'
                        : 'Tap the Share button in the Safari toolbar.'}
                    </li>
                    <li>
                      {lang === 'am'
                        ? 'ወደ ታች ዝቅ አድርገው «Add to Home Screen» የሚለውን ይምረጡ።'
                        : 'Scroll down and tap "Add to Home Screen".'}
                    </li>
                    <li>
                      {lang === 'am'
                        ? 'ከላይ በቀኝ «Add» ይጫኑ — አፑ ስልክዎ ላይ ይቀመጣል።'
                        : 'Tap "Add" — Kas Workers will appear on your home screen.'}
                    </li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E4E7EC] space-y-1.5">
                    <div className="text-xs font-semibold text-[#101828]">
                      {lang === 'am'
                        ? 'Android (Chrome) ወይም ኮምፒውተር (Chrome / Edge)'
                        : 'Android (Chrome) or Desktop (Chrome / Edge)'}
                    </div>
                    <ol className="text-xs text-[#475467] space-y-1 list-decimal list-inside leading-relaxed">
                      <li>
                        {lang === 'am'
                          ? 'በብራውዘሩ አናት በቀኝ ያለውን ⋮ (Menu) ወይም የInstall ምልክት ይጫኑ።'
                          : 'Open the browser menu (⋮) or click the Install icon in the address bar.'}
                      </li>
                      <li>
                        {lang === 'am'
                          ? '«Install app» ወይም «Add to Home screen» የሚለውን ይምረጡ።'
                          : 'Choose "Install app" or "Add to Home screen".'}
                      </li>
                    </ol>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E4E7EC] space-y-1.5">
                    <div className="text-xs font-semibold text-[#101828]">
                      {lang === 'am' ? 'iPhone / iPad (Safari)' : 'iPhone / iPad (Safari)'}
                    </div>
                    <p className="text-xs text-[#475467] leading-relaxed">
                      {lang === 'am'
                        ? 'Share ምልክቱን ይጫኑ፣ ከዚያ «Add to Home Screen» → «Add» ይምረጡ።'
                        : 'Tap Share, then choose "Add to Home Screen" → "Add".'}
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] text-white text-sm font-medium transition-colors"
            >
              {lang === 'am' ? 'እሺ፣ ተረዳሁ' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
