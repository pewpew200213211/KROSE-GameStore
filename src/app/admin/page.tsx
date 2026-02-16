'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader2, Package, ShoppingCart, Check, X, Plus, Trash, Edit, LayoutDashboard, LogOut, TrendingUp, DollarSign, ArrowLeft, Bell, BellOff, Gift } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import AdminGuard from '@/components/AdminGuard';
import Link from 'next/link';

// KROSE Pulse Loader
const KroseLoader = () => (
    <div className="flex flex-col items-center justify-center gap-4">
        <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-purple-500/20 border-t-purple-500 animate-spin" />
            <div className="absolute inset-2 rounded-full border-4 border-white/10 border-b-white/50 animate-spin-slow" />
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
            </div>
        </div>
        <p className="text-[10px] font-bold tracking-[0.3em] text-purple-500/50 animate-pulse">SYNCING</p>
    </div>
);

// --- Types ---
type PackageItem = { id: number; category: string; amount_label: string; price_bdt: number; kc_reward: number; is_active: boolean; };
type OrderItem = { id: number; user_id: string; player_id: string; status: string; created_at: string; transaction_id?: string; payment_method?: string; package: PackageItem | null; profiles: { email: string } | null; };
type RewardItem = { id: number; title: string; description: string; kc_cost: number; image_url: string; is_active: boolean; };

// --- Sound Utility ---
function playNotificationSound() {
    try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.4);
    } catch (e) { console.warn('Sound failed:', e); }
}

