"use client";

import { Mail, LogOut, LayoutDashboard, User, Shield, Zap } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function Navbar() {
    const { user, profile, signInWithGoogle, signOut } = useAuth();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [kcGlow, setKcGlow] = useState(false);
    const prevBalance = useRef<number | null>(null);

    // Detect KC balance increase and trigger glow
    useEffect(() => {
        if (profile?.kc_balance != null) {
            if (prevBalance.current !== null && profile.kc_balance > prevBalance.current) {
                setKcGlow(true);
                setTimeout(() => setKcGlow(false), 2000);
            }
            prevBalance.current = profile.kc_balance;
        }
    }, [profile?.kc_balance]);

    return (
        <nav className="fixed top-0 left-0 right-0 h-24 px-8 pt-6 flex justify-between items-start z-[100] pointer-events-none mix-blend-difference">
            <Link href="/" className="font-black tracking-tighter text-xl text-transparent bg-clip-text bg-gradient-to-b from-white to-zinc-400 drop-shadow-[0_0_15px_rgba(168,85,247,0.5)] pointer-events-auto">KROSE</Link>

            <div className="flex items-center gap-6 pointer-events-auto">
                {/* Contact */}
                <div
                    onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }) || document.getElementById('contact-store')?.scrollIntoView({ behavior: 'smooth' })}
                    className="cursor-pointer hover:text-white transition-colors text-white/60 flex items-center gap-2"
                >
                    <span className="hidden md:inline font-bold tracking-widest text-xs h-[16px] leading-[16px]">CONTACT</span>
                    <Mail className="w-6 h-6 md:hidden" />
                </div>

                {/* Login / User */}
                {user ? (
                    <div className="relative">
                        <button
                            onClick={() => setIsProfileOpen(!isProfileOpen)}
                            className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 border border-white/20 shadow-[0_0_15px_rgba(168,85,247,0.5)] flex items-center justify-center hover:scale-110 transition-transform"
                        >
                            <span className="text-white font-bold text-xs">{user.email?.charAt(0).toUpperCase()}</span>
                        </button>

                        <AnimatePresence>
                            {isProfileOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                    className="absolute top-full right-0 mt-4 w-56 bg-[#0a0a0a] border border-white/10 rounded-xl shadow-xl overflow-hidden backdrop-blur-xl"
                                >
                                    <div className="p-2 space-y-1">
                                        <div className="px-3 py-2 border-b border-white/5 mb-1">
                                            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Account</p>
                                            <p className="text-xs text-white truncate">{user.email}</p>
                                        </div>

                                        {/* KC Balance */}
                                        <div className={`px-3 py-2 rounded-lg transition-all ${kcGlow ? 'bg-purple-500/20 shadow-[0_0_20px_rgba(168,85,247,0.4)]' : 'bg-white/5'}`}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">KC Balance</span>
                                                <Zap className={`w-3 h-3 ${kcGlow ? 'text-purple-400 animate-pulse' : 'text-zinc-600'}`} />
                                            </div>
                                            <p className={`text-lg font-black transition-all ${kcGlow ? 'text-purple-400 scale-110' : 'text-white'}`} style={!kcGlow ? { color: 'var(--color-gold)' } : {}}>
                                                {profile?.kc_balance?.toLocaleString() || 0} KC
                                            </p>
                                        </div>

                                        <Link href="/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                                            <LayoutDashboard size={14} /> Dashboard
                                        </Link>

                                        {profile?.role === 'admin' && (
                                            <Link href="/admin" className="flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors">
                                                <Shield size={14} /> Admin Panel
                                            </Link>
                                        )}

                                        <button
                                            onClick={() => signOut()}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors text-left"
                                        >
                                            <LogOut size={14} /> Sign Out
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ) : (
                    <button
                        onClick={signInWithGoogle}
                        className="px-4 py-2 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 rounded-full text-[10px] font-bold tracking-widest text-white transition-all"
                    >
                        LOGIN
                    </button>
                )}
            </div>
        </nav>
    );
}
