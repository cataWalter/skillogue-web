import Link from 'next/link'
import { Home, Search } from 'lucide-react'
import { marketingPageCopy } from '../lib/app-copy'

export default function NotFound() {
  const { notFound } = marketingPageCopy

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] bg-background text-foreground p-4 text-center">
      <div className="bg-surface/50 p-8 sm:p-12 rounded-2xl border border-line/30 shadow-2xl max-w-lg w-full">
        <p aria-hidden="true" className="text-7xl sm:text-8xl font-bold mb-4 bg-gradient-to-r from-brand-start to-brand-end bg-clip-text text-transparent">404</p>
        <h1 className="text-2xl font-semibold mb-4">{notFound.pageNotFound}</h1>
        <p className="text-faint mb-8">
          {notFound.description}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <Home size={18} aria-hidden="true" /> {notFound.returnHome}
          </Link>
          <Link href="/search" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-5 py-3 font-semibold text-foreground hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <Search size={18} aria-hidden="true" /> {notFound.searchUsers}
          </Link>
        </div>
      </div>
    </div>
  )
}