export default function AdminDashboard() {
    const { user, loading, signOut } = useAuth();
    const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'packages' | 'rewards'>('overview');

    // Data State
    const [orders, setOrders] = useState<OrderItem[]>([]);
    const [packages, setPackages] = useState<PackageItem[]>([]);
    const [rewards, setRewards] = useState<RewardItem[]>([]);
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [stats, setStats] = useState({ revenue: 0, pending: 0, kc: 0 });

    // Form State (Package)
    const [isEditing, setIsEditing] = useState<PackageItem | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [formData, setFormData] = useState<Partial<PackageItem>>({ category: 'Diamond', amount_label: '', price_bdt: 0, kc_reward: 0, is_active: true });

    // Reward Form State
    const [isEditingReward, setIsEditingReward] = useState<RewardItem | null>(null);
    const [isAddingReward, setIsAddingReward] = useState(false);
    const [rewardFormData, setRewardFormData] = useState<Partial<RewardItem>>({ title: '', description: '', kc_cost: 0, image_url: '', is_active: true });

    // Notification State
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const orderCountRef = useRef(0);
    const isFirstLoad = useRef(true);

    // Request browser notification permission
    useEffect(() => {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // --- Fetch Data ---
    const fetchLiveStats = async () => {
        try {
            const { data, error } = await supabase.from('admin_dashboard_stats').select('*').single();
            if (data && !error) {
                setStats({ revenue: data.total_revenue ?? 0, pending: data.pending_count ?? 0, kc: data.kc_total ?? 0 });
            } else if (error) {
                console.warn('Stats view not available, using fallback:', error.message);
                const { count: pendingCount } = await supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'Pending');
                setStats(prev => ({ ...prev, pending: pendingCount ?? 0 }));
            }
        } catch (e) { console.warn('Stats fetch failed (non-critical):', e); }
    };

    const fetchData = async () => {
        setIsLoadingData(true);
        setError(null);
        try {
            fetchLiveStats();

            const { data: ordersData, error: ordersError } = await supabase
                .from('orders')
                .select('*, package:packages(*), profiles:user_id(email)')
                .order('created_at', { ascending: false });
            if (ordersError) throw ordersError;
            if (ordersData) {
                setOrders(ordersData as any);
                orderCountRef.current = ordersData.length;
                isFirstLoad.current = false;
            }

            const { data: packagesData, error: packagesError } = await supabase
                .from('packages').select('*').order('id', { ascending: true });
            if (packagesError) throw packagesError;
            if (packagesData) setPackages(packagesData);

            // Fetch rewards (safe — table may not exist)
            try {
                const { data: rewardsData } = await supabase
                    .from('exchange_rewards').select('*').order('kc_cost', { ascending: true });
                if (rewardsData) setRewards(rewardsData);
            } catch { /* table doesn't exist yet */ }

        } catch (err: any) {
            console.error("Fetch Error:", err);
            setError(err.message || "Failed to load data");
        } finally {
            setIsLoadingData(false);
        }
    };

    useEffect(() => { if (user) fetchData(); }, [user]);

    // --- Real-Time Sync with Sound + Browser Notifications ---
    useEffect(() => {
        fetchLiveStats();

        const channel = supabase
            .channel('admin_sync')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
                // New order arrived
                if (!isFirstLoad.current) {
                    if (soundEnabled) playNotificationSound();
                    if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification('🔔 New Order!', {
                            body: `Player: ${(payload.new as any).player_id || 'Unknown'} — TrxID: ${(payload.new as any).transaction_id || 'N/A'}`,
                            icon: '/favicon.ico',
                        });
                    }
                }
                // Refresh orders list
                fetchLiveStats();
                supabase.from('orders').select('*, package:packages(*), profiles:user_id(email)').order('created_at', { ascending: false })
                    .then(({ data }) => { if (data) setOrders(data as any); });
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, () => {
                fetchLiveStats();
                supabase.from('orders').select('*, package:packages(*), profiles:user_id(email)').order('created_at', { ascending: false })
                    .then(({ data }) => { if (data) setOrders(data as any); });
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [soundEnabled]);

    // --- Action Handlers ---
    const handleApproveOrder = async (orderId: number, userId: string, kcReward: number, packagePrice: number) => {
        if (!confirm(`Approve Order #${orderId} and grant ${kcReward} KC?`)) return;
        try {
            setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'Completed' } : o));
            setStats(prev => ({ ...prev, pending: prev.pending - 1, revenue: prev.revenue + packagePrice, kc: prev.kc + kcReward }));

            if (userId) {
                const { error: rpcError } = await supabase.rpc('increment_kc_balance', { user_id_param: userId, amount_param: kcReward });
                if (rpcError) throw rpcError;
            }
            const { error: orderError } = await supabase.from('orders').update({ status: 'Completed' }).eq('id', orderId);
            if (orderError) throw orderError;
        } catch (err: any) {
            console.error(err);
            alert("Error: " + err.message);
            fetchData();
        }
    };

    const handleCancelOrder = async (orderId: number) => {
        if (!confirm(`Cancel Order #${orderId}?`)) return;
        await supabase.from('orders').update({ status: 'Cancelled' }).eq('id', orderId);
        fetchData();
    };

    const handleSavePackage = async () => {
        try {
            const { id, ...rawPayload } = formData as any;
            const payload = { ...rawPayload, title: rawPayload.amount_label || 'Package', diamonds: rawPayload.price_bdt || 0 };
            let result;
            if (isEditing) { result = await supabase.from('packages').update(payload).eq('id', isEditing.id); }
            else { result = await supabase.from('packages').insert(payload); }
            if (result.error) {
                alert(result.error.code === '42501' ? 'Permission denied. Run fix_admin_permissions.sql in Supabase.' : `Save failed: ${result.error.message}`);
                return;
            }
            setIsAdding(false); setIsEditing(null); fetchData();
        } catch (err: any) {
            alert(`Failed to save: ${err?.message || 'Unknown error'}`);
        }
    };

    const handleDeletePackage = async (id: number) => {
        if (!confirm("Delete this package?")) return;
        await supabase.from('packages').delete().eq('id', id);
        fetchData();
    };

    // --- Reward Handlers ---
    const handleSaveReward = async () => {
        try {
            const { id, ...payload } = rewardFormData as any;
            let result;
            if (isEditingReward) { result = await supabase.from('exchange_rewards').update(payload).eq('id', isEditingReward.id); }
            else { result = await supabase.from('exchange_rewards').insert(payload); }
            if (result.error) {
                alert(`Save failed: ${result.error.message}`);
                return;
            }
            setIsAddingReward(false); setIsEditingReward(null); fetchData();
        } catch (err: any) {
            alert(`Failed to save reward: ${err?.message || 'Unknown error'}`);
        }
    };

    const handleDeleteReward = async (id: number) => {
        if (!confirm("Delete this reward?")) return;
        await supabase.from('exchange_rewards').delete().eq('id', id);
        fetchData();
    };

    // --- Safety Timeout ---
    const [showTimeout, setShowTimeout] = useState(false);
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (loading) { timer = setTimeout(() => setShowTimeout(true), 5000); }
        return () => clearTimeout(timer);
    }, [loading]);

    if (loading) return (
        <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center">
            <KroseLoader />
            {showTimeout && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 flex flex-col items-center gap-3">
                    <p className="text-zinc-500 text-xs">Connection is taking longer than usual...</p>
                    <button onClick={() => window.location.reload()} className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-xs font-bold hover:bg-white/10 transition-colors">RELOAD PAGE</button>
                    <button onClick={async () => { await signOut(); window.location.reload(); }} className="text-red-500/50 text-[10px] uppercase tracking-widest hover:text-red-500 transition-colors">Sign Out & Reset</button>
                </motion.div>
            )}
        </div>
    );

    return (
        <AdminGuard>
            <div className="min-h-screen bg-[#050505] text-white flex">

                {/* Sidebar */}
                <div className="w-64 fixed h-full border-r border-white/10 bg-[#0a0a0a]/50 backdrop-blur-xl p-6 flex flex-col z-20">
                    <Link href="/" className="fixed top-32 left-12 p-2 rounded-full hover:bg-white/10 text-zinc-500 hover:text-white transition-colors z-50">
                        <ArrowLeft size={20} />
                    </Link>

                    <div className="mb-10 pt-4">
                        <h1 className="text-2xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-zinc-500">KROSE</h1>
                        <p className="text-[10px] font-bold tracking-[0.3em] text-purple-500">ADMIN</p>
                    </div>

                    <nav className="space-y-2 flex-1 relative z-50">
                        <SidebarItem icon={<LayoutDashboard size={18} />} label="Overview" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
                        <SidebarItem icon={<ShoppingCart size={18} />} label="Orders" active={activeTab === 'orders'} onClick={() => setActiveTab('orders')} badge={stats.pending > 0 ? stats.pending : undefined} />
                        <SidebarItem icon={<Package size={18} />} label="Packages" active={activeTab === 'packages'} onClick={() => setActiveTab('packages')} />
                        <SidebarItem icon={<Gift size={18} />} label="Rewards" active={activeTab === 'rewards'} onClick={() => setActiveTab('rewards')} />
                    </nav>

                    {/* Sound Toggle */}
                    <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all mb-2 ${soundEnabled ? 'text-green-400 bg-green-500/10' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}
                    >
                        {soundEnabled ? <Bell size={18} /> : <BellOff size={18} />}
                        {soundEnabled ? 'Alerts ON' : 'Alerts OFF'}
                    </button>

                    <button onClick={signOut} className="flex items-center gap-3 px-4 py-3 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors text-sm font-bold">
                        <LogOut size={18} /> Sign Out
                    </button>
                </div>

                {/* Main Content */}
                <div className="flex-1 ml-64 p-8 pt-48">

                    {error && (
                        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/50 flex items-center gap-3 text-red-400">
                            <div className="p-2 bg-red-500/20 rounded-full"><X size={16} /></div>
                            <div>
                                <p className="font-bold text-sm">Data Load Failed</p>
                                <p className="text-xs font-mono">{error}</p>
                            </div>
                            <button onClick={fetchData} className="ml-auto px-4 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-400">RETRY</button>
                        </div>
                    )}

                    {/* OVERVIEW TAB */}
                    {activeTab === 'overview' && (
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                            <header>
                                <h2 className="text-3xl font-bold">Dashboard Overview</h2>
                                <p className="text-zinc-500">Real-time stats and performance.</p>
                            </header>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <StatCard title="Total Revenue" value={`৳${stats.revenue.toLocaleString()}`} icon={<DollarSign className="text-green-400" />} />
                                <StatCard title="Pending Orders" value={stats.pending.toString()} icon={<ShoppingCart className="text-yellow-400" />} />
                                <StatCard title="KC Distributed" value={stats.kc.toLocaleString()} icon={<TrendingUp className="text-purple-400" />} />
                            </div>
                        </motion.div>
                    )}

                    {/* ORDERS TAB */}
                    {activeTab === 'orders' && (
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                            <header className="flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-bold">Orders</h2>
                                    <p className="text-zinc-500">Manage pending transactions.</p>
                                </div>
                            </header>
                            <div className="bg-[#0a0a0a] rounded-3xl border border-white/10 overflow-hidden shadow-[0_0_50px_-12px_rgba(168,85,247,0.15)] max-h-[60vh] overflow-y-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="text-zinc-500 text-xs tracking-widest uppercase border-b border-white/5 bg-white/5">
                                            <th className="p-4">ID</th>
                                            <th className="p-4">User</th>
                                            <th className="p-4">Player ID</th>
                                            <th className="p-4">Package</th>
                                            <th className="p-4">TrxID</th>
                                            <th className="p-4">Status</th>
                                            <th className="p-4 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orders.map((order) => (
                                            <tr key={order.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                                <td className="p-4 font-mono text-xs opacity-50">#{order.id}</td>
                                                <td className="p-4 text-sm">
                                                    <div className="text-white">{order.profiles?.email || 'Guest'}</div>
                                                    <div className="text-xs text-zinc-500">{order.user_id?.slice(0, 8)}...</div>
                                                </td>
                                                <td className="p-4 font-mono text-purple-300">{order.player_id}</td>
                                                <td className="p-4">
                                                    {order.package ? (
                                                        <div className="flex flex-col">
                                                            <span className="font-bold">{order.package.amount_label}</span>
                                                            <span className="text-xs text-zinc-500">৳{order.package.price_bdt}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-purple-400">
                                                            {order.payment_method === 'KC_EXCHANGE' ? '🎁 KC Exchange' : 'Deleted'}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-4 font-mono text-xs text-yellow-500/80">{order.transaction_id || 'N/A'}</td>
                                                <td className="p-4">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase ${order.status === 'Completed' ? 'bg-green-500/20 text-green-400' : order.status === 'Pending' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'}`}>
                                                        {order.status}
                                                    </span>
                                                </td>
                                                <td className="p-4 flex gap-2 justify-end">
                                                    {order.status === 'Pending' && (
                                                        <>
                                                            <button onClick={() => handleApproveOrder(order.id, order.user_id, order.package?.kc_reward || 0, order.package?.price_bdt || 0)} className="p-2 bg-green-500/10 text-green-400 hover:bg-green-500 hover:text-white rounded-lg transition-colors" title="Approve">
                                                                <Check size={16} />
                                                            </button>
                                                            <button onClick={() => handleCancelOrder(order.id)} className="p-2 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-colors" title="Cancel">
                                                                <X size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                    )}

                    {/* PACKAGES TAB */}
                    {activeTab === 'packages' && (
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                            <header className="flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-bold">Packages</h2>
                                    <p className="text-zinc-500">Manage store inventory.</p>
                                </div>
                                <button onClick={() => { setIsAdding(true); setIsEditing(null); setFormData({ category: 'Diamond', amount_label: '', price_bdt: 0, kc_reward: 0, is_active: true }); }} className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-full font-bold text-xs hover:bg-purple-500 transition-colors shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                                    <Plus size={16} /> ADD PACKAGE
                                </button>
                            </header>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {packages.map((pkg) => (
                                    <div key={pkg.id} className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 transition-colors group relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                            <button onClick={() => { setIsEditing(pkg); setFormData(pkg); setIsAdding(true); }} className="p-2 bg-black/50 hover:bg-blue-500/20 text-blue-400 rounded-lg"><Edit size={14} /></button>
                                            <button onClick={() => handleDeletePackage(pkg.id)} className="p-2 bg-black/50 hover:bg-red-500/20 text-red-400 rounded-lg"><Trash size={14} /></button>
                                        </div>
                                        <div className="mb-4">
                                            <span className={`text-[10px] font-bold px-2 py-1 rounded border ${pkg.is_active ? 'border-green-500/50 text-green-400' : 'border-red-500/50 text-red-400'}`}>{pkg.is_active ? 'ACTIVE' : 'HIDDEN'}</span>
                                        </div>
                                        <h3 className="text-2xl font-black mb-1">{pkg.amount_label}</h3>
                                        <p className="text-xs text-zinc-400 mb-6 uppercase tracking-wider">{pkg.category}</p>
                                        <div className="flex justify-between items-end border-t border-white/10 pt-4">
                                            <div className="text-3xl font-bold tracking-tighter">৳{pkg.price_bdt}</div>
                                            <div className="text-xs font-bold bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-full">+{pkg.kc_reward} KC</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* REWARDS TAB */}
                    {activeTab === 'rewards' && (
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                            <header className="flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-bold">Exchange Rewards</h2>
                                    <p className="text-zinc-500">Manage items users can claim with KC.</p>
                                </div>
                                <button onClick={() => { setIsAddingReward(true); setIsEditingReward(null); setRewardFormData({ title: '', description: '', kc_cost: 0, image_url: '', is_active: true }); }} className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-full font-bold text-xs hover:bg-purple-500 transition-colors shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                                    <Plus size={16} /> ADD REWARD
                                </button>
                            </header>

                            {rewards.length === 0 ? (
                                <div className="p-16 text-center rounded-3xl border border-dashed border-white/10">
                                    <Gift className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                                    <p className="text-zinc-500 mb-2">No rewards yet</p>
                                    <p className="text-xs text-zinc-600">Create the <code className="text-purple-400">exchange_rewards</code> table in Supabase, then add rewards here.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {rewards.map((reward) => (
                                        <div key={reward.id} className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 transition-colors group relative overflow-hidden">
                                            <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                                <button onClick={() => { setIsEditingReward(reward); setRewardFormData(reward); setIsAddingReward(true); }} className="p-2 bg-black/50 hover:bg-blue-500/20 text-blue-400 rounded-lg"><Edit size={14} /></button>
                                                <button onClick={() => handleDeleteReward(reward.id)} className="p-2 bg-black/50 hover:bg-red-500/20 text-red-400 rounded-lg"><Trash size={14} /></button>
                                            </div>
                                            <div className="mb-4">
                                                <span className={`text-[10px] font-bold px-2 py-1 rounded border ${reward.is_active ? 'border-green-500/50 text-green-400' : 'border-red-500/50 text-red-400'}`}>{reward.is_active ? 'ACTIVE' : 'HIDDEN'}</span>
                                            </div>
                                            <div className="flex items-center gap-3 mb-4">
                                                {reward.image_url ? (
                                                    <img src={reward.image_url} alt={reward.title} className="w-12 h-12 rounded-xl object-cover" />
                                                ) : (
                                                    <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center"><Gift className="text-purple-400" /></div>
                                                )}
                                                <div>
                                                    <h3 className="text-xl font-black">{reward.title}</h3>
                                                    <p className="text-xs text-zinc-400">{reward.description}</p>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-end border-t border-white/10 pt-4">
                                                <div className="text-2xl font-bold text-purple-400">{reward.kc_cost} KC</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    )}
                </div>

                {/* Package Edit/Add Modal */}
                <AnimatePresence>
                    {(isAdding || isEditing) && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                            <div className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl w-full max-w-md space-y-6 relative">
                                <button onClick={() => { setIsAdding(false); setIsEditing(null); }} className="absolute top-6 right-6 text-zinc-500 hover:text-white"><X size={20} /></button>
                                <h2 className="text-2xl font-bold">{isEditing ? 'Edit Package' : 'New Package'}</h2>
                                <div className="space-y-4">
                                    <label className="block text-xs font-bold text-zinc-500 uppercase">Category</label>
                                    <select className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}>
                                        <option value="Diamond">Diamond Top-Up</option>
                                        <option value="Weekly">Weekly Membership</option>
                                        <option value="Monthly">Monthly Membership</option>
                                        <option value="Level Up">Level Up Pass</option>
                                    </select>
                                    <label className="block text-xs font-bold text-zinc-500 uppercase">Label</label>
                                    <input className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" placeholder="e.g. 100 Diamonds" value={formData.amount_label} onChange={(e) => setFormData({ ...formData, amount_label: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Price (BDT)</label>
                                            <input type="number" className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" value={formData.price_bdt} onChange={(e) => setFormData({ ...formData, price_bdt: Number(e.target.value) })} />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">KC Reward</label>
                                            <input type="number" className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" value={formData.kc_reward} onChange={(e) => setFormData({ ...formData, kc_reward: Number(e.target.value) })} />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 pt-2">
                                        <input type="checkbox" id="isActive" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="w-5 h-5 accent-purple-500" />
                                        <label htmlFor="isActive" className="text-sm font-bold">Active / Visible in Store</label>
                                    </div>
                                </div>
                                <button onClick={handleSavePackage} className="w-full py-4 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 transition-colors text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                                    {isEditing ? 'UPDATE PACKAGE' : 'CREATE PACKAGE'}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Reward Edit/Add Modal */}
                <AnimatePresence>
                    {(isAddingReward || isEditingReward) && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                            <div className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl w-full max-w-md space-y-6 relative">
                                <button onClick={() => { setIsAddingReward(false); setIsEditingReward(null); }} className="absolute top-6 right-6 text-zinc-500 hover:text-white"><X size={20} /></button>
                                <h2 className="text-2xl font-bold">{isEditingReward ? 'Edit Reward' : 'New Reward'}</h2>
                                <div className="space-y-4">
                                    <label className="block text-xs font-bold text-zinc-500 uppercase">Title</label>
                                    <input className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" placeholder="e.g. Mini Top-up" value={rewardFormData.title} onChange={(e) => setRewardFormData({ ...rewardFormData, title: e.target.value })} />
                                    <label className="block text-xs font-bold text-zinc-500 uppercase">Description</label>
                                    <input className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" placeholder="e.g. Get 50 Diamonds instantly" value={rewardFormData.description} onChange={(e) => setRewardFormData({ ...rewardFormData, description: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">KC Cost</label>
                                            <input type="number" className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" value={rewardFormData.kc_cost} onChange={(e) => setRewardFormData({ ...rewardFormData, kc_cost: Number(e.target.value) })} />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Image URL</label>
                                            <input className="w-full p-4 bg-white/5 rounded-xl border border-white/10 outline-none focus:border-purple-500 text-white" placeholder="https://..." value={rewardFormData.image_url || ''} onChange={(e) => setRewardFormData({ ...rewardFormData, image_url: e.target.value })} />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 pt-2">
                                        <input type="checkbox" id="isActiveReward" checked={rewardFormData.is_active} onChange={(e) => setRewardFormData({ ...rewardFormData, is_active: e.target.checked })} className="w-5 h-5 accent-purple-500" />
                                        <label htmlFor="isActiveReward" className="text-sm font-bold">Active / Visible in Exchange</label>
                                    </div>
                                </div>
                                <button onClick={handleSaveReward} className="w-full py-4 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 transition-colors text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                                    {isEditingReward ? 'UPDATE REWARD' : 'CREATE REWARD'}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </AdminGuard>
    );
}

function SidebarItem({ label, icon, active, onClick, badge }: { label: string, icon: any, active: boolean, onClick: () => void, badge?: number }) {
    return (
        <button
            onClick={onClick}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${active ? 'bg-purple-600/10 text-purple-400 border border-purple-500/20' : 'text-zinc-400 hover:text-white hover:bg-white/5'}`}
        >
            {icon} {label}
            {badge !== undefined && badge > 0 && (
                <span className="ml-auto px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-[10px] font-bold rounded-full">{badge}</span>
            )}
        </button>
    );
}

function StatCard({ title, value, icon }: { title: string, value: string, icon: any }) {
    return (
        <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-white/10 flex items-center gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">{icon}</div>
            <div>
                <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">{title}</p>
                <div className="text-2xl font-black mt-1">{value}</div>
            </div>
        </div>
    );
}
