'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '../hooks/useAuth';
import { isAdminEmail } from '../lib/admin';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, User, Settings, LogOut, Heart, MessageCircle, Bell, Search, ShieldAlert } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { componentCopy } from '../lib/app-copy';
import ThemeToggle from './ThemeToggle';
import { useNotifications } from '../context/NotificationContext';

const Navbar = () => {
  const { user, signOut, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const firstFocusable = mobileMenuRef.current?.querySelector<HTMLElement>('a, button');
    firstFocusable?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const isActive = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    router.replace('/');
    router.refresh();
  };

  const { unreadCount, notifications } = useNotifications();
  const unreadMessagesCount = (notifications ?? []).filter((n) => !n.read && n.type === 'new_message').length;

  const navItems = user ? [
    { href: '/search', icon: Search, label: componentCopy.navbar.search },
    { href: '/favorites', icon: Heart, label: componentCopy.navbar.favorites },
    { href: '/messages', icon: MessageCircle, label: componentCopy.navbar.messages, badge: unreadMessagesCount },
    { href: '/notifications', icon: Bell, label: componentCopy.navbar.notifications, badge: unreadCount, iconOnly: true },
    { href: '/profile', icon: User, label: componentCopy.navbar.profile, iconOnly: true },
    { href: '/settings', icon: Settings, label: componentCopy.navbar.settings, iconOnly: true },
    ...(isAdminEmail(user.email) ? [{ href: '/admin', icon: ShieldAlert, label: 'Admin', iconOnly: true }] : []),
  ] : [];

  return (
    <nav className="bg-[var(--glass-bg)] border-[var(--glass-border)] backdrop-blur-glass border-b sticky top-0 z-50 transition-colors duration-300">
      <div className="px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link
            href={user ? '/dashboard' : '/'}
            aria-label="Skillogue — home"
          >
            {/* Wordmark on wider screens, icon-only mark on small screens */}
            <Image
              src="/logo-wordmark.svg"
              alt="Skillogue"
              width={140}
              height={35}
              className="hidden sm:block h-8 w-auto"
              priority
            />
            <Image
              src="/logo.svg"
              alt="Skillogue"
              width={32}
              height={35}
              className="sm:hidden h-8 w-auto"
              priority
            />
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop Navigation */}
            {!loading && user && (
              <div className="hidden lg:flex items-center space-x-4">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.iconOnly ? item.label : undefined}
                    aria-label={item.iconOnly ? item.label : undefined}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    className={`flex items-center gap-2 rounded-lg transition ${'iconOnly' in item && item.iconOnly ? 'px-2 py-2' : 'px-3 py-2'} ${isActive(item.href)
                      ? 'bg-surface-secondary text-foreground'
                      : 'text-faint hover:text-foreground hover:bg-surface-secondary'
                      }`}
                  >
                    <span className="relative">
                      <item.icon size={18} aria-hidden="true" />
                      {'badge' in item && item.badge !== undefined && item.badge > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-4 w-4 bg-danger justify-center items-center text-xs text-white">{item.badge}</span>
                        </span>
                      )}
                    </span>
                    {'iconOnly' in item && item.iconOnly ? null : <span className="text-sm">{item.label}</span>}
                  </Link>
                ))}
                <button
                  onClick={() => void handleSignOut()}
                  className="flex items-center gap-2 px-3 py-2 text-faint hover:text-foreground hover:bg-surface-secondary rounded-lg transition"
                >
                  <LogOut size={18} />
                  <span className="text-sm">{componentCopy.navbar.signOut}</span>
                </button>
              </div>
            )}

            {!loading && !user && (
              <div className="hidden lg:flex items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-foreground hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {componentCopy.navbar.logIn}
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-10 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {componentCopy.navbar.signUp}
                </Link>
              </div>
            )}

            <ThemeToggle />

            {/* Mobile menu button */}
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? componentCopy.navbar.closeNavigationMenu : componentCopy.navbar.openNavigationMenu}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              className="lg:hidden p-2 text-faint hover:text-foreground"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div id="mobile-navigation" ref={mobileMenuRef} className="max-h-[calc(100dvh-4rem)] overflow-y-auto bg-surface border-b border-line/30 lg:hidden">
          <div className="px-4 py-2 space-y-1">
            {loading ? null : user ? (
              <>
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg transition ${isActive(item.href)
                      ? 'bg-surface-secondary text-foreground'
                      : 'text-faint hover:text-foreground hover:bg-surface-secondary'
                      }`}
                  >
                    <span className="relative">
                      <item.icon size={18} aria-hidden="true" />
                      {'badge' in item && item.badge !== undefined && item.badge > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-4 w-4 bg-danger justify-center items-center text-xs text-white">{item.badge}</span>
                        </span>
                      )}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                ))}
                <button
                  onClick={() => void handleSignOut()}
                  className="flex items-center gap-3 w-full px-3 py-3 text-faint hover:text-foreground hover:bg-surface-secondary rounded-lg transition"
                >
                  <LogOut size={18} />
                  <span>{componentCopy.navbar.signOut}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 text-faint hover:text-foreground hover:bg-surface-secondary rounded-lg transition"
                >
                  {componentCopy.navbar.signIn}
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 text-brand hover:text-brand-soft hover:bg-surface-secondary rounded-lg transition"
                >
                  {componentCopy.navbar.signUp}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
