import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FIELD_LIMITS, type AppLanguage } from '../types';

const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface EmailVerificationFieldProps {
  lang: AppLanguage;
  label?: string;
  email: string;
  onEmailChange: (nextEmail: string) => void;
  recipientName: string;
  verifiedEmail: string;
  proofToken: string;
  onVerified: (email: string, proofToken: string) => void;
  onReset: () => void;
  accentClass?: string;
  compact?: boolean;
  placeholder?: string;
}

interface StatusResponse {
  configured?: boolean;
  provider?: 'resend' | 'smtp' | 'none';
}

interface ApiErrorResponse {
  error?: string;
  waitSec?: number;
  remainingAttempts?: number;
}

export async function checkEmailVerificationProof(
  idToken: string,
  email: string,
  proofToken: string
): Promise<boolean> {
  if (!idToken || !email || !proofToken) return false;
  try {
    const res = await fetch('/api/email-verification/check-proof', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        proofToken,
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { valid?: boolean };
    return data.valid === true;
  } catch {
    return false;
  }
}

export function EmailVerificationField({
  lang,
  label,
  email,
  onEmailChange,
  recipientName,
  verifiedEmail,
  proofToken,
  onVerified,
  onReset,
  accentClass = 'bg-[#1E293B] hover:bg-[#0F172A]',
  compact = false,
  placeholder = 'worker@gmail.com',
}: EmailVerificationFieldProps) {
  const { user } = useAuth();
  const [providerReady, setProviderReady] = useState<boolean | null>(null);
  const [codeSentTo, setCodeSentTo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const isVerified =
    Boolean(proofToken) && Boolean(verifiedEmail) && verifiedEmail === normalizedEmail;
  const emailLooksValid = EMAIL_FORMAT_RE.test(normalizedEmail);
  const showCodeBox = !isVerified && codeSentTo === normalizedEmail && normalizedEmail.length > 0;

  // Check whether an email delivery provider is configured on the server
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/email-verification/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) {
          if (!cancelled) setProviderReady(false);
          return;
        }
        const data = (await res.json()) as StatusResponse;
        if (!cancelled) setProviderReady(Boolean(data.configured));
      } catch {
        if (!cancelled) setProviderReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Countdown timer for resending a new verification code
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  function mapServerError(data: ApiErrorResponse): string {
    switch (data.error) {
      case 'INVALID_EMAIL':
        return lang === 'am'
          ? 'ትክክለኛ የኢሜይል አድራሻ ያስገቡ።'
          : 'Please enter a valid email address.';
      case 'EMAIL_PROVIDER_NOT_CONFIGURED':
        return lang === 'am'
          ? 'የኢሜይል መላኪያ አገልግሎት ገና አልተዘጋጀም። አስተዳዳሪው በ Settings → Secrets ውስጥ RESEND_API_KEY ወይም SMTP_HOST/SMTP_USER/SMTP_PASS ማስገባት አለበት።'
          : 'Email delivery is not configured yet. Configure RESEND_API_KEY or SMTP credentials in Settings → Secrets.';
      case 'COOLDOWN':
        return lang === 'am'
          ? `እባክዎ አዲስ ኮድ ከመላክዎ በፊት ${data.waitSec ?? 60} ሰከንድ ይጠብቁ።`
          : `Please wait ${data.waitSec ?? 60} seconds before requesting a new code.`;
      case 'EMAIL_RATE_LIMIT':
        return lang === 'am'
          ? 'ለዚህ ኢሜይል በአንድ ሰዓት ውስጥ ከፍተኛ የኮድ መላኪያ ገደብ ተደርሷል።'
          : 'Hourly code limit reached for this email address. Please try again later.';
      case 'USER_RATE_LIMIT':
        return lang === 'am'
          ? 'በአንድ ሰዓት ውስጥ ብዙ ኮዶች ተልከዋል። እባክዎ ቆይተው ይሞክሩ።'
          : 'Too many verification codes sent this hour. Please try again later.';
      case 'EMAIL_SEND_FAILED':
        return lang === 'am'
          ? 'ኮዱን ወደ ኢሜይሉ መላክ አልተቻለም። የኢሜይል ቅንብሩን ወይም አድራሻውን ያረጋግጡ።'
          : 'Failed to send verification email. Check provider settings and email address.';
      case 'INVALID_CODE_FORMAT':
        return lang === 'am'
          ? 'ባለ 6 አሃዝ ቁጥር ኮድ ብቻ ያስገቡ።'
          : 'Enter the 6-digit numeric verification code.';
      case 'NO_ACTIVE_CODE':
        return lang === 'am'
          ? 'የነቃ ኮድ የለም። እባክዎ መጀመሪያ ኮድ ይላኩ።'
          : 'No active code found. Please send a verification code first.';
      case 'CODE_EXPIRED':
        return lang === 'am'
          ? 'የኮዱ ጊዜ አብቅቷል። እባክዎ አዲስ ኮድ ይላኩ።'
          : 'This verification code has expired. Please request a new one.';
      case 'TOO_MANY_ATTEMPTS':
        return lang === 'am'
          ? 'ብዙ የተሳሳቱ ሙከራዎች ስለተደረጉ ኮዱ ተሰርዟል። አዲስ ኮድ ይላኩ።'
          : 'Too many incorrect attempts. This code was invalidated — request a new code.';
      case 'INVALID_CODE':
        return lang === 'am'
          ? `ኮዱ ትክክል አይደለም። የቀሩ ሙከራዎች፦ ${data.remainingAttempts ?? 0}`
          : `Incorrect verification code. Remaining attempts: ${data.remainingAttempts ?? 0}`;
      default:
        return lang === 'am'
          ? 'ማረጋገጥ አልተቻለም። እባክዎ እንደገና ይሞክሩ።'
          : 'Verification failed. Please try again.';
    }
  }

  async function handleSendCode() {
    if (!user || !emailLooksValid || sending || cooldown > 0) return;
    setSending(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/email-verification/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          name: recipientName.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiErrorResponse & {
        sent?: boolean;
        cooldownSec?: number;
      };
      if (!res.ok) {
        if (data.error === 'COOLDOWN' && data.waitSec) {
          setCooldown(data.waitSec);
        }
        if (data.error === 'EMAIL_PROVIDER_NOT_CONFIGURED') {
          setProviderReady(false);
        }
        setErrorMsg(mapServerError(data));
        return;
      }
      setProviderReady(true);
      setCodeSentTo(normalizedEmail);
      setOtpCode('');
      setCooldown(data.cooldownSec ?? 60);
      setInfoMsg(
        lang === 'am'
          ? `ባለ 6 አሃዝ ማረጋገጫ ኮድ ወደ ${normalizedEmail} ተልኳል። (ከ10 ደቂቃ በኋላ ያበቃል)`
          : `A 6-digit verification code was sent to ${normalizedEmail}. Expires in 10 minutes.`
      );
    } catch {
      setErrorMsg(
        lang === 'am'
          ? 'ከሰርቨሩ ጋር መገናኘት አልተቻለም። እባክዎ እንደገና ይሞክሩ።'
          : 'Could not reach the verification server. Please try again.'
      );
    } finally {
      setSending(false);
    }
  }

  async function handleVerifyCode() {
    if (!user || otpCode.length !== 6 || verifying) return;
    setVerifying(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/email-verification/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          code: otpCode,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiErrorResponse & {
        verified?: boolean;
        email?: string;
        proofToken?: string;
      };
      if (!res.ok || !data.verified || !data.proofToken) {
        if (data.error === 'TOO_MANY_ATTEMPTS' || data.error === 'CODE_EXPIRED') {
          setCodeSentTo('');
          setOtpCode('');
        }
        setErrorMsg(mapServerError(data));
        return;
      }
      setOtpCode('');
      setInfoMsg(null);
      onVerified(data.email || normalizedEmail, data.proofToken);
    } catch {
      setErrorMsg(
        lang === 'am'
          ? 'ማረጋገጫውን ማጠናቀቅ አልተቻለም።'
          : 'Could not verify the code right now.'
      );
    } finally {
      setVerifying(false);
    }
  }

  function handleChangeEmail() {
    setCodeSentTo('');
    setOtpCode('');
    setCooldown(0);
    setErrorMsg(null);
    setInfoMsg(null);
    onReset();
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-medium text-[#344054]">
          {label}
        </label>
      )}

      {isVerified ? (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#ABEFC6] bg-[#ECFDF3]">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#0F5132] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#064E3B] truncate">{normalizedEmail}</div>
              <div className="text-[11px] font-medium text-[#0F5132]">
                {lang === 'am' ? 'ኢሜይሉ በኮድ ተረጋግጧል' : 'Email verified by code'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleChangeEmail}
            className="min-h-[34px] px-2.5 rounded-lg border border-[#ABEFC6] bg-white hover:bg-[#F6F7F8] text-[11px] font-semibold text-[#064E3B] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            {lang === 'am' ? 'ቀይር' : 'Change'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Mail className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              required
              maxLength={FIELD_LIMITS.email}
              value={email}
              onChange={(e) => {
                onEmailChange(e.target.value);
                setErrorMsg(null);
                setInfoMsg(null);
                if (codeSentTo && e.target.value.trim().toLowerCase() !== codeSentTo) {
                  setCodeSentTo('');
                  setOtpCode('');
                }
                if (verifiedEmail && e.target.value.trim().toLowerCase() !== verifiedEmail) {
                  onReset();
                }
              }}
              placeholder={placeholder}
              className={`w-full ${compact ? 'min-h-[42px]' : 'min-h-[44px]'} pl-9 pr-3 rounded-xl border border-[#D0D5DD] text-sm`}
            />
          </div>
          <button
            type="button"
            onClick={() => void handleSendCode()}
            disabled={!emailLooksValid || sending || cooldown > 0 || providerReady === false}
            className={`${compact ? 'min-h-[42px]' : 'min-h-[44px]'} px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 shrink-0 ${accentClass}`}
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            {cooldown > 0
              ? lang === 'am'
                ? `ድጋሚ ላክ (${cooldown}s)`
                : `Resend (${cooldown}s)`
              : codeSentTo === normalizedEmail
                ? lang === 'am'
                  ? 'ኮድ ድጋሚ ላክ'
                  : 'Resend code'
                : lang === 'am'
                  ? 'ኮድ ላክ'
                  : 'Send code'}
          </button>
        </div>
      )}

      {showCodeBox && (
        <div className="p-3 rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] space-y-2">
          <div className="text-[11px] font-medium text-[#344054]">
            {lang === 'am'
              ? 'ወደ ኢሜይሉ የተላከውን ባለ 6 አሃዝ ኮድ ያስገቡ'
              : 'Enter the 6-digit code sent to the email'}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                setOtpCode(digits);
                setErrorMsg(null);
              }}
              placeholder="000000"
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D0D5DD] bg-white text-center font-mono text-base font-semibold tracking-[0.35em] text-[#101828]"
            />
            <button
              type="button"
              onClick={() => void handleVerifyCode()}
              disabled={otpCode.length !== 6 || verifying}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {verifying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {lang === 'am' ? 'ኮዱን አረጋግጥ' : 'Verify code'}
            </button>
          </div>
        </div>
      )}

      {providerReady === false && !isVerified && !errorMsg && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-[11px] text-amber-900 leading-relaxed">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
          <span>
            {lang === 'am'
              ? 'ማረጋገጫ ኮድ ለመላክ በ Settings → Secrets ውስጥ RESEND_API_KEY እና EMAIL_FROM (ወይም SMTP_HOST፣ SMTP_USER፣ SMTP_PASS፣ EMAIL_FROM) ያስገቡ።'
              : 'To send live verification codes, configure RESEND_API_KEY and EMAIL_FROM (or SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM) in Settings → Secrets.'}
          </span>
        </div>
      )}

      {infoMsg && !isVerified && (
        <div className="text-[11px] font-medium text-[#0F5132]">{infoMsg}</div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-1.5 text-[11px] font-medium text-[#B91C1C]">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
