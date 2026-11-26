import type { Metadata } from "next";
import { Space_Grotesk, Outfit } from "next/font/google";
import "./globals.css";
import "../styles/colors.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CookieBanner from "../components/CookieBanner";
import { NotificationProvider } from "../context/NotificationContext";
import { AuthProvider } from "../context/AuthContext";
import { Toaster } from 'react-hot-toast';
import { Suspense } from "react";
import { ClerkProvider } from "@clerk/nextjs";

// Force all pages to be dynamically rendered (SSR)
// This is needed because the app uses real-time features and authentication
// export const dynamic = 'force-dynamic';

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: '--font-space-grotesk',
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: '--font-outfit',
});

const themeInitScript = `
(() => {
  const storageKey = 'theme';
  const root = document.documentElement;
  const isTheme = (value) => value === 'light' || value === 'dark';

  let savedTheme = null;

  try {
    savedTheme = window.localStorage.getItem(storageKey);
  } catch {
    savedTheme = null;
  }

  const prefersDark = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = isTheme(savedTheme) ? savedTheme : (prefersDark ? 'dark' : 'light');

  root.classList.remove('light', 'dark');
  root.classList.add(theme);
  root.style.colorScheme = theme;
})();
`;

export const metadata: Metadata = {
  metadataBase: new URL('https://skillogue.vercel.app'),
  title: {
    default: "Skillogue - Meet Friends Through Shared Passions",
    template: "%s | Skillogue"
  },
  description: "Meet new friends through shared passions. Explore profiles, choose who to message, and connect at your own pace.",
  keywords: ["passions", "skills", "community", "social network", "connect"],
  authors: [{ name: "Skillogue Team" }],
  openGraph: {
    title: "Skillogue - Meet Friends Through Shared Passions",
    description: "Find people who share your passions and start a conversation.",
    url: "https://skillogue.vercel.app",
    siteName: "Skillogue",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Skillogue - Meet Friends Through Shared Passions",
    description: "Find people who share your passions and start a conversation.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/logo.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico',
    apple: '/logo192.png',
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${spaceGrotesk.variable} ${outfit.variable}`}>
      <body className="font-sans bg-background text-text flex flex-col min-h-screen selection:bg-primary selection:text-white">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Skillogue',
              url: 'https://skillogue.vercel.app',
              description: 'Skillogue helps people meet new friends through shared passions and conversation.',
              logo: 'https://skillogue.vercel.app/logo512.png',
            }),
          }}
        />
        <div className="gradient-mesh" aria-hidden="true" />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[200] focus:left-2 focus:top-2 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <Suspense fallback={null}>
          <ClerkProvider>
            <AuthProvider>
              <NotificationProvider>
                <Navbar />
                <main id="main-content" className="flex-grow flex flex-col">
                  {children}
                </main>
                <Footer />
                <CookieBanner />
                <Toaster position="top-right" />
              </NotificationProvider>
            </AuthProvider>
          </ClerkProvider>
        </Suspense>
      </body>
    </html>
  );
}
