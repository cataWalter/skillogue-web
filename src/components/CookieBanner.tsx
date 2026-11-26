'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { componentCopy } from '../lib/app-copy';

const CookieBanner: React.FC = () => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        try {
            const dismissed = localStorage.getItem('cookie-notice-dismissed') || localStorage.getItem('cookie-consent');
            setIsVisible(!dismissed);
        } catch {
            setIsVisible(true);
        }
    }, []);

    const dismissNotice = () => {
        setIsVisible(false);
        try {
            localStorage.setItem('cookie-notice-dismissed', 'true');
        } catch {
            return;
        }
    };

    if (!isVisible) return null;

    return (
        <aside aria-label="Cookie notice" className="fixed bottom-0 left-0 right-0 bg-surface border-t border-line/30 p-4 z-50 shadow-lg shadow-black/10 animate-slide-up">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-muted text-sm flex-grow">
                    <p>
                        {componentCopy.cookieBanner.textBeforeLink}{' '}
                        <Link href="/cookies" className="text-brand underline underline-offset-2 hover:text-brand-soft">{componentCopy.cookieBanner.cookiePolicyLink}</Link>
                        {componentCopy.cookieBanner.textAfterLink}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={dismissNotice}
                        className="px-4 py-2 bg-brand-start hover:bg-brand-start-hover text-white rounded-lg text-sm font-medium transition"
                    >
                        {componentCopy.cookieBanner.acknowledge}
                    </button>
                    <button
                        type="button"
                        onClick={dismissNotice}
                        className="p-2 text-faint hover:text-foreground transition"
                        aria-label={componentCopy.cookieBanner.closeAriaLabel}
                    >
                        <X size={20} />
                    </button>
                </div>
            </div>
        </aside>
    );
};

export default CookieBanner;
