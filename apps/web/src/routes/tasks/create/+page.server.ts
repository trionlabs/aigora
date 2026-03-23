import { getProtocolParams } from '$lib/server/contracts';

export async function load() {
	const params = await getProtocolParams();
	return { platformFeeBps: params.platformFeeBps };
}
