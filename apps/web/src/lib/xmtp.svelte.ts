/**
 * XMTP messaging client for Svelte.
 * Client-only — uses WASM + OPFS, cannot be imported server-side.
 */
import { browser } from '$app/environment';
import type { Hex } from 'viem';

// Lazy-loaded types (actual import happens dynamically)
type XmtpClient = any;
type XmtpConversation = any;
type XmtpMessage = any;

let _client = $state<XmtpClient | null>(null);
let _address = $state<Hex | null>(null);
let _ready = $state(false);
let _error = $state<string | null>(null);

// Cache SDK module after first dynamic import
let _sdk: typeof import('@xmtp/browser-sdk') | null = null;

async function loadSdk() {
	if (_sdk) return _sdk;
	_sdk = await import('@xmtp/browser-sdk');
	return _sdk;
}

/**
 * Initialize XMTP client from connected wallet.
 * Must be called client-side only, after wallet.connect().
 */
async function init(walletAddress: Hex, signMessage: (msg: string) => Promise<Hex>): Promise<void> {
	if (!browser) return;
	if (_client && _address === walletAddress) return; // Already initialized for this wallet

	_error = null;

	try {
		const sdk = await loadSdk();
		const { Client, IdentifierKind } = sdk;

		const signer = {
			type: 'EOA' as const,
			getIdentifier: () => ({
				identifier: walletAddress.toLowerCase(),
				identifierKind: IdentifierKind.Ethereum,
			}),
			signMessage: async (message: string) => {
				const sig = await signMessage(message);
				// Convert hex string to Uint8Array
				const bytes = new Uint8Array(
					(sig.slice(2).match(/.{2}/g) || []).map((b: string) => parseInt(b, 16)),
				);
				return bytes;
			},
		};

		_client = await Client.create(signer, {
			env: 'dev', // 'production' for mainnet
		});
		_address = walletAddress;
		_ready = true;
	} catch (e: any) {
		_error = e.message || 'Failed to initialize XMTP';
		_ready = false;
		console.error('[xmtp] init error:', e);
	}
}

/**
 * Disconnect and clean up XMTP client.
 */
function disconnect(): void {
	_client = null;
	_address = null;
	_ready = false;
	_error = null;
}

/**
 * Check if a wallet address can receive XMTP messages.
 */
async function canMessage(address: Hex): Promise<boolean> {
	if (!browser || !_client) return false;
	try {
		const sdk = await loadSdk();
		const { Client, IdentifierKind } = sdk;
		const result = await Client.canMessage([
			{ identifier: address.toLowerCase(), identifierKind: IdentifierKind.Ethereum },
		]);
		return result.get(address.toLowerCase()) ?? false;
	} catch {
		return false;
	}
}

/**
 * Create or get a DM conversation with another wallet.
 */
async function createDm(peerAddress: Hex): Promise<XmtpConversation | null> {
	if (!_client) return null;
	try {
		const sdk = await loadSdk();
		const { IdentifierKind } = sdk;

		// Find peer's inbox ID
		const inboxState = await _client.findInboxIdByIdentifier({
			identifier: peerAddress.toLowerCase(),
			identifierKind: IdentifierKind.Ethereum,
		});

		if (!inboxState) {
			_error = 'Peer has not enabled XMTP messaging';
			return null;
		}

		const dm = await _client.conversations.createDm(inboxState);
		return dm;
	} catch (e: any) {
		_error = e.message || 'Failed to create conversation';
		console.error('[xmtp] createDm error:', e);
		return null;
	}
}

/**
 * Send a text message in a conversation.
 */
async function sendText(conversation: XmtpConversation, text: string): Promise<boolean> {
	try {
		await conversation.sendText(text);
		return true;
	} catch (e: any) {
		console.error('[xmtp] sendText error:', e);
		return false;
	}
}

/**
 * Get message history for a conversation.
 */
async function getMessages(conversation: XmtpConversation): Promise<XmtpMessage[]> {
	try {
		await conversation.sync();
		return await conversation.messages();
	} catch (e: any) {
		console.error('[xmtp] getMessages error:', e);
		return [];
	}
}

/**
 * Stream all incoming messages (across all conversations).
 * Returns a cleanup function.
 */
function streamMessages(onMessage: (msg: XmtpMessage) => void): () => void {
	if (!_client) return () => {};

	let stopped = false;

	(async () => {
		try {
			const sdk = await loadSdk();
			const stream = await _client.conversations.streamAllMessages({
				onValue: (msg: any) => {
					if (!stopped) onMessage(msg);
				},
				onError: (err: any) => {
					if (!stopped) console.error('[xmtp] stream error:', err);
				},
			});

			// Store cleanup ref — stream returns void, uses callback pattern
			// If stream returns an object with end(), we'd call it
		} catch (e) {
			if (!stopped) console.error('[xmtp] streamMessages setup error:', e);
		}
	})();

	return () => {
		stopped = true;
	};
}

/**
 * List all conversations.
 */
async function listConversations(): Promise<XmtpConversation[]> {
	if (!_client) return [];
	try {
		await _client.conversations.syncAll();
		return await _client.conversations.list();
	} catch (e: any) {
		console.error('[xmtp] listConversations error:', e);
		return [];
	}
}

export const xmtp = {
	get client() { return _client; },
	get address() { return _address; },
	get ready() { return _ready; },
	get error() { return _error; },
	init,
	disconnect,
	canMessage,
	createDm,
	sendText,
	getMessages,
	streamMessages,
	listConversations,
};
