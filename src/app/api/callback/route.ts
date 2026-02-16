import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { parseCallback, getActiveGateway } from '@/lib/gateway';

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (() => {
        const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
        return sk && !sk.includes('YOUR_') && sk.length > 20 ? sk : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    })()
);

// GET — handles redirect-based callbacks (simulated gateway, bKash redirect)
export async function GET(request: NextRequest) {
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    return handleCallback(params, request);
}

// POST — handles webhook-based callbacks (Nagad, some bKash modes)
export async function POST(request: NextRequest) {
    const body = await request.json();
    return handleCallback(body, request);
}

async function handleCallback(data: any, request: NextRequest) {
    try {
        const provider = data.provider || getActiveGateway();
        const callback = parseCallback(provider, data);

        if (!callback.orderId) {
            // Redirect to home with error
            return NextResponse.redirect(new URL('/?payment=error&reason=missing_order', request.url));
        }

        if (callback.status !== 'success') {
            // Payment failed or cancelled — update order
            await supabaseAdmin
                .from('orders')
                .update({ status: 'Cancelled', transaction_id: callback.gatewayTrxId || null })
                .eq('id', callback.orderId);

            return NextResponse.redirect(new URL(`/?payment=failed&order=${callback.orderId}`, request.url));
        }

        // SUCCESS FLOW
        // 1. Get order details
        const { data: order } = await supabaseAdmin
            .from('orders')
            .select('*, package:packages(kc_reward)')
            .eq('id', callback.orderId)
            .single();

        if (!order) {
            return NextResponse.redirect(new URL('/?payment=error&reason=order_not_found', request.url));
        }

        // 2. Grant KC
        const kcReward = order.package?.kc_reward || 0;
        if (order.user_id && kcReward > 0) {
            await supabaseAdmin.rpc('increment_kc_balance', {
                user_id_param: order.user_id,
                amount_param: kcReward,
            });
        }

        // 3. Mark order completed
        await supabaseAdmin
            .from('orders')
            .update({
                status: 'Completed',
                transaction_id: callback.gatewayTrxId,
            })
            .eq('id', callback.orderId);

        // 4. Redirect to dashboard with success
        return NextResponse.redirect(
            new URL(`/dashboard?payment=success&kc=${kcReward}&order=${callback.orderId}`, request.url)
        );

    } catch (err: any) {
        console.error('Callback error:', err);
        return NextResponse.redirect(new URL('/?payment=error', request.url));
    }
}
