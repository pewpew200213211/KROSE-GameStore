"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        const checkAdmin = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single();

                if (data?.role === 'admin') {
                    setIsAdmin(true);
                }
            }
            setIsLoading(false);
        };
        checkAdmin();
    }, []);

    if (isLoading) {
        return (
            <div className="fixed inset-0 flex items-center justify-center bg-[#050505] z-[200]">
                <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="w-16 h-16 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Loader2 className="w-6 h-6 text-purple-500 animate-pulse" />
                        </div>
                    </div>
                    <p className="text-xs font-bold tracking-[0.3em] text-purple-500/50 animate-pulse">VERIFYING ACCESS</p>
                </div>
            </div>
        );
    }

    if (!isAdmin) {
        // Debugging: Explicitly show why access is denied
        return (
            <div className="fixed inset-0 flex items-center justify-center bg-[#050505] z-[200] text-center p-6">
                <div className="space-y-6 max-w-md">
                    <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mx-auto border border-red-500/50">
                        <Loader2 className="w-10 h-10 text-red-500" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white mb-2">ACCESS DENIED</h2>
                        <p className="text-zinc-400">
                            Your account does not have Administrator privileges.
                        </p>
                        <div className="mt-4 p-4 bg-white/5 rounded-xl border border-white/10 text-left">
                            <p className="text-xs font-mono text-zinc-500 mb-1">DEBUG INFO:</p>
                            <p className="text-xs font-mono text-red-400">Role Verification Failed</p>
                            <p className="text-xs font-mono text-zinc-600">Please contact support or check database.</p>
                        </div>
                    </div>
                    <button
                        onClick={() => router.push('/')}
                        className="px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-zinc-200 transition-colors"
                    >
                        RETURN HOME
                    </button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
