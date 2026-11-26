'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSignUp } from '@clerk/nextjs/legacy';
import { AlertCircle, CheckCircle, Loader2, RefreshCw } from 'lucide-react';
import { authCopy } from '../../lib/app-copy';
import Input from '../../components/Input';
import { Button } from '../../components/Button';

const PENDING_VERIFY_EMAIL_KEY = 'skillogue:pending-verify-email';

const extractErrorMessage = (error: unknown, fallback: string) => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'errors' in error &&
    Array.isArray((error as { errors: Array<{ longMessage?: string; message?: string }> }).errors)
  ) {
    const first = (error as { errors: Array<{ longMessage?: string; message?: string }> }).errors[0];
    if (first?.longMessage || first?.message) {
      return first.longMessage || first.message || fallback;
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
};

const VerifyEmailPage = () => {
  const router = useRouter();
  const { signUp, setActive, isLoaded } = useSignUp();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    const fromClerk = signUp?.emailAddress ?? '';
    if (fromClerk) {
      setPendingEmail(fromClerk);
      return;
    }
    try {
      const stored = window.sessionStorage.getItem(PENDING_VERIFY_EMAIL_KEY);
      if (stored) setPendingEmail(stored);
    } catch {
      // Ignore storage errors
    }
  }, [signUp?.emailAddress]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => setCooldownSeconds((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isLoaded || !signUp) return;

    setStatus('loading');
    setResendNotice('');
    try {
      const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });
      if (result.status === 'complete') {
        if (result.createdSessionId) {
          await setActive?.({ session: result.createdSessionId });
        }
        try {
          window.sessionStorage.removeItem(PENDING_VERIFY_EMAIL_KEY);
        } catch {
          // Ignore storage errors
        }
        setStatus('success');
        setMessage(authCopy.verifyEmail.successMessage);
        setTimeout(() => router.push('/dashboard'), 1200);
      } else {
        setStatus('error');
        setMessage(authCopy.verifyEmail.failure);
      }
    } catch (error) {
      setStatus('error');
      setMessage(extractErrorMessage(error, authCopy.verifyEmail.failure));
    }
  };

  const handleResendCode = async () => {
    if (!isLoaded || !signUp || resending || cooldownSeconds > 0) return;
    setResending(true);
    setResendNotice('');
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setResendNotice('A new verification code has been sent to your email.');
      setCooldownSeconds(30);
    } catch (error) {
      setStatus('error');
      setMessage(extractErrorMessage(error, authCopy.resendVerification.failure));
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="editorial-shell flex flex-grow items-center justify-center py-12 sm:py-16">
      <div className="glass-panel w-full max-w-md rounded-[2rem] p-8 text-center sm:p-10">
        {status === 'loading' && (
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-brand/20 mb-4 shadow-glass-sm">
            <Loader2 className="w-8 h-8 text-brand-soft animate-spin" />
          </div>
        )}
        {status === 'success' && (
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-approval/20 mb-4 shadow-glass-sm">
            <CheckCircle className="w-8 h-8 text-approval" />
          </div>
        )}
        {status === 'error' && (
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-danger/20 mb-4 shadow-glass-sm">
            <AlertCircle className="w-8 h-8 text-danger" />
          </div>
        )}

        <h1 className="text-2xl font-bold text-foreground mb-3">{authCopy.verifyEmail.title}</h1>
        {pendingEmail && status !== 'success' && (
          <p className="mb-2 text-sm font-medium text-brand-soft">{pendingEmail}</p>
        )}

        {status === 'idle' || status === 'error' ? (
          <>
            <p className="text-muted mb-6">
              {status === 'error' ? message : 'Enter the 6-digit verification code sent to your inbox.'}
            </p>
            {resendNotice && (
              <p className="mb-4 rounded-xl border border-approval/30 bg-approval/10 px-3 py-2 text-sm text-approval-soft">
                {resendNotice}
              </p>
            )}
            <form onSubmit={handleVerify} className="space-y-4 text-left">
              <Input
                id="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                label="Verification Code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter 6-digit code"
                required
              />
              <Button type="submit" fullWidth>
                Verify Email
              </Button>
            </form>
            <button
              type="button"
              onClick={() => void handleResendCode()}
              disabled={resending || cooldownSeconds > 0 || !isLoaded || !signUp}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand transition hover:text-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={14} className={resending ? 'animate-spin' : ''} aria-hidden="true" />
              {cooldownSeconds > 0
                ? `Resend code in ${cooldownSeconds}s`
                : resending
                  ? 'Sending code...'
                  : 'Resend verification code'}
            </button>
          </>
        ) : (
          <p className="text-muted mb-6">{message || authCopy.verifyEmail.loadingMessage}</p>
        )}

        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-brand-start to-brand-end px-5 py-3 text-white shadow-glass-sm transition-all duration-300 hover:-translate-y-0.5 hover:from-brand-start-hover hover:to-brand-end-hover hover:shadow-glass-md"
          >
            {authCopy.verifyEmail.backToLogin}
          </Link>
          <Link
            href="/signup"
            className="glass-surface inline-flex items-center justify-center rounded-xl px-5 py-3 text-muted transition-all duration-300 hover:-translate-y-0.5"
          >
            {authCopy.verifyEmail.backToSignUp}
          </Link>
        </div>
      </div>
    </main>
  );
};

export default VerifyEmailPage;
