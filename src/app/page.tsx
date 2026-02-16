"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useGravity } from "@/hooks/useGravity";
import GameStore from "@/components/GameStore";
import Footer from "@/components/Footer";

function HomeContent() {
  const { sceneRef, toggleGravity, isGravityOn } = useGravity();
  const searchParams = useSearchParams();
  const initialView = searchParams.get("view") === "shop" ? "shop" : "home";
  const [currentView, setCurrentView] = useState<"home" | "shop">(initialView);

  return (
    <div ref={sceneRef} className="relative min-h-screen w-full overflow-hidden bg-[#050505]">
      <AnimatePresence mode="wait">
        {currentView === "shop" ? (
          <GameStore key="shop" onClose={() => setCurrentView("home")} />
        ) : (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col min-h-screen pt-44 px-6 lg:px-12 pb-20 gap-24 overflow-x-hidden items-center text-center justify-start"
          >
            {/* Content Stack */}
            <div className="flex flex-col items-center space-y-8 z-10 pointer-events-none lg:pointer-events-auto max-w-5xl">
              {/* NEW SEASON Badge */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="gravity-element inline-flex items-center gap-3 px-5 py-2 rounded-full border border-white/10 bg-white/5 backdrop-blur-md"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse"></span>
                <span className="text-[10px] font-bold tracking-[0.3em] text-white/50">SEASON 5</span>
              </motion.div>

              {/* Main Heading - Massive & Silver */}
              <div className="space-y-0">
                <h1 className="gravity-element text-8xl md:text-9xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-zinc-500 leading-[0.85] drop-shadow-2xl">
                  KROSE
                </h1>
                <h1 className="gravity-element text-5xl md:text-7xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-purple-300 to-purple-900 opacity-80">
                  GameHub
                </h1>
              </div>

              {/* Subtext - Whisper */}
              <p className="gravity-element text-sm md:text-lg text-white/60 font-light max-w-lg leading-relaxed tracking-wide">
                Instant top-ups. Secure marketplace. Exclusive drops.
              </p>

              {/* CTA Button - Minimalist Glow */}
              <button
                onClick={() => setCurrentView("shop")}
                className="gravity-element group relative px-12 py-5 bg-white text-black text-xs font-bold tracking-[0.2em] rounded-full hover:scale-105 transition-all duration-500 shadow-[0_0_50px_rgba(255,255,255,0.2)] mb-12 cursor-pointer pointer-events-auto overflow-hidden"
              >
                <span className="relative z-10">GET STARTED</span>
                <div className="absolute inset-0 bg-gradient-to-r from-purple-400 to-blue-400 opacity-0 group-hover:opacity-20 transition-opacity duration-500" />
              </button>
            </div>

            {/* Interactive Accordion Cards - Floating in space */}
            <div className="w-full max-w-5xl flex flex-col md:flex-row gap-8 md:gap-12 h-auto md:h-96 z-10 pointer-events-auto">
              <AccordionPanel
                title="TOP UP"
                subtitle="INSTANT & SECURE"
                borderColor="border-white/10"
                glowColor="shadow-[0_0_80px_rgba(168,85,247,0.15)]"
                hasGleam={true}
                defaultExpanded={true}
                onClick={() => setCurrentView("shop")}
              />
              <AccordionPanel
                title="MARKETPLACE"
                subtitle="COMING SOON"
                borderColor="border-white/5"
                isGrayscale={true}
              />
            </div>

            {/* Footer */}
            <Footer />

            {/* Gravity Toggle - Bottom Left */}
            <div className="fixed bottom-10 left-10 z-[90]">
              <motion.button
                onClick={toggleGravity}
                animate={isGravityOn ? { x: [0, -2, 2, -2, 2, 0] } : {}}
                transition={{ duration: 0.4, repeat: isGravityOn ? Infinity : 0, repeatDelay: 2 }}
                className={`krose-glass px-6 py-3 rounded-full flex items-center gap-3 transition-all duration-300 group ${isGravityOn ? 'bg-red-500/20 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'hover:bg-white/10'}`}
              >
                <div className={`w-2 h-2 rounded-full ${isGravityOn ? 'bg-red-500 animate-ping' : 'bg-purple-500'}`} />
                <span className={`text-xs font-bold tracking-widest ${isGravityOn ? 'text-red-400' : 'text-white'}`}>
                  {isGravityOn ? "RESET PAGE" : "GRAVITY: OFF"}
                </span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050505]" />}>
      <HomeContent />
    </Suspense>
  );
}

function AccordionPanel({
  title,
  subtitle,
  borderColor,
  glowColor = "",
  defaultExpanded = false,
  isGrayscale = false,
  hasGleam = false,
  onClick
}: {
  title: string;
  subtitle: string;
  borderColor: string;
  glowColor?: string;
  defaultExpanded?: boolean;
  isGrayscale?: boolean;
  hasGleam?: boolean;
  onClick?: () => void;
}) {
  return (
    <motion.div
      layout
      onClick={onClick}
      initial={{ flex: defaultExpanded ? 1.5 : 1 }}
      whileHover={{ flex: 1.5 }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
      className={`
                gravity-element relative h-full rounded-[2rem] overflow-hidden cursor-pointer
                border-2 ${borderColor} bg-[#0a0a0a]
                flex flex-col justify-end p-10
                ${glowColor}
                ${isGrayscale ? "grayscale opacity-50 hover:opacity-100 hover:grayscale-0" : ""}
                ${hasGleam ? "gleam-effect" : ""}
            `}
    >
      {/* Background Image / Gradient Placeholder */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/90 pointer-events-none" />

      {/* Watermark */}
      {isGrayscale && (
        <div className="absolute top-6 right-6 -rotate-12 border border-white/20 px-4 py-1 rounded-sm">
          <span className="text-[10px] font-bold tracking-widest text-white/40">COMING SOON</span>
        </div>
      )}

      <div className="relative z-10">
        <h3 className="text-5xl font-black text-white tracking-tighter mb-4">{title}</h3>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-[2px] ${isGrayscale ? "bg-zinc-600" : "bg-purple-500"}`} />
          <p className="text-white/60 font-mono text-xs tracking-[0.2em]">{subtitle}</p>
        </div>
      </div>
    </motion.div>
  );
}
