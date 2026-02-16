"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { Check, Zap, X, AlertTriangle } from "lucide-react";

type ToastType = "success" | "kc" | "error" | "warning";

interface ToastItem {
    id: number;
    message: string;
    type: ToastType;
    subtext?: string;
}

interface ToastContextType {
    showToast: (message: string, type?: ToastType, subtext?: string) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => { } });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const showToast = useCallback((message: string, type: ToastType = "success", subtext?: string) => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, type, subtext }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 4000);
    }, []);

    const getIcon = (type: ToastType) => {
        switch (type) {
            case "success": return <Check className="w-5 h-5" />;
            case "kc": return <Zap className="w-5 h-5" />;
            case "error": return <X className="w-5 h-5" />;
            case "warning": return <AlertTriangle className="w-5 h-5" />;
        }
    };

    const getColors = (type: ToastType) => {
        switch (type) {
            case "success": return "border-green-500/30 bg-green-500/10 text-green-400";
            case "kc": return "border-purple-500/30 bg-purple-500/10 text-purple-400";
            case "error": return "border-red-500/30 bg-red-500/10 text-red-400";
            case "warning": return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";
        }
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed top-8 right-8 z-[9999] flex flex-col gap-3 pointer-events-none">
                <AnimatePresence>
                    {toasts.map(toast => (
                        <motion.div
                            key={toast.id}
                            initial={{ opacity: 0, x: 100, scale: 0.9 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 100, scale: 0.9 }}
                            className={`pointer-events-auto flex items-center gap-3 px-5 py-4 rounded-2xl border backdrop-blur-xl shadow-2xl ${getColors(toast.type)}`}
                        >
                            <div className={`p-2 rounded-full bg-white/10`}>
                                {getIcon(toast.type)}
                            </div>
                            <div>
                                <p className="font-bold text-sm text-white">{toast.message}</p>
                                {toast.subtext && (
                                    <p className="text-xs opacity-70">{toast.subtext}</p>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
}
