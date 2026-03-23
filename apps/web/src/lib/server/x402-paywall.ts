// @deprecated — this module is unused (no imports found). Kept for reference; safe to delete.
/**
 * x402 server-side paywall for SvelteKit +server.ts endpoints.
 *
 * Uses @x402/core server abstractions with thirdweb facilitator for Celo.
 * Pattern: wrap your handler with withPaywall() to add 402 payment gate.
 */
import { USDC_ADDRESS, CAIP2_NETWORK } from '$lib/network';
import { supabaseAdmin } from './supabase.server';

const NETWORK = CAIP2_NETWORK;

// Thirdweb facilitator URL for Celo
const FACILITATOR_URL = 'https://x402.org/facilitator';

interface PaywallConfig {
	/** Price in USDC (e.g. "0.01" for 1 cent) */
	price: string;
	/** Wallet address to receive payment */
	payTo: string;
	/** Description shown to payer */
	description?: string;
	/** Service ID for tracking in x402_payments table */
	serviceId?: string;
}

interface PaymentRequirements {
	scheme: string;
	network: string;
	maxAmountRequired: string;
	resource: string;
	description: string;
	mimeType: string;
	payTo: string;
	maxTimeoutSeconds: number;
	asset: string;
	extra: Record<string, unknown>;
}

/**
 * Check for x402 payment in request headers.
 * Returns null if no payment needed (payment is valid),
 * or a 402 Response if payment is required.
 */
export async function checkPayment(
	request: Request,
	config: PaywallConfig,
): Promise<{ paid: false; response: Response } | { paid: true; paymentData: string }> {
	const paymentData =
		request.headers.get('PAYMENT-SIGNATURE') ||
		request.headers.get('X-PAYMENT');

	if (!paymentData) {
		// No payment — return 402
		const requirements: PaymentRequirements = {
			scheme: 'exact',
			network: NETWORK,
			maxAmountRequired: parseUsdcAmount(config.price),
			resource: request.url,
			description: config.description || 'Service payment',
			mimeType: 'application/json',
			payTo: config.payTo,
			maxTimeoutSeconds: 300,
			asset: USDC_ADDRESS,
			extra: {},
		};

		return {
			paid: false,
			response: new Response(
				JSON.stringify({
					error: 'Payment Required',
					paymentRequirements: requirements,
				}),
				{
					status: 402,
					headers: {
						'Content-Type': 'application/json',
						'PAYMENT-REQUIRED': JSON.stringify(requirements),
					},
				},
			),
		};
	}

	// Has payment data — verify via facilitator
	try {
		const verifyRes = await fetch(`${FACILITATOR_URL}/verify`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				paymentPayload: paymentData,
				paymentRequirements: {
					scheme: 'exact',
					network: NETWORK,
					maxAmountRequired: parseUsdcAmount(config.price),
					resource: request.url,
					payTo: config.payTo,
					asset: USDC_ADDRESS,
					maxTimeoutSeconds: 300,
				},
			}),
		});

		if (!verifyRes.ok) {
			return {
				paid: false,
				response: new Response(
					JSON.stringify({ error: 'Payment verification failed' }),
					{ status: 402 },
				),
			};
		}

		return { paid: true, paymentData };
	} catch (e: any) {
		console.error('[x402] verify error:', e.message);
		return {
			paid: false,
			response: new Response(
				JSON.stringify({ error: 'Payment verification error' }),
				{ status: 500 },
			),
		};
	}
}

/**
 * Settle payment after successful response.
 * Call this AFTER your handler returns data.
 */
export async function settlePayment(
	paymentData: string,
	config: PaywallConfig,
	request: Request,
): Promise<void> {
	try {
		const settleRes = await fetch(`${FACILITATOR_URL}/settle`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				paymentPayload: paymentData,
				paymentRequirements: {
					scheme: 'exact',
					network: NETWORK,
					maxAmountRequired: parseUsdcAmount(config.price),
					resource: request.url,
					payTo: config.payTo,
					asset: USDC_ADDRESS,
					maxTimeoutSeconds: 300,
				},
			}),
		});

		if (!settleRes.ok) {
			console.error('[x402] settle failed:', await settleRes.text());
			return;
		}

		const result = await settleRes.json();

		// Record payment in Supabase
		if (supabaseAdmin && config.serviceId) {
			const { error } = await supabaseAdmin.from('x402_payments').insert({
				service_id: config.serviceId,
				endpoint: request.url,
				payer: result.payer?.toLowerCase() || '',
				payee: config.payTo.toLowerCase(),
				amount_raw: parseInt(parseUsdcAmount(config.price)),
				asset: 'USDC',
				network: NETWORK,
				tx_hash: result.txHash || null,
				status: 1, // settled
				settled_at: new Date().toISOString(),
			});
			if (error) console.error('[x402] payment record error:', error.message);
		}
	} catch (e: any) {
		console.error('[x402] settle error:', e.message);
	}
}

/** Convert USD string (e.g. "0.01") to raw USDC units (6 decimals) */
function parseUsdcAmount(usd: string): string {
	return Math.round(parseFloat(usd) * 1_000_000).toString();
}
