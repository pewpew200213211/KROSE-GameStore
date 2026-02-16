"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import GameCard from "./GameCard";
import CheckoutModal from "./CheckoutModal";
import ExchangeModal from "./ExchangeModal";
import Footer from "./Footer";
import Link from "next/link";
import { Home, ArrowLeft, Loader2 } from "lucide-react";

interface GameStoreProps {
    onClose: () => void;
}

export default function GameStore({ onClose }: GameStoreProps) {
    const games = [
        { title: "Free Fire", image: "/games/freefire.svg", category: "TRENDING", isActive: true },
        { title: "PUBG Mobile", image: "/games/pubg.svg", category: "TOP UP", isActive: false },
        { title: "Roblox", image: "/games/roblox.svg", category: "POPULAR", isActive: false },
        { title: "Minecraft", image: "/games/minecraft.svg", category: "TOP UP", isActive: false },
    ];

    const [selectedGame, setSelectedGame] = useState<string | null>(null);
    const [isExchangeOpen, setIsExchangeOpen] = useState(false);
    const { user, profile, loading, signInWithGoogle } = useAuth();

    return (
        <motion.div
            layoutId="topup-card"
            className="fixed inset-0 z-[55] bg-[#050505] overflow-y-auto"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            transition={{ duration: 0.8, ease: "circOut" }}
        >
            <AnimatePresence>
                {selectedGame && (
                    <CheckoutModal
                        gameTitle={selectedGame}
                        onClose={() => setSelectedGame(null)}
                    />
                )}
            </AnimatePresence>

            {/* Top Gradient Mask for smooth scrolling */}
            <div className="fixed top-0 left-0 right-0 h-32 bg-gradient-to-b from-[#050505] to-transparent z-20 pointer-events-none" />

            {/* Enhanced Sidebar / Bottom Bar */}
            <motion.div
                initial={{ x: -100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="fixed left-0 top-0 bottom-0 w-20 krose-glass border-r border-white/10 flex-col items-center py-10 gap-8 z-40 hidden md:flex"
            >
                {/* Icons... */}
                <div className="flex-1 flex flex-col gap-6 mt-20">
                    <button className="p-3 rounded-xl bg-purple-500/20 text-purple-400" aria-label="Home">
                        <Home className="w-6 h-6" />
                    </button>
                    {/* Other icons... */}
                </div>
            </motion.div>

            {/* Mobile Bottom Navigation */}
            <div className="fixed bottom-0 left-0 right-0 h-20 krose-glass border-t border-white/10 flex items-center justify-around z-50 md:hidden px-6">
                {/* Icons... */}
            </div>

            {/* Main Content */}
            <div className="md:ml-20 min-h-screen flex justify-center pb-24 md:pb-0">
                <div className="max-w-7xl w-full p-6 md:p-10 pt-48">

                    {/* Back Button - Floating Top-Left */}
                    <motion.button
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        onClick={onClose}
                        className="fixed top-8 left-32 flex items-center gap-2 text-white/50 hover:text-white transition-colors group z-[60]"
                    >
                        <div className="p-2 rounded-full bg-white/5 group-hover:bg-purple-500/20 transition-colors">
                            <ArrowLeft className="w-5 h-5" />
                        </div>
                        <span className="text-sm font-bold tracking-widest">BACK</span>
                    </motion.button>

                    {/* Premium Header - Flexbox Aligned */}
                    <motion.div
                        initial={{ y: -50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.3 }}
                        className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 relative z-[80]"
                    >
                        <div>
                            <h1 className="text-4xl md:text-5xl font-black text-white tracking-tighter mb-2">
                                Game <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-purple-600">Store</span>
                            </h1>
                            <p className="text-zinc-400">Select a game to top up</p>
                        </div>



                        <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                            <div className="text-right">
                                <p className="text-[10px] font-bold tracking-widest text-zinc-500 mb-1">BALANCE</p>
                                <motion.p
                                    animate={{ scale: [1, 1.05, 1] }}
                                    transition={{ repeat: Infinity, duration: 2 }}
                                    className="text-2xl md:text-3xl font-black"
                                    style={{ color: "var(--color-gold)" }}
                                >
                                    {loading ? "..." : (profile?.kc_balance || 0).toLocaleString()} KC
                                </motion.p>
                            </div>

                            {user ? (
                                <Link
                                    href="/exchange"
                                    className="px-8 py-3 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white font-black rounded-full transition-all shadow-[0_0_20px_rgba(168,85,247,0.4)] hover:shadow-[0_0_30px_rgba(168,85,247,0.6)] text-sm tracking-wider"
                                >
                                    BUY CREDITS
                                </Link>
                            ) : (
                                <button
                                    onClick={signInWithGoogle}
                                    className="px-8 py-3 bg-white text-black hover:bg-zinc-200 font-black rounded-full transition-all text-sm tracking-wider flex items-center gap-2"
                                >
                                    LOGIN
                                </button>
                            )}
                        </div>
                    </motion.div>

                    {/* Game Grid */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8"
                    >
                        {games.map((game, index) => (
                            <motion.div
                                key={game.title}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.5 + index * 0.1 }}
                                className={!game.isActive ? "brightness-50 pointer-events-none relative" : ""}
                            >
                                <GameCard
                                    {...game}
                                    onClick={() => game.isActive && setSelectedGame(game.title)}
                                />
                                {!game.isActive && (
                                    <div className="absolute inset-0 flex items-center justify-center z-30">
                                        <div className="bg-black/80 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                                            <span className="text-xs font-bold tracking-widest text-white/60">UPCOMING SOON</span>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </div>

            {/* Footer Section */}
            <div id="contact-store">
                <Footer />
            </div>
        </motion.div>
    );
}
