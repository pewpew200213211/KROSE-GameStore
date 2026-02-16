"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { User } from "@supabase/supabase-js";

type Profile = {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    saved_player_id: string | null;
    kc_balance: number;
    role: string;
};

type AuthContextType = {
    user: User | null;
    profile: Profile | null;
    loading: boolean;
    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
    fetchProfile: (userId: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
    user: null,
    profile: null,
    loading: true,
    signInWithGoogle: async () => { },
    signOut: async () => { },
    fetchProfile: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Check active session
        const getSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            setUser(session?.user ?? null);
            if (session?.user) {
                await fetchProfile(session.user.id);
            }
            setLoading(false);
        };

        getSession();

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            setUser(session?.user ?? null);
            if (session?.user) {
                await fetchProfile(session.user.id);
            } else {
                setProfile(null);
            }
            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    const fetchProfile = async (userId: string) => {
        let { data, error } = await supabase
            .from('profiles')
            .select('*') // This will now fetch 'role' if it exists in DB
            .eq('id', userId)
            .single();

        if (error && (error.code === 'PGRST116' || error.details?.includes('0 rows'))) {
            // Profile doesn't exist, create it
            console.log("Creating new profile for user...");
            const { data: newProfile, error: createError } = await supabase
                .from('profiles')
                .insert([{ id: userId, full_name: 'New Player', kc_balance: 0, role: 'user' }])
                .select()
                .single();

            if (createError) {
                console.error('Error creating profile:', JSON.stringify(createError, null, 2));
            } else {
                setProfile(newProfile);
            }
        } else if (error) {
            console.error('Error fetching profile:', JSON.stringify(error, null, 2));
            if (error.code === '42P01') {
                console.error("Missing 'profiles' table. Please run the SQL setup script.");
            }
        } else {
            setProfile(data);
        }
    };

    const signInWithGoogle = async () => {
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback`, // Or implement callback route
            },
        });
    };

    const signOut = async () => {
        await supabase.auth.signOut();
    };

    return (
        <AuthContext.Provider value={{ user, profile, loading, signInWithGoogle, signOut, fetchProfile }}>
            {children}
        </AuthContext.Provider>
    );
};
