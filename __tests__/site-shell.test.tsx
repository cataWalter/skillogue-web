import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import CookieBanner from '../src/components/CookieBanner';
import NotFound from '../src/app/not-found';
import ErrorPage from '../src/components/ErrorPage';
import Footer from '../src/components/Footer';

describe('shared site shell', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it('explains browser storage and remembers dismissal without claiming consent', () => {
    const { unmount } = render(<CookieBanner />);

    expect(screen.getByRole('complementary', { name: 'Cookie notice' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cookie Policy' })).toHaveAttribute('href', '/cookies');
    expect(screen.queryByText(/by continuing.*agree/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(localStorage.getItem('cookie-notice-dismissed')).toBe('true');
    expect(screen.queryByRole('complementary', { name: 'Cookie notice' })).not.toBeInTheDocument();

    unmount();
    render(<CookieBanner />);
    expect(screen.queryByRole('complementary', { name: 'Cookie notice' })).not.toBeInTheDocument();
  });

  it('dismisses the notice for this page even when browser storage is disabled', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage disabled'); });
    render(<CookieBanner />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss cookie notice' }));
    expect(screen.queryByRole('complementary', { name: 'Cookie notice' })).not.toBeInTheDocument();
  });

  it('offers valid links from the global not-found page', () => {
    render(<NotFound />);

    expect(screen.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /search users/i })).toHaveAttribute('href', '/search');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers a retry and a way home when a page fails', () => {
    const reset = jest.fn();
    render(<ErrorPage reset={reset} />);

    expect(screen.getByRole('heading', { level: 1, name: 'This page could not load' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Return home' })).toHaveAttribute('href', '/');
  });

  it('makes the footer brand and support links navigable', () => {
    render(<Footer />);

    expect(screen.getByRole('link', { name: 'Skillogue home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Contact Us' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
  });
});