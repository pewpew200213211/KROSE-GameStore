"use client";

import { motion } from "framer-motion";
import { useRef, useState } from "react";
import { useParallax } from "@/hooks/useParallax";

interface GameCardProps {
    title: string;
    image: string;
    category?: string;
    onClick?: () => void;
}

export default function GameCard({ title, image, category = "TOP UP", onClick }: GameCardProps) {
    const [isHovered, setIsHovered] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const { getCardRotation } = useParallax();

    const rotation = isHovered && cardRef.current ? getCardRotation(cardRef.current) : { rotateX: 0, rotateY: 0 };

    return (
        <motion.div
            ref={cardRef}
            onClick={onClick}
            onHoverStart={() => setIsHovered(true)}
            onHoverEnd={() => setIsHovered(false)}
            className="gravity-element relative group cursor-pointer"
            whileHover={{ scale: 1.03, rotateX: 2, rotateY: 2 }}
            animate={{
                y: isHovered ? [0, -5, 0] : [0, -2, 0],
            }}
            transition={{
                y: {
                    duration: isHovered ? 1.5 : 3,
                    repeat: Infinity,
                    ease: "easeInOut",
                },
                scale: { duration: 0.3 },
            }}
            style={{
                transformStyle: "preserve-3d",
                perspective: "1000px",
            }}
        >
            <motion.div
                animate={{
                    rotateX: rotation.rotateX,
                    rotateY: rotation.rotateY,
                }}
                transition={{
                    rotateX: { duration: 0.3, ease: "easeOut" },
                    rotateY: { duration: 0.3, ease: "easeOut" },
                }}
                style={{
                    transformStyle: "preserve-3d",
                }}
                className={`
          relative h-96 rounded-2xl overflow-hidden
          bg-gradient-to-b from-purple-900/20 to-black/80
          border-2 transition-all duration-300
          ${isHovered
                        ? "border-[#a855f7] shadow-[0_0_40px_rgba(168,85,247,0.8)]"
                        : "border-purple-500/30 shadow-[0_0_20px_rgba(168,85,247,0.3)]"
                    }
        `}
            >
                {/* Game Image with gradient overlay */}
                <div className="absolute inset-0">
                    <img
                        src={image}
                        alt={title}
                        className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                    />
                </div>

                {/* Dark to transparent gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />

                {/* Content */}
                <div className="absolute inset-0 p-6 flex flex-col justify-between z-20">
                    {/* Top Row */}
                    <div className="flex justify-between items-start">
                        <span className={`
                            text-[10px] font-bold tracking-widest px-2 py-1 rounded border backdrop-blur-md
                            ${category === 'TRENDING' ? 'border-amber-500/50 text-amber-300 bg-amber-500/10 shadow-[0_0_10px_rgba(245,158,11,0.3)]' : ''}
                            ${category === 'TOP UP' ? 'border-purple-500/50 text-purple-300 bg-purple-500/10 shadow-[0_0_10px_rgba(168,85,247,0.3)]' : ''}
                            ${category === 'POPULAR' ? 'border-red-500/50 text-red-300 bg-red-500/10 shadow-[0_0_10px_rgba(239,68,68,0.3)]' : ''}
                        `}>
                            {category}
                        </span>
                    </div>

                    {/* Bottom Row */}
                    <div>
                        <h3 className="text-3xl font-black text-white leading-none tracking-tight drop-shadow-lg line-clamp-1">{title}</h3>
                    </div>
                </div>

                {/* Shimmer effect - CSS based as requested */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
                    <div className="absolute inset-0 gleam-effect" />
                </div>
            </motion.div>
        </motion.div>
    );
}
