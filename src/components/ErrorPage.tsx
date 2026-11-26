'use client'

import Link from 'next/link'
import { Button } from '@/components/Button'
import { errorPageCopy } from '@/lib/app-copy'

interface ErrorPageProps {
    reset: () => void
}

export default function ErrorPage({ reset }: ErrorPageProps) {
    return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center bg-background p-6 text-center text-foreground">
            <h1 className="mb-4 text-2xl font-bold">{errorPageCopy.title}</h1>
            <p className="mb-6 max-w-md text-muted">{errorPageCopy.subtitle}</p>
            <div className="flex flex-wrap justify-center gap-3">
                <Button onClick={reset}>{errorPageCopy.tryAgain}</Button>
                <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-5 py-2 font-semibold text-foreground hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                    {errorPageCopy.returnHome}
                </Link>
            </div>
        </div>
    )
}
