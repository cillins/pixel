'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        Sentry.captureException(error);
    }, [error]);

    return (
        <html lang="zh">
            <body className="bg-gray-950 text-white">
                <div className="flex min-h-screen items-center justify-center">
                    <div className="text-center space-y-6 p-8">
                        <div className="text-6xl font-bold text-red-400">!</div>
                        <h1 className="text-2xl font-semibold">Something went wrong</h1>
                        <p className="text-gray-400 max-w-md mx-auto">
                            A critical error occurred. Please try reloading the page.
                        </p>
                        <button
                            onClick={reset}
                            className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 rounded-lg font-medium transition-colors"
                        >
                            Try again
                        </button>
                    </div>
                </div>
            </body>
        </html>
    );
}
