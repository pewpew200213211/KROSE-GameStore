import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

// Server-side Supabase — prefers service role key, falls back to anon key
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasServiceKey = serviceKey && !serviceKey.includes('YOUR_') && serviceKey.length > 20;

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    hasServiceKey ? serviceKey : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Webhook secret for authentication
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'krose-bridge-2026';

export async function POST(request: NextRequest) {
    try {
        // 1. Authenticate the request
        const authHeader = request.headers.get('authorization');
        if (authHeader !== `Bearer ${WEBHOOK_SECRET}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 2. Parse body — expects { trx_id, amount, source? }
        const body = await request.json();
        const { trx_id, amount, source } = body;

        if (!trx_id || !amount) {
            return NextResponse.json({ error: 'Missing trx_id or amount' }, { status: 400 });
        }

        // 3. Find matching Pending order
        const { data: order, error: findError } = await supabaseAdmin
            .from('orders')
            .select('*, package:packages(price_bdt, kc_reward)')
            .eq('transaction_id', trx_id)
            .eq('status', 'Pending')
            .maybeSingle();

        if (findError) {
            console.error('DB query error:', findError);
            return NextResponse.json({ error: 'Database error' }, { status: 500 });
        }

        if (!order) {
            return NextResponse.json({
                status: 'no_match',
                message: `No pending order found for TrxID: ${trx_id}`
            }, { status: 404 });
        }

        // 4. Verify amount matches package price
        const expectedAmount = order.package?.price_bdt || order.amount_paid;
        if (Math.abs(Number(amount) - expectedAmount) > 1) {
            // Allow ±1 BDT tolerance for rounding
            return NextResponse.json({
                status: 'amount_mismatch',
                message: `Expected ৳${expectedAmount}, received ৳${amount}`,
                order_id: order.id
            }, { status: 400 });
        }

        // 5. Auto-approve: grant KC + mark Completed
        const kcReward = order.package?.kc_reward || 0;

        if (order.user_id && kcReward > 0) {
            const { error: rpcError } = await supabaseAdmin.rpc('increment_kc_balance', {
                user_id_param: order.user_id,
                amount_param: kcReward
            });
            if (rpcError) {
                console.error('KC grant failed:', rpcError);
                // Continue — still mark order complete, KC can be fixed manually
            }
        }

        // 6. Update order status
        const { error: updateError } = await supabaseAdmin
            .from('orders')
            .update({
                status: 'Completed',
                // Store verification metadata
            })
            .eq('id', order.id);

        if (updateError) {
            console.error('Order update failed:', updateError);
            return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
        }

        // 7. Success — Supabase Realtime will automatically push the status change
        // to the user's dashboard, triggering the toast notification
        return NextResponse.json({
            status: 'auto_approved',
            order_id: order.id,
            trx_id: trx_id,
            kc_granted: kcReward,
            source: source || 'webhook',
            message: `Order #${order.id} auto-verified and completed`
        });

    } catch (err: any) {
        console.error('Webhook error:', err);
        return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
    }
}

// Health check — useful for testing if the endpoint is live
export async function GET() {
    return NextResponse.json({
        status: 'bridge_online',
        message: 'KROSE Verification Bridge is active',
        timestamp: new Date().toISOString()
    });
}
