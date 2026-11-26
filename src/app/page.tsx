import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Compass, MessageCircle, Search } from 'lucide-react';
import { marketingPageCopy } from '../lib/app-copy';

export const metadata: Metadata = {
  title: {
    absolute: 'Skillogue | Meet Friends Through Shared Passions',
  },
  description: 'Meet new friends through shared passions. Build a profile without uploaded photos, explore people with interests in common, and start a conversation.',
  openGraph: {
    title: 'Skillogue | Meet Friends Through Shared Passions',
    description: 'Choose your passions, find people with interests in common, and start a conversation.',
    url: 'https://skillogue.vercel.app',
    type: 'website',
  },
};

export default function Home() {
  const { home } = marketingPageCopy;

  return (
    <div className="pb-12 sm:pb-20">
      <section className="relative isolate flex min-h-[560px] items-center overflow-hidden bg-[#172622] py-16 text-white sm:min-h-[620px] lg:min-h-[680px]">
        <div
          className="absolute inset-0 -z-10 bg-cover bg-center"
          style={{ backgroundImage: "linear-gradient(90deg, rgba(12, 29, 26, .96) 0%, rgba(12, 29, 26, .86) 40%, rgba(12, 29, 26, .28) 100%), url('/community-table.jpg')" }}
          aria-hidden="true"
        />
        <div className="editorial-shell">
          <div className="max-w-3xl animate-fade-in-up">
            <p className="mb-8 font-semibold uppercase tracking-[0.18em] text-[#bfe7c5] sm:text-lg">Skillogue <span className="mx-2 text-white/50">/</span> Connect by passion</p>
            <p className="mb-4 text-sm font-medium text-white/85">{home.badge}</p>
            <h1 className="max-w-[13ch] text-4xl font-bold leading-[1.1] sm:text-6xl lg:text-7xl">
              {home.heroHeading}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl">{home.heroSubtitle}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/signup" className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#d6edaf] px-6 py-3 font-semibold text-[#142a22] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {home.getStarted} <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/faq" className="inline-flex min-h-12 items-center justify-center border border-white/60 px-6 py-3 font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {home.exploreConnections}
              </Link>
            </div>
            <p className="mt-7 text-sm text-white/80">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-white underline underline-offset-4 hover:text-[#d6edaf]">{home.ctaLogIn}</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="editorial-shell py-14 sm:py-20" aria-labelledby="how-it-works">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-brand">From interest to introduction</p>
            <h2 id="how-it-works" className="text-3xl font-semibold text-foreground sm:text-4xl">{home.howItWorksTitle}</h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted sm:text-base">{home.philosophySubtitle}</p>
        </div>
        <div className="grid gap-8 md:grid-cols-3 md:gap-6">
          {home.steps.map((step, index) => {
            const Icon = [Compass, Search, MessageCircle][index];
            return (
              <div key={step.title} className="border-t-2 border-line pt-6">
                <div className="mb-8 flex items-center justify-between text-brand">
                  <Icon size={28} strokeWidth={1.7} aria-hidden="true" />
                  <span className="font-mono text-sm text-muted">0{index + 1}</span>
                </div>
                <h3 className="text-xl font-semibold text-foreground">{step.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{step.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-y border-line bg-surface-secondary/60 py-14 sm:py-20" aria-labelledby="different-by-design">
        <div className="editorial-shell grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-20">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-brand">The idea behind Skillogue</p>
            <h2 id="different-by-design" className="text-3xl font-semibold text-foreground sm:text-4xl">{home.philosophyHeading}</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{home.featuresSubtitle}</p>
            <Link href="/signup" className="mt-8 inline-flex items-center gap-2 font-semibold text-brand underline-offset-4 hover:underline">
              {home.ctaPrimary} <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {home.philosophyPoints.map((point) => (
              <li key={point.title} className="flex gap-5 py-5">
                <Check className="mt-1 shrink-0 text-brand" size={20} aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-foreground">{point.title}</h3>
                  <p className="mt-1 leading-relaxed text-muted">{point.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
