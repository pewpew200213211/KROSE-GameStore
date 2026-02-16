'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Zap, Gift, Star, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { motion } from 'framer-motion';

type Reward = {
    id: number;
    title: string;
    kc_cost: number;
    description: string;
    image_url?: string | null;
    is_active?: boolean;
};

// Fallback rewards if table doesn't exist yet
const FALLBACK_REWARDS: Reward[] = [
    { id: 1, title: 'Mini Top-up', kc_cost: 500, description: 'Get 50 Diamonds instantly' },
    { id: 2, title: 'Premium Pass', kc_cost: 1200, description: '1 Week Premium Game Pass' },
    { id: 3, title: 'Elite Bundle', kc_cost: 2500, description: 'Exclusive skin + 200 Diamonds' },
];

export default function Exchange() {
    const { user, profile, loading, fetchProfile } = useAuth();
    const router = useRouter();
    const { showToast } = useToast();
    const [rewards, setRewards] = useState<Reward[]>([]);
    const [isLoadingRewards, setIsLoadingRewards] = useState(true);
    const [claimingRewardId, setClaimingRewardId] = useState<number | null>(null);

    useEffect(() => {
        if (!loading && !user) router.push('/');
    }, [user, loading, router]);

    useEffect(() => {
        const fetchRewards = async () => {
            try {
                const { data, error } = await supabase
                    .from('exchange_rewards')
                    .select('*')
                    .eq('is_active', true)
                    .order('kc_cost', { ascending: true });

                if (data && data.length > 0) {
                    setRewards(data);
                } else {
                    // Table empty or doesn't exist — use fallback
                    setRewards(FALLBACK_REWARDS);
                }
            } catch {
                setRewards(FALLBACK_REWARDS);
            }
            setIsLoadingRewards(false);
        };
        fetchRewards();
    }, []);

    const handleClaim = async (reward: Reward) => {
        if (!user || !profile) return;

        if ((profile.kc_balance || 0) < reward.kc_cost) {
            showToast("Insufficient KC Balance!", "warning", `You need ${reward.kc_cost} KC to claim this`);
            return;
        }

        setClaimingRewardId(reward.id);

        try {
            // 1. Atomic KC deduction via RPC
            const { error: rpcError } = await supabase.rpc('increment_kc_balance', {
                user_id_param: user.id,
                amount_param: -reward.kc_cost,
            });

            if (rpcError) {
                // Fallback to manual deduction
                const { error: updateError } = await supabase
                    .from('profiles')
                    .update({ kc_balance: (profile.kc_balance || 0) - reward.kc_cost })
                    .eq('id', user.id);
                if (updateError) throw updateError;
            }

            // 2. Create Exchange Order for Admin visibility
            const { error: orderError } = await supabase
                .from('orders')
                .insert({
                    user_id: user.id,
                    package_id: null,
                    player_id: `EXCHANGE-${reward.title}`,
                    amount_paid: 0,
                    status: 'Pending',
                    payment_method: 'KC_EXCHANGE',
                    transaction_id: `KC-${Date.now()}`,
                });

            if (orderError) throw orderError;

            // 3. Refresh Profile
            await fetchProfile(user.id);
            showToast(`Claimed ${reward.title}!`, "kc", "Check your Dashboard for delivery status");

        } catch (err: any) {
            console.error(err);
            showToast("Claim failed", "error", err?.message || "Something went wrong");
        } finally {
            setClaimingRewardId(null);
        }
    };

    const getIcon = (reward: Reward) => {
        if (reward.image_url) {
            return <img src={reward.image_url} alt={reward.title} className="w-10 h-10 object-contain" />;
        }
        // Fallback icon based on cost
        if (reward.kc_cost >= 2000) return <Star className="w-8 h-8" />;
        if (reward.kc_cost >= 1000) return <Gift className="w-8 h-8" />;
        return <Zap className="w-8 h-8" />;
    };

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white">
                <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#050505] text-white pt-48 pb-20 px-4 md:px-8 bg-grid-white/[0.02]">
            <div className="max-w-6xl mx-auto relative z-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 border-b border-white/10 pb-8 relative">
                    <div className="absolute top-[-60px] left-0 md:left-[-20px]">
                        <Link href="/?view=shop" className="p-3 rounded-full bg-white/5 hover:bg-white/10 transition-colors flex items-center justify-center border border-white/5">
                            <ArrowLeft className="w-6 h-6 text-white/70" />
                        </Link>
                    </div>

                    <div className="flex items-center gap-4">
                        <div>
                            <h1 className="text-3xl md:text-4xl font-black tracking-tight mb-1">
                                Reward <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-purple-600">Exchange</span>
                            </h1>
                            <p className="text-zinc-400 font-medium">Turn your KC into real value.</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-6 bg-white/5 p-4 rounded-2xl border border-white/10">
                        <div className="text-right">
                            <p className="text-[10px] font-bold tracking-widest text-zinc-500 mb-1 uppercase">Your Balance</p>
                            <div className="text-3xl font-black" style={{ color: "var(--color-gold)" }}>
                                {profile?.kc_balance?.toLocaleString() || 0} KC
                            </div>
                        </div>
                    </div>
                </div>

                {isLoadingRewards ? (
                    <div className="flex justify-center py-20"><Loader2 className="animate-spin text-purple-500 w-10 h-10" /></div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {rewards.map((reward, i) => (
                            <motion.div
                                key={reward.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                className="relative group p-1 rounded-3xl bg-gradient-to-br from-white/10 to-white/5 border border-white/10 hover:border-purple-500/50 transition-all hover:scale-[1.02]"
                            >
                                <div className="absolute inset-0 bg-purple-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity rounded-3xl" />
                                <div className="relative h-full bg-[#1a0b2e]/90 backdrop-blur-xl rounded-[20px] p-8 flex flex-col items-center text-center space-y-6">
                                    <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center text-purple-400 group-hover:text-purple-300 group-hover:scale-110 transition-all shadow-[0_0_30px_rgba(168,85,247,0.2)]">
                                        {getIcon(reward)}
                                    </div>

                                    <div className="space-y-2">
                                        <h3 className="text-xl font-bold text-white">{reward.title}</h3>
                                        <p className="text-sm text-zinc-400">{reward.description}</p>
                                    </div>

                                    <div className="flex-1 w-full flex items-end">
                                        <button
                                            onClick={() => handleClaim(reward)}
                                            disabled={!!claimingRewardId || (profile?.kc_balance || 0) < reward.kc_cost}
                                            className={`w-full py-4 rounded-xl font-bold tracking-widest text-sm transition-all
                                                ${(profile?.kc_balance || 0) >= reward.kc_cost
                                                    ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]'
                                                    : 'bg-white/5 text-white/20 cursor-not-allowed'}
                                            `}
                                        >
                                            {claimingRewardId === reward.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                            ) : (
                                                `CLAIM FOR ${reward.kc_cost} KC`
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
