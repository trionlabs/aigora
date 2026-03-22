import { redirect } from '@sveltejs/kit';
import { browser } from '$app/environment';
import type { PageLoad } from './$types';

export const load: PageLoad = () => {
  const last = browser ? localStorage.getItem('lastDashboard') : null;
  redirect(302, last || '/dashboard/requester');
};
