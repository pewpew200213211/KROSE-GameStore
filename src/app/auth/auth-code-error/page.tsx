'use client';

import { useSearchParams } from 'next/navigation';
import { AlertCircle, Home } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

function ErrorContent() {
    const searchParams = useSearchParams();
    const error = searchParams.get('error');

    return (
        <div className="flex h-screen w-full flex-col items-center justify-center bg-[#050505] gap-6 text-center px-4">
            <div className="p-4 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
                <AlertCircle className="w-12 h-12" />
            </div>

            <div className="space-y-2">
                <h1 className="text-3xl font-black text-white tracking-tighter">Authentication Failed</h1>
                <p className="text-zinc-400 max-w-md">
                    {error || "There was a problem signing you in. Please try again."}
                </p>
            </div>

            <Link
                href="/"
                className="px-8 py-3 bg-white text-black font-bold rounded-full hover:scale-105 transition-transform flex items-center gap-2 text-sm tracking-widest"
            >
                <Home className="w-4 h-4" />
                RETURN HOME
            </Link>
        </div>
    );
}

export default function AuthErrorPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#050505]" />}>
            <ErrorContent />
        </Suspense>
    );
}
