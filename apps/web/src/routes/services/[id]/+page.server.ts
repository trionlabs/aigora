import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { fetchService } from '$lib/server/indexer';
import { supabaseAdmin } from '$lib/server/supabase.server';

const HEALTH_TTL_MS = 5 * 60 * 1000; // 5 minutes

/** Fire-and-forget: HEAD-probe the service endpoint and update DB */
function probeHealth(serviceId: string, url: string) {
	if (!supabaseAdmin || !url.startsWith('https://')) return;

	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), 5_000);

	fetch(url, { method: 'HEAD', signal: ctrl.signal })
		.then((res) => {
			clearTimeout(timer);
			// Any response (even 402/405) means endpoint is reachable
			return supabaseAdmin
				.from('services')
				.update({ health_status: 'healthy', last_health_check: new Date().toISOString() })
				.eq('id', serviceId);
		})
		.catch(() => {
			clearTimeout(timer);
			return supabaseAdmin
				.from('services')
				.update({ health_status: 'unhealthy', last_health_check: new Date().toISOString() })
				.eq('id', serviceId);
		});
}

export const load: PageServerLoad = async ({ params }) => {
	const service = await fetchService(params.id);
	if (!service) throw error(404, 'Service not found');

	// Lazy health check — non-blocking, updates DB for next load
	if (service.url) {
		const stale = !service.lastHealthCheck ||
			Date.now() - new Date(service.lastHealthCheck).getTime() > HEALTH_TTL_MS;
		if (stale) {
			probeHealth(service.id, service.url);
		}
	}

	return { service };
};
