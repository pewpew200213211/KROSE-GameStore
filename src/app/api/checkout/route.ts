import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { createCheckoutSession, getActiveGateway } from '@/lib/gateway';

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (() => {
        const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
        return sk && !sk.includes('YOUR_') && sk.length > 20 ? sk : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    })()
);

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { packageId, playerId, userId } = body;

        if (!packageId || !playerId) {
            return NextResponse.json({ error: 'Missing packageId or playerId' }, { status: 400 });
        }

        // 1. Fetch package details
        const { data: pkg, error: pkgError } = await supabaseAdmin
            .from('packages')
            .select('*')
            .eq('id', packageId)
            .single();

        if (pkgError || !pkg) {
            return NextResponse.json({ error: 'Package not found' }, { status: 404 });
        }

        // 2. Create order in DB (status: Processing)
        const { data: order, error: orderError } = await supabaseAdmin
            .from('orders')
            .insert({
                user_id: userId || null,
                package_id: packageId,
                player_id: playerId,
                amount_paid: pkg.price_bdt,
                status: 'Processing',
                payment_method: `GATEWAY_${getActiveGateway().toUpperCase()}`,
                transaction_id: null, // Will be updated by callback
            })
            .select()
            .single();

        if (orderError || !order) {
            return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
        }

        // 3. Create checkout session with gateway
        const origin = request.headers.get('origin') || request.nextUrl.origin;
        const checkout = await createCheckoutSession({
            orderId: order.id,
            amount: pkg.price_bdt,
            payerReference: playerId,
            callbackUrl: `${origin}/api/callback`,
        });

        return NextResponse.json({
            success: true,
            paymentUrl: checkout.paymentUrl,
            orderId: order.id,
            gatewayTrxId: checkout.gatewayTrxId,
            provider: checkout.provider,
        });

    } catch (err: any) {
        console.error('Checkout error:', err);
        return NextResponse.json({ error: err.message || 'Checkout failed' }, { status: 500 });
    }
}
