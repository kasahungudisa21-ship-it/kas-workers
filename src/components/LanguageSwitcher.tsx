import { Globe } from 'lucide-react';
import type { AppLanguage } from '../types';

interface LanguageSwitcherProps {
  lang: AppLanguage;
  onChangeLang: (next: AppLanguage) => void;
  compact?: boolean;
  fullWidth?: boolean;
}

export function LanguageSwitcher({
  lang,
  onChangeLang,
  compact = false,
  fullWidth = false,
}: LanguageSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Language / ቋንቋ"
      className={`inline-flex items-center p-0.5 rounded-xl bg-[#F2F4F7] border border-[#E4E7EC] shrink-0 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {!compact && (
        <Globe className="w-3.5 h-3.5 text-[#667085] ml-2 mr-1 shrink-0" aria-hidden="true" />
      )}
      <button
        type="button"
        onClick={() => onChangeLang('am')}
        aria-pressed={lang === 'am'}
        className={`${fullWidth ? 'flex-1' : ''} ${
          compact ? 'min-h-[32px] px-2 text-[11px]' : 'min-h-[34px] px-2.5 text-xs'
        } rounded-lg font-medium transition-colors whitespace-nowrap ${
          lang === 'am'
            ? 'bg-white text-[#101828] shadow-sm'
            : 'text-[#667085] hover:text-[#101828]'
        }`}
      >
        {compact ? 'አማ' : 'አማርኛ'}
      </button>
      <button
        type="button"
        onClick={() => onChangeLang('en')}
        aria-pressed={lang === 'en'}
        className={`${fullWidth ? 'flex-1' : ''} ${
          compact ? 'min-h-[32px] px-2 text-[11px]' : 'min-h-[34px] px-2.5 text-xs'
        } rounded-lg font-medium transition-colors whitespace-nowrap ${
          lang === 'en'
            ? 'bg-white text-[#101828] shadow-sm'
            : 'text-[#667085] hover:text-[#101828]'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>
    </div>
  );
}
