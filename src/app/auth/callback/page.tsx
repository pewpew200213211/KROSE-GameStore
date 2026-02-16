'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
    const router = useRouter();

    useEffect(() => {
        // Handle the OAuth callback
        const handleCallback = async () => {
            const { error } = await supabase.auth.getSession();
            if (error) {
                console.error('Error handling auth callback:', error);
                // Optionally redirect to error page
            }
            // Whether success or failure (session might be null if just code exchange), 
            // we redirect to home. The global AuthContext will pick up the new session.
            router.replace('/');
        };

        handleCallback();
    }, [router]);

    return (
        <div className="flex h-screen w-full items-center justify-center bg-[#050505] text-white">
            <div className="flex flex-col items-center gap-4">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
                <p className="text-sm font-bold tracking-widest text-white/50">AUTHENTICATING...</p>
            </div>
        </div>
    );
}
