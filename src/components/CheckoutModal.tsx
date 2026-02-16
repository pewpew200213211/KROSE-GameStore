"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { X, Loader2, CheckCircle2, Copy, Check, ArrowRight, Zap, Shield, CreditCard, Smartphone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/components/Toast";

type Package = {
    id: number;
    amount_label: string;
    price_bdt: number;
    category: string;
    kc_reward: number;
};

interface CheckoutModalProps {
    gameTitle: string;
    onClose: () => void;
}

// Payment account numbers (manual fallback)
const PAYMENT_ACCOUNTS = {
    bKash: "01792633174",
    Nagad: "01792633174",
};

type PaymentMode = 'gateway' | 'manual';
type Step = "select" | "playerId" | "payment" | "processing" | "success";

export default function CheckoutModal({ gameTitle, onClose }: CheckoutModalProps) {
    const { user, profile } = useAuth();
    const { showToast } = useToast();
    const [step, setStep] = useState<Step>("select");
    const [packages, setPackages] = useState<Package[]>([]);
    const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
    const [playerId, setPlayerId] = useState(profile?.saved_player_id || "");
    const [paymentMode, setPaymentMode] = useState<PaymentMode>('gateway');
    const [paymentMethod, setPaymentMethod] = useState<"bKash" | "Nagad" | null>(null);
    const [transactionId, setTransactionId] = useState("");
    const [trxError, setTrxError] = useState("");
    const [copied, setCopied] = useState(false);
    const [gatewayLoading, setGatewayLoading] = useState(false);

    useEffect(() => {
        const fetchPackages = async () => {
            const { data } = await supabase
                .from("packages")
                .select("*")
                .eq("is_active", true)
                .order("price_bdt", { ascending: true });
            if (data) setPackages(data);
        };
        fetchPackages();
    }, []);

    // Pre-fill player ID from profile
    useEffect(() => {
        if (profile?.saved_player_id && !playerId) {
            setPlayerId(profile.saved_player_id);
        }
    }, [profile]);

    const handleSelectPackage = (pkg: Package) => {
        setSelectedPackage(pkg);
        setStep("playerId");
    };

    const handlePlayerIdSubmit = () => {
        if (playerId.trim().length < 3) return;
        setStep("payment");
    };

    // -- GATEWAY FLOW --
    const handleGatewayPay = async () => {
        if (!selectedPackage) return;
        setGatewayLoading(true);

        try {
            const res = await fetch('/api/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    packageId: selectedPackage.id,
                    playerId: playerId,
                    userId: user?.id || null,
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                showToast("Checkout failed", "error", data.error || "Try again");
                setGatewayLoading(false);
                return;
            }

            // Redirect user to payment page
            window.location.href = data.paymentUrl;

        } catch (err: any) {
            showToast("Connection error", "error", err.message);
            setGatewayLoading(false);
        }
    };

    // -- MANUAL FLOW --
    const copyNumber = (number: string) => {
        navigator.clipboard.writeText(number);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const validateTrxId = (value: string): boolean => {
        setTrxError("");
        if (value.length < 4) { setTrxError("Transaction ID must be at least 4 characters"); return false; }
        if (!/^[A-Za-z0-9]+$/.test(value)) { setTrxError("Only letters and numbers allowed"); return false; }
        return true;
    };

    const handleManualSubmit = async () => {
        if (!selectedPackage || !paymentMethod) return;
        if (!validateTrxId(transactionId)) return;

        setStep("processing");
        const { error } = await supabase.from('orders').insert({
            user_id: user?.id || null,
            package_id: selectedPackage.id,
            player_id: playerId,
            payment_method: paymentMethod,
            transaction_id: transactionId,
            amount_paid: selectedPackage.price_bdt,
            status: 'Pending'
        });

        if (error) {
            showToast("Error creating order", "error", error.message);
            setStep("payment");
            return;
        }
        setTimeout(() => setStep("success"), 2000);
    };

    // Progress bar
    const stepProgress = { select: 20, playerId: 40, payment: 70, processing: 90, success: 100 };

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                className="bg-[#0a0a0a] border border-white/10 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto relative"
            >
                {/* Progress Bar */}
                <div className="h-1 bg-white/5 rounded-t-3xl overflow-hidden">
                    <motion.div className="h-full bg-gradient-to-r from-purple-500 to-pink-500" animate={{ width: `${stepProgress[step]}%` }} transition={{ duration: 0.5 }} />
                </div>

                <button onClick={onClose} className="absolute top-6 right-6 text-zinc-500 hover:text-white z-10"><X size={20} /></button>

                <div className="p-8">
                    <AnimatePresence mode="wait">

                        {/* STEP 1: Select Package */}
                        {step === "select" && (
                            <motion.div key="select" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <h2 className="text-2xl font-black mb-1">{gameTitle}</h2>
                                <p className="text-zinc-500 text-sm mb-6">Select a package</p>
                                <div className="space-y-3">
                                    {packages.map((pkg) => (
                                        <button key={pkg.id} onClick={() => handleSelectPackage(pkg)} className="w-full text-left p-4 rounded-xl bg-white/5 border border-white/10 hover:border-purple-500/50 transition-all flex justify-between items-center group hover:bg-white/[0.08]">
                                            <div>
                                                <div className="font-bold text-white">{pkg.amount_label}</div>
                                                <div className="text-xs text-zinc-500">{pkg.category}</div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-lg font-black text-white">৳{pkg.price_bdt}</div>
                                                {pkg.kc_reward > 0 && <div className="text-xs font-bold text-purple-400">+{pkg.kc_reward} KC</div>}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {/* STEP 2: Player ID */}
                        {step === "playerId" && (
                            <motion.div key="playerId" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <h2 className="text-2xl font-black mb-1">Player ID</h2>
                                <p className="text-zinc-500 text-sm mb-6">Enter your in-game ID for <span className="text-white font-bold">{selectedPackage?.amount_label}</span></p>
                                <input
                                    className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white font-mono text-lg mb-4"
                                    placeholder="Enter Player ID"
                                    value={playerId}
                                    onChange={(e) => setPlayerId(e.target.value)}
                                    autoFocus
                                />
                                <button onClick={handlePlayerIdSubmit} disabled={playerId.trim().length < 3} className="w-full py-4 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition-colors text-white flex items-center justify-center gap-2">
                                    CONTINUE <ArrowRight size={16} />
                                </button>
                            </motion.div>
                        )}

                        {/* STEP 3: Payment */}
                        {step === "payment" && (
                            <motion.div key="payment" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                                <h2 className="text-2xl font-black mb-1">Payment</h2>
                                <div className="flex items-center gap-2 mb-6">
                                    <span className="text-zinc-500 text-sm">{selectedPackage?.amount_label}</span>
                                    <span className="text-zinc-600">•</span>
                                    <span className="text-lg font-black text-white">৳{selectedPackage?.price_bdt}</span>
                                    {selectedPackage && selectedPackage.kc_reward > 0 && (
                                        <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs font-bold rounded-full">+{selectedPackage.kc_reward} KC</span>
                                    )}
                                </div>

                                {/* Mode Switcher */}
                                <div className="flex gap-2 mb-6 bg-white/5 p-1 rounded-xl border border-white/10">
                                    <button onClick={() => setPaymentMode('gateway')} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${paymentMode === 'gateway' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
                                        <CreditCard size={14} /> Instant Pay
                                    </button>
                                    <button onClick={() => setPaymentMode('manual')} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${paymentMode === 'manual' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'}`}>
                                        <Smartphone size={14} /> Manual Send
                                    </button>
                                </div>

                                {paymentMode === 'gateway' ? (
                                    /* GATEWAY FLOW */
                                    <div className="space-y-4">
                                        <div className="p-5 rounded-xl bg-green-500/10 border border-green-500/20 text-center">
                                            <Shield className="w-8 h-8 text-green-400 mx-auto mb-2" />
                                            <p className="text-sm text-green-300 font-bold mb-1">Secure Payment</p>
                                            <p className="text-xs text-green-400/70">You&apos;ll be redirected to the official bKash/Nagad payment page. Your credentials are never shared with us.</p>
                                        </div>

                                        <button
                                            onClick={handleGatewayPay}
                                            disabled={gatewayLoading}
                                            className="w-full py-4 rounded-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 transition-all text-white shadow-[0_0_30px_rgba(168,85,247,0.4)] flex items-center justify-center gap-3 disabled:opacity-50"
                                        >
                                            {gatewayLoading ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                    Redirecting to Secure Payment...
                                                </>
                                            ) : (
                                                <>
                                                    <Zap size={18} />
                                                    PAY NOW — ৳{selectedPackage?.price_bdt}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                ) : (
                                    /* MANUAL FLOW */
                                    <div className="space-y-4">
                                        {/* Method Selection */}
                                        <div className="grid grid-cols-2 gap-3">
                                            {(['bKash', 'Nagad'] as const).map((method) => (
                                                <button
                                                    key={method}
                                                    onClick={() => setPaymentMethod(method)}
                                                    className={`p-4 rounded-xl border text-center font-bold transition-all ${paymentMethod === method ? 'border-purple-500 bg-purple-500/10 text-purple-300 shadow-[0_0_20px_rgba(168,85,247,0.2)]' : 'border-white/10 bg-white/5 text-zinc-400 hover:border-white/20'}`}
                                                >
                                                    {method}
                                                </button>
                                            ))}
                                        </div>

                                        {paymentMethod && (
                                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4">
                                                {/* Instructions */}
                                                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                                                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Instructions</p>
                                                    <ol className="text-sm text-zinc-300 space-y-1 list-decimal list-inside">
                                                        <li>Open <span className="text-white font-bold">{paymentMethod}</span> app</li>
                                                        <li>Send <span className="text-white font-bold">৳{selectedPackage?.price_bdt}</span> to:</li>
                                                    </ol>
                                                    <div className="flex items-center gap-2 bg-black/30 p-3 rounded-lg">
                                                        <span className="font-mono text-lg text-white font-bold flex-1">{PAYMENT_ACCOUNTS[paymentMethod]}</span>
                                                        <button onClick={() => copyNumber(PAYMENT_ACCOUNTS[paymentMethod])} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
                                                            {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} className="text-zinc-400" />}
                                                        </button>
                                                    </div>
                                                    <ol start={3} className="text-sm text-zinc-300 space-y-1 list-decimal list-inside">
                                                        <li>Paste your <span className="text-white font-bold">Transaction ID</span> below</li>
                                                    </ol>
                                                </div>

                                                {/* TrxID Input */}
                                                <div>
                                                    <input
                                                        className={`w-full p-4 bg-white/5 rounded-xl border outline-none text-white font-mono ${trxError ? 'border-red-500' : 'border-white/10 focus:border-purple-500'}`}
                                                        placeholder="Enter Transaction ID"
                                                        value={transactionId}
                                                        onChange={(e) => { setTransactionId(e.target.value); if (trxError) validateTrxId(e.target.value); }}
                                                    />
                                                    {trxError && <p className="text-red-400 text-xs mt-1">{trxError}</p>}
                                                </div>

                                                {/* Submit */}
                                                <button
                                                    onClick={handleManualSubmit}
                                                    disabled={!transactionId}
                                                    className="w-full py-4 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition-colors text-white"
                                                >
                                                    SUBMIT FOR VERIFICATION
                                                </button>
                                            </motion.div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {/* Processing */}
                        {step === "processing" && (
                            <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-8">
                                <Loader2 className="w-12 h-12 animate-spin text-purple-500 mx-auto mb-4" />
                                <h2 className="text-xl font-bold mb-2">Processing...</h2>
                                <p className="text-zinc-500 text-sm">Submitting your order</p>
                            </motion.div>
                        )}

                        {/* Success */}
                        {step === "success" && (
                            <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-8">
                                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle2 className="w-8 h-8 text-green-400" />
                                </div>
                                <h2 className="text-xl font-bold mb-2">Order Submitted!</h2>
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm font-bold mb-4">
                                    <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" /> Verifying Payment
                                </div>
                                <p className="text-zinc-500 text-sm mb-6">We&apos;ll verify your payment and deliver your top-up shortly.</p>
                                {selectedPackage && selectedPackage.kc_reward > 0 && (
                                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-sm font-bold">
                                        <Zap size={14} /> +{selectedPackage.kc_reward} KC on verification
                                    </div>
                                )}
                                <button onClick={onClose} className="w-full mt-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold transition-colors">
                                    CLOSE
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </motion.div>
    );
}
