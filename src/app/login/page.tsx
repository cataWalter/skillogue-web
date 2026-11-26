'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSignIn } from '@clerk/nextjs/legacy';
import { authCopy } from '../../lib/app-copy';
import FormCard from '../../components/FormCard';
import Input from '../../components/Input';
import { Button } from '../../components/Button';
import Spinner from '../../components/Spinner';
import { getSafeRedirectPath } from '../../lib/auth-redirect';

const EMAIL_VERIFICATION_REQUIRED_FRAGMENT = 'Please verify your email before signing in';

const buildResendVerificationUrl = (email: string) => {
    const searchParams = new URLSearchParams({ email });

    return `/verify-email/resend?${searchParams.toString()}`;
};

const Login: React.FC = () => {
    const [loading, setLoading] = useState<boolean>(false);
    const [googleLoading, setGoogleLoading] = useState<boolean>(false);
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [emailError, setEmailError] = useState<string>('');
    const [passwordError, setPasswordError] = useState<string>('');
    const [formError, setFormError] = useState<string>('');
    const [isHydrated, setIsHydrated] = useState<boolean>(false);
    const { signIn } = useAuth();
    const { signIn: clerkSignIn } = useSignIn();
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawRedirect = searchParams.get('redirect');
    const destination = getSafeRedirectPath(rawRedirect);

    useEffect(() => {
        if (searchParams.get('error') === 'oauth') {
            const message = searchParams.get('message') ?? authCopy.login.unexpectedError;
            setFormError(message);
            toast.error(message, { id: 'oauth-error' });
        }
    }, [searchParams]);

    useEffect(() => {
        setIsHydrated(true);
    }, []);

    const formDisabled = loading || !isHydrated;

    const handleGoogleSignIn = async () => {
        setFormError('');
        setGoogleLoading(true);
        try {
            if (!clerkSignIn) {
                throw new Error(authCopy.login.unexpectedError);
            }
            await clerkSignIn.authenticateWithRedirect({
                strategy: 'oauth_google',
                redirectUrl: `${window.location.origin}/sso-callback`,
                redirectUrlComplete: destination,
            });
        } catch (err) {
            console.error('[Google OAuth] sign-in error:', err);
            const message = err instanceof Error && err.message ? err.message : authCopy.login.unexpectedError;
            setFormError(message);
            toast.error(message, { id: 'google-oauth-error' });
            setGoogleLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFormError('');
        const trimmedEmail = email.trim();

        if (!trimmedEmail || !password) {
            if (!trimmedEmail) setEmailError('Email is required.');
            if (!password) setPasswordError('Password is required.');
            toast.error(authCopy.login.emptyFieldsError, {
                id: 'login-error',
            });
            return;
        }

        try {
            setLoading(true);
            await signIn(trimmedEmail, password);
            router.push(destination);
        } catch (error: unknown) {
            console.error('Login error:', error);
            const message = error instanceof Error ? error.message : authCopy.login.unexpectedError;

            if (message.includes(EMAIL_VERIFICATION_REQUIRED_FRAGMENT)) {
                router.push(buildResendVerificationUrl(trimmedEmail));
                return;
            }

            setFormError(message);
            toast.error(message, {
                id: 'login-error',
                duration: 4000,
            });
        } finally {
            setLoading(false);
        }
    };

    const signUpHref = rawRedirect ? `/signup?redirect=${encodeURIComponent(rawRedirect)}` : '/signup';

    return (
        <FormCard title={authCopy.login.title} subtitle={authCopy.login.signInSubtitle}>
            {/* Google OAuth */}
            <Button
                type="button"
                variant="outline"
                fullWidth
                disabled={googleLoading || formDisabled}
                onClick={handleGoogleSignIn}
                className="mb-4 flex items-center justify-center gap-3"
            >
                {googleLoading ? (
                    <>
                        <Spinner className="h-5 w-5" />
                        {authCopy.login.signInWithGoogleLoading}
                    </>
                ) : (
                    <>
                        {/* Google "G" logo */}
                        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                            <path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 29.8 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" />
                            <path fill="#34A853" d="M6.3 14.7l7 5.1C15 16.1 19.2 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 16.3 2 9.7 7.4 6.3 14.7z" />
                            <path fill="#FBBC05" d="M24 46c5.6 0 10.6-1.9 14.5-5.1l-6.7-5.5C29.8 37 27 38 24 38c-5.8 0-10.7-3.1-11.8-7.5l-7 5.4C8.6 41.9 15.8 46 24 46z" />
                            <path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.6 2.7-2.3 5-4.8 6.5l6.7 5.5C42 36.8 45 31 45 24c0-1.3-.2-2.7-.5-4z" />
                        </svg>
                        {authCopy.login.signInWithGoogle}
                    </>
                )}
            </Button>

            <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-line/20" />
                <span className="text-xs font-medium uppercase tracking-wider text-faint">or</span>
                <div className="h-px flex-1 bg-line/20" />
            </div>

            {formError && (
                <div role="alert" className="mb-5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger-soft">
                    {formError}
                </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5" noValidate>
                <Input
                    id="email"
                    name="email"
                    type="email"
                    label={authCopy.login.email}
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError('');
                        if (formError) setFormError('');
                    }}
                    error={emailError}
                    placeholder={authCopy.login.emailPlaceholder}
                    autoComplete="email"
                    disabled={formDisabled}
                />

                <Input
                    id="password"
                    name="password"
                    type="password"
                    label={authCopy.login.password}
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                        if (formError) setFormError('');
                    }}
                    error={passwordError}
                    placeholder={authCopy.login.passwordPlaceholder}
                    autoComplete="current-password"
                    disabled={formDisabled}
                />

                <Button type="submit" disabled={formDisabled} fullWidth>
                    {loading ? (
                        <span className="flex items-center justify-center">
                            <Spinner className="-ml-1 mr-3 h-5 w-5 text-white" />
                            {authCopy.login.loading}
                        </span>
                    ) : (
                        <span className="flex items-center justify-center gap-2">
                            <LogIn size={20} />
                            {authCopy.login.signIn}
                        </span>
                    )}
                </Button>
            </form>

            <div className="mt-8 border-t border-line/20 pt-6 text-center">
                <p className="mb-4 text-sm text-faint">
                    {authCopy.login.footerPrefix}{' '}
                    <Link href={signUpHref} className="font-medium text-brand transition hover:text-brand-soft">
                        {authCopy.login.signUp}
                    </Link>
                </p>
                <Link href="/forgot-password" className="text-sm text-faint transition hover:text-muted">
                    {authCopy.login.forgotPassword}
                </Link>
            </div>
        </FormCard>
    );
};

export default Login;
