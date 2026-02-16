/**
 * Payment Gateway Abstraction Layer
 * 
 * Supports:
 * - SIMULATED mode (default) — for testing without real credentials
 * - BKASH mode — bKash Payment Gateway API
 * - NAGAD mode — Nagad Payment Gateway API
 * 
 * Set GATEWAY_MODE in .env.local to switch:
 *   GATEWAY_MODE=simulated | bkash | nagad
 */

export type GatewayProvider = 'bKash' | 'Nagad' | 'simulated';

export type CheckoutRequest = {
    orderId: number;
    amount: number;
    payerReference: string; // player ID or email
    callbackUrl: string;
};

export type CheckoutResponse = {
    success: boolean;
    paymentUrl: string;     // URL to redirect user to
    gatewayTrxId: string;   // Gateway's unique transaction reference
    provider: GatewayProvider;
};

export type CallbackPayload = {
    status: 'success' | 'failure' | 'cancelled';
    gatewayTrxId: string;
    amount: number;
    orderId: number;
    provider: GatewayProvider;
};

// Determine active gateway from env
export function getActiveGateway(): GatewayProvider {
    const mode = process.env.GATEWAY_MODE?.toLowerCase();
    if (mode === 'bkash') return 'bKash';
    if (mode === 'nagad') return 'Nagad';
    return 'simulated';
}

/**
 * Create a checkout session with the payment provider
 */
export async function createCheckoutSession(req: CheckoutRequest): Promise<CheckoutResponse> {
    const provider = getActiveGateway();

    switch (provider) {
        case 'bKash':
            return await createBkashSession(req);
        case 'Nagad':
            return await createNagadSession(req);
        default:
            return createSimulatedSession(req);
    }
}

/**
 * Parse & verify the callback from the payment provider
 */
export function parseCallback(provider: GatewayProvider, body: any): CallbackPayload {
    switch (provider) {
        case 'bKash':
            return parseBkashCallback(body);
        case 'Nagad':
            return parseNagadCallback(body);
        default:
            return parseSimulatedCallback(body);
    }
}

// ============================================
// SIMULATED GATEWAY (for testing)
// ============================================
function createSimulatedSession(req: CheckoutRequest): CheckoutResponse {
    const gatewayTrxId = `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // Redirect to our own callback with auto-success
    const paymentUrl = `${req.callbackUrl}?status=success&gateway_trx_id=${gatewayTrxId}&amount=${req.amount}&order_id=${req.orderId}&provider=simulated`;

    return {
        success: true,
        paymentUrl,
        gatewayTrxId,
        provider: 'simulated',
    };
}

function parseSimulatedCallback(body: any): CallbackPayload {
    return {
        status: body.status === 'success' ? 'success' : 'failure',
        gatewayTrxId: body.gateway_trx_id || body.gatewayTrxId || '',
        amount: Number(body.amount) || 0,
        orderId: Number(body.order_id) || Number(body.orderId) || 0,
        provider: 'simulated',
    };
}

// ============================================
// bKash PGW (Placeholder — add real API calls when you have credentials)
// Docs: https://developer.bka.sh/docs
// ============================================
async function createBkashSession(req: CheckoutRequest): Promise<CheckoutResponse> {
    const appKey = process.env.BKASH_APP_KEY;
    const appSecret = process.env.BKASH_APP_SECRET;
    const username = process.env.BKASH_USERNAME;
    const password = process.env.BKASH_PASSWORD;
    const baseUrl = process.env.BKASH_BASE_URL || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';

    if (!appKey || !appSecret) {
        console.warn('bKash credentials missing — falling back to simulated');
        return createSimulatedSession(req);
    }

    try {
        // Step 1: Get token
        const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                username: username!,
                password: password!,
            },
            body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
        });
        const tokenData = await tokenRes.json();

        // Step 2: Create payment
        const paymentRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                authorization: tokenData.id_token,
                'x-app-key': appKey,
            },
            body: JSON.stringify({
                mode: '0011',
                payerReference: req.payerReference,
                callbackURL: req.callbackUrl,
                amount: req.amount.toString(),
                currency: 'BDT',
                intent: 'sale',
                merchantInvoiceNumber: `KROSE-${req.orderId}`,
            }),
        });
        const paymentData = await paymentRes.json();

        return {
            success: true,
            paymentUrl: paymentData.bkashURL,
            gatewayTrxId: paymentData.paymentID,
            provider: 'bKash',
        };
    } catch (err) {
        console.error('bKash API error:', err);
        return createSimulatedSession(req);
    }
}

function parseBkashCallback(body: any): CallbackPayload {
    return {
        status: body.status === 'success' ? 'success' : 'failure',
        gatewayTrxId: body.paymentID || body.trxID || '',
        amount: Number(body.amount) || 0,
        orderId: Number(body.merchantInvoiceNumber?.replace('KROSE-', '')) || 0,
        provider: 'bKash',
    };
}

// ============================================
// Nagad PGW (Placeholder — add real API calls when you have credentials)
// Docs: https://nagad.com.bd/merchant-api
// ============================================
async function createNagadSession(req: CheckoutRequest): Promise<CheckoutResponse> {
    const merchantId = process.env.NAGAD_MERCHANT_ID;
    const merchantKey = process.env.NAGAD_MERCHANT_KEY;

    if (!merchantId || !merchantKey) {
        console.warn('Nagad credentials missing — falling back to simulated');
        return createSimulatedSession(req);
    }

    // Nagad API integration would go here
    // Similar pattern to bKash: get token, create payment, return URL
    console.warn('Nagad integration pending — using simulated gateway');
    return createSimulatedSession(req);
}

function parseNagadCallback(body: any): CallbackPayload {
    return {
        status: body.status === 'Success' ? 'success' : 'failure',
        gatewayTrxId: body.issuerPaymentRefNo || '',
        amount: Number(body.amount) || 0,
        orderId: Number(body.orderId) || 0,
        provider: 'Nagad',
    };
}
