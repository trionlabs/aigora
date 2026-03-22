import { supabase } from '$lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Create a managed Supabase Realtime channel.
 * Returns mount/destroy functions for use in onMount/onDestroy.
 *
 * Usage:
 *   const { mount, destroy } = useRealtimeChannel('my-channel', (ch) =>
 *     ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks' }, handler)
 *   );
 *   onMount(mount);
 *   onDestroy(destroy);
 */
export function useRealtimeChannel(
  name: string,
  setup: (channel: RealtimeChannel) => RealtimeChannel
): { mount: () => void; destroy: () => void } {
  let channel: RealtimeChannel | null = null;

  return {
    mount() {
      if (!supabase) return;
      channel = setup(supabase.channel(name)).subscribe();
    },
    destroy() {
      if (channel && supabase) {
        supabase.removeChannel(channel);
        channel = null;
      }
    },
  };
}
