'use client';

import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Package, Clock, ShieldCheck, Gamepad2, ArrowLeft, CheckCircle2, User, ShoppingBag, Edit3, X, Save, LogOut, Zap, Crown, Copy, Check } from 'lucide-react';
import Link from 'next/link';
import Footer from '@/components/Footer';
import { useToast } from '@/components/Toast';
import { motion, AnimatePresence } from 'framer-motion';

type Order = {
    id: number;
    package_id: number | null;
    player_id: string | null;
    amount_paid: number;
    status: string;
    created_at: string;
    payment_method: string | null;
    packages?: {
        amount_label: string;
        price_bdt: number;
        kc_reward: number;
    } | null;
};

export default function DashboardPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#050505] text-white"><Loader2 className="w-8 h-8 animate-spin text-purple-500" /></div>}>
            <Dashboard />
        </Suspense>
    );
}

function Dashboard() {
    const { user, profile, loading, fetchProfile, signOut } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { showToast } = useToast();
    const [orders, setOrders] = useState<Order[]>([]);
    const [isLoadingOrders, setIsLoadingOrders] = useState(true);
    const [activeView, setActiveView] = useState<'profile' | 'orders'>('profile');

    // Handle gateway payment redirect
    useEffect(() => {
        const paymentStatus = searchParams.get('payment');
        if (paymentStatus === 'success') {
            const kc = searchParams.get('kc');
            showToast("Payment Successful!", "kc", kc ? `+${kc} KC earned` : "Top-up on the way!");
            setActiveView('orders');
            if (user) fetchProfile(user.id);
            // Clean URL
            router.replace('/dashboard');
        } else if (paymentStatus === 'failed') {
            showToast("Payment failed", "error", "Please try again or use manual method");
            router.replace('/dashboard');
        }
    }, [searchParams]);

    // Edit Modal State
    const [showEditModal, setShowEditModal] = useState(false);
    const [editName, setEditName] = useState('');
    const [editAvatar, setEditAvatar] = useState('');
    const [editPlayerId, setEditPlayerId] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [copiedPid, setCopiedPid] = useState(false);

    useEffect(() => {
        if (!loading && !user) router.push('/');
    }, [user, loading, router]);

    const fetchOrders = async () => {
        if (!user) return;
        const { data } = await supabase
            .from('orders')
            .select(`*, packages ( amount_label, price_bdt, kc_reward )`)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
        if (data) setOrders(data as any);
        setIsLoadingOrders(false);
    };

    useEffect(() => { fetchOrders(); }, [user]);

    // Real-time subscription for order status changes
    useEffect(() => {
        if (!user) return;
        const channel = supabase
            .channel('user_orders')
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `user_id=eq.${user.id}` }, (payload) => {
                const updated = payload.new as any;
                setOrders(prev => prev.map(o => o.id === updated.id ? { ...o, status: updated.status } : o));
                if (updated.status === 'Completed') {
                    showToast("Payment Verified!", "kc", "KC has been added to your balance");
                    fetchProfile(user.id);
                } else if (updated.status === 'Cancelled') {
                    showToast("Order cancelled", "error", "Contact support if this is a mistake");
                }
            })
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [user]);

    // Open edit modal
    const openEditModal = () => {
        setEditName(profile?.full_name || '');
        setEditAvatar(profile?.avatar_url || '');
        setEditPlayerId(profile?.saved_player_id || '');
        setShowEditModal(true);
    };

    // Save profile edits
    const handleSaveProfile = async () => {
        if (!user) return;
        setIsSaving(true);
        const { error } = await supabase
            .from('profiles')
            .update({
                full_name: editName || null,
                avatar_url: editAvatar || null,
                saved_player_id: editPlayerId || null,
            })
            .eq('id', user.id);

        if (error) {
            showToast("Save failed", "error", error.message);
        } else {
            showToast("Profile updated!", "success");
            await fetchProfile(user.id);
            setShowEditModal(false);
        }
        setIsSaving(false);
    };

    const handleSignOut = async () => {
        await signOut();
        router.push('/');
    };

    const copyPlayerId = () => {
        if (profile?.saved_player_id) {
            navigator.clipboard.writeText(profile.saved_player_id);
            setCopiedPid(true);
            setTimeout(() => setCopiedPid(false), 2000);
        }
    };

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white">
                <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
        );
    }

    const totalSpent = orders.reduce((acc, order) => acc + (order.amount_paid || 0), 0);
    const totalKcEarned = orders.filter(o => o.status === 'Completed').reduce((acc, o) => acc + (o.packages?.kc_reward || 0), 0);
    const pendingOrders = orders.filter(o => o.status === 'Pending').length;
    const completedOrders = orders.filter(o => o.status === 'Completed').length;

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'Pending':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-yellow-500/20 text-yellow-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                        Verifying Payment
                    </span>
                );
            case 'Completed':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-green-500/20 text-green-300">
                        <CheckCircle2 className="w-3 h-3" /> Completed
                    </span>
                );
            case 'Cancelled':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/20 text-red-300">Cancelled</span>
                );
            default:
                return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-zinc-500/20 text-zinc-300">{status}</span>;
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] text-white pt-44 pb-20 px-4 md:px-8 bg-grid-white/[0.02]">
            {/* Gradient Background */}
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-purple-900/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-[120px]" />
            </div>

            <div className="max-w-6xl mx-auto relative z-10 min-h-[60vh]">
                {/* Header + Back */}
                <div className="mb-8">
                    <Link href="/" className="inline-flex items-center gap-2 text-zinc-500 hover:text-white transition-colors mb-6">
                        <ArrowLeft className="w-4 h-4" /> Back to Store
                    </Link>
                    <h1 className="text-3xl md:text-4xl font-black tracking-tight">
                        Player <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-purple-600">Dashboard</span>
                    </h1>
                </div>

                {/* Tab Switcher */}
                <div className="flex gap-2 mb-8 bg-white/5 p-1 rounded-xl w-fit border border-white/10">
                    <button
                        onClick={() => setActiveView('profile')}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeView === 'profile' ? 'bg-purple-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.3)]' : 'text-zinc-400 hover:text-white'}`}
                    >
                        <User size={16} /> Profile
                    </button>
                    <button
                        onClick={() => setActiveView('orders')}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${activeView === 'orders' ? 'bg-purple-600 text-white shadow-[0_0_20px_rgba(168,85,247,0.3)]' : 'text-zinc-400 hover:text-white'}`}
                    >
                        <ShoppingBag size={16} /> Orders
                        {pendingOrders > 0 && <span className="px-1.5 py-0.5 bg-yellow-500/20 text-yellow-400 text-[10px] font-bold rounded-full">{pendingOrders}</span>}
                    </button>
                </div>

                {/* Views */}
                <AnimatePresence mode="wait">
                    {activeView === 'profile' && (
                        <motion.div
                            key="profile"
                            initial={{ opacity: 0, x: -30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -30 }}
                            transition={{ duration: 0.3 }}
                            className="space-y-6"
                        >
                            {/* Profile Card */}
                            <div className="relative rounded-3xl overflow-hidden">
                                {/* Glassmorphic background */}
                                <div className="absolute inset-0 bg-gradient-to-br from-purple-900/30 via-[#0a0a0a]/80 to-blue-900/20 backdrop-blur-xl" />
                                <div className="absolute inset-0 border border-white/10 rounded-3xl" />

                                <div className="relative p-8 md:p-10">
                                    <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                                        {/* Avatar */}
                                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-[0_0_30px_rgba(168,85,247,0.4)] overflow-hidden flex-shrink-0">
                                            {profile?.avatar_url ? (
                                                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-3xl font-black text-white">{(profile?.full_name || user?.email || 'K').charAt(0).toUpperCase()}</span>
                                            )}
                                        </div>

                                        {/* Name & Status */}
                                        <div className="flex-1">
                                            <h2 className="text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-400">
                                                {profile?.full_name || 'KROSE Player'}
                                            </h2>
                                            <div className="flex items-center gap-3 mt-1">
                                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-zinc-300 to-zinc-500 text-sm font-bold">
                                                    {profile?.role === 'admin' ? '⚡ Admin' : '🎮 Member'}
                                                </span>
                                                <span className="text-zinc-600 text-xs">{user?.email}</span>
                                            </div>
                                        </div>

                                        {/* Edit Button */}
                                        <button
                                            onClick={openEditModal}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-bold text-zinc-300 hover:text-white transition-colors"
                                        >
                                            <Edit3 size={14} /> Edit Profile
                                        </button>
                                    </div>

                                    {/* Saved Player ID */}
                                    {profile?.saved_player_id && (
                                        <div className="mt-6 flex items-center gap-3 bg-white/5 rounded-xl px-5 py-3 border border-white/5 w-fit">
                                            <Gamepad2 className="w-4 h-4 text-purple-400" />
                                            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Player ID:</span>
                                            <span className="font-mono text-purple-300 font-bold">{profile.saved_player_id}</span>
                                            <button onClick={copyPlayerId} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
                                                {copiedPid ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-zinc-500" />}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                                <StatCard icon={<Zap className="w-5 h-5" />} label="KC Balance" value={`${profile?.kc_balance?.toLocaleString() || 0}`} color="purple" highlight />
                                <StatCard icon={<Package className="w-5 h-5" />} label="Lifetime Orders" value={orders.length.toString()} color="blue" />
                                <StatCard icon={<Crown className="w-5 h-5" />} label="Total KC Earned" value={totalKcEarned.toLocaleString()} color="yellow" />
                                <StatCard icon={<ShieldCheck className="w-5 h-5" />} label="Total Spent" value={`৳${totalSpent.toLocaleString()}`} color="green" />
                            </div>

                            {/* Quick Actions */}
                            <div className="flex flex-col sm:flex-row gap-4">
                                <Link href="/exchange" className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 rounded-2xl text-purple-300 font-bold transition-colors">
                                    <Zap size={18} /> Spend KC in Exchange
                                </Link>
                                <Link href="/?view=shop" className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-zinc-300 font-bold transition-colors">
                                    <ShoppingBag size={18} /> Top-Up Now
                                </Link>
                            </div>

                            {/* Sign Out */}
                            <button
                                onClick={handleSignOut}
                                className="flex items-center gap-2 px-5 py-3 text-zinc-500 hover:text-red-400 transition-colors text-sm font-bold"
                            >
                                <LogOut size={16} /> Sign Out
                            </button>
                        </motion.div>
                    )}

                    {activeView === 'orders' && (
                        <motion.div
                            key="orders"
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 30 }}
                            transition={{ duration: 0.3 }}
                            className="space-y-6"
                        >
                            {/* Quick Stats Row */}
                            <div className="grid grid-cols-3 gap-4">
                                <div className="p-4 rounded-2xl bg-yellow-900/10 border border-yellow-500/20 text-center">
                                    <p className="text-2xl font-black text-white">{pendingOrders}</p>
                                    <p className="text-[10px] font-bold text-yellow-400 uppercase tracking-wider">Pending</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-green-900/10 border border-green-500/20 text-center">
                                    <p className="text-2xl font-black text-white">{completedOrders}</p>
                                    <p className="text-[10px] font-bold text-green-400 uppercase tracking-wider">Completed</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-purple-900/10 border border-purple-500/20 text-center">
                                    <p className="text-2xl font-black text-white">৳{totalSpent.toLocaleString()}</p>
                                    <p className="text-[10px] font-bold text-purple-400 uppercase tracking-wider">Total Spent</p>
                                </div>
                            </div>

                            {/* Orders Table */}
                            <div className="rounded-3xl bg-white/5 border border-white/10 overflow-hidden backdrop-blur-sm">
                                <div className="p-6 border-b border-white/10 flex items-center justify-between">
                                    <h2 className="text-xl font-bold flex items-center gap-2">
                                        <Gamepad2 className="w-5 h-5 text-purple-500" /> Order History
                                    </h2>
                                    <span className="text-xs text-zinc-500">{orders.length} total</span>
                                </div>

                                {isLoadingOrders ? (
                                    <div className="p-10 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-zinc-500" /></div>
                                ) : orders.length === 0 ? (
                                    <div className="p-10 text-center text-zinc-500">No orders found. Go start your journey!</div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-white/5 text-zinc-400 text-xs uppercase tracking-wider">
                                                <tr>
                                                    <th className="p-4 font-bold">Package</th>
                                                    <th className="p-4 font-bold hidden md:table-cell">Player ID</th>
                                                    <th className="p-4 font-bold">Amount</th>
                                                    <th className="p-4 font-bold">Status</th>
                                                    <th className="p-4 font-bold hidden md:table-cell">Date</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                                {orders.map((order) => (
                                                    <tr key={order.id} className="hover:bg-white/5 transition-colors">
                                                        <td className="p-4">
                                                            <div className="font-bold text-white">
                                                                {order.packages?.amount_label || (order.payment_method === 'KC_EXCHANGE' ? '🎁 Reward Claim' : 'Package')}
                                                            </div>
                                                            {order.packages?.kc_reward ? <div className="text-xs text-purple-400">+{order.packages.kc_reward} KC</div> : null}
                                                        </td>
                                                        <td className="p-4 font-mono text-sm text-zinc-300 hidden md:table-cell">{order.player_id || '-'}</td>
                                                        <td className="p-4 font-bold text-white">{order.amount_paid > 0 ? `৳${order.amount_paid}` : 'KC'}</td>
                                                        <td className="p-4">{getStatusBadge(order.status)}</td>
                                                        <td className="p-4 text-sm text-zinc-500 hidden md:table-cell">{new Date(order.created_at).toLocaleDateString()}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Edit Profile Modal */}
            <AnimatePresence>
                {showEditModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl w-full max-w-md space-y-6 relative"
                        >
                            <button onClick={() => setShowEditModal(false)} className="absolute top-6 right-6 text-zinc-500 hover:text-white"><X size={20} /></button>
                            <h2 className="text-2xl font-bold">Edit Profile</h2>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Display Name</label>
                                    <input
                                        className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white"
                                        placeholder="Your name"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Avatar URL</label>
                                    <input
                                        className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white"
                                        placeholder="https://example.com/avatar.jpg"
                                        value={editAvatar}
                                        onChange={(e) => setEditAvatar(e.target.value)}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">
                                        <span className="flex items-center gap-2"><Gamepad2 size={14} /> Free Fire Player ID</span>
                                    </label>
                                    <input
                                        className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white font-mono"
                                        placeholder="e.g. 1234567890"
                                        value={editPlayerId}
                                        onChange={(e) => setEditPlayerId(e.target.value)}
                                    />
                                    <p className="text-xs text-zinc-600 mt-1">Save your ID so you don&apos;t have to type it every time you top up.</p>
                                </div>
                            </div>

                            <button
                                onClick={handleSaveProfile}
                                disabled={isSaving}
                                className="w-full py-4 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 transition-colors text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={16} />}
                                {isSaving ? 'SAVING...' : 'SAVE CHANGES'}
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <Footer />
        </div>
    );
}

// Stats Card Component
function StatCard({ icon, label, value, color, highlight }: { icon: React.ReactNode; label: string; value: string; color: string; highlight?: boolean }) {
    const colors: Record<string, string> = {
        purple: 'from-purple-500/20 to-purple-900/10 border-purple-500/20 text-purple-400',
        blue: 'from-blue-500/20 to-blue-900/10 border-blue-500/20 text-blue-400',
        yellow: 'from-yellow-500/20 to-yellow-900/10 border-yellow-500/20 text-yellow-400',
        green: 'from-green-500/20 to-green-900/10 border-green-500/20 text-green-400',
    };

    return (
        <div className={`p-5 rounded-2xl bg-gradient-to-br ${colors[color]} border backdrop-blur-xl relative overflow-hidden group transition-all hover:scale-[1.02]`}>
            {highlight && <div className="absolute inset-0 bg-purple-500/10 animate-pulse rounded-2xl" />}
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">{icon}<span className="text-[10px] font-bold tracking-wider uppercase">{label}</span></div>
                <div className={`text-2xl md:text-3xl font-black text-white`}>{value}</div>
            </div>
        </div>
    );
}
