import { supabase } from '$lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

/**
 * Create a managed Supabase Realtime channel.
 * Returns mount/destroy functions for use in onMount/onDestroy,
 * plus a reactive status getter for connection state.
 *
 * Usage:
 *   const { mount, destroy, getStatus } = useRealtimeChannel('my-channel', (ch) =>
 *     ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks' }, handler)
 *   );
 *   onMount(mount);
 *   onDestroy(destroy);
 */
export function useRealtimeChannel(
  name: string,
  setup: (channel: RealtimeChannel) => RealtimeChannel
): { mount: () => void; destroy: () => void; getStatus: () => RealtimeStatus } {
  let channel: RealtimeChannel | null = null;
  let status: RealtimeStatus = 'connecting';

  return {
    mount() {
      if (!supabase) return;
      if (channel) supabase.removeChannel(channel); // prevent HMR leak
      status = 'connecting';
      channel = setup(supabase.channel(name)).subscribe((state) => {
        if (state === 'SUBSCRIBED') {
          status = 'connected';
        } else if (state === 'CLOSED' || state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
          status = 'disconnected';
        }
      });
    },
    destroy() {
      if (channel && supabase) {
        supabase.removeChannel(channel);
        channel = null;
      }
      status = 'disconnected';
    },
    getStatus() {
      return status;
    },
  };
}
