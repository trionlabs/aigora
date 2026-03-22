import { supabase } from '$lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

/**
 * Create a managed Supabase Realtime channel with callback-based status updates.
 * No polling needed — status changes push via the onStatus callback.
 *
 * Usage:
 *   let status = $state<RealtimeStatus>('connecting');
 *   const { mount, destroy } = useRealtimeChannel('my-channel',
 *     (ch) => ch.on('postgres_changes', { event: 'INSERT', ... }, handler),
 *     (s) => { status = s; }
 *   );
 *   onMount(mount);
 *   onDestroy(destroy);
 */
export function useRealtimeChannel(
  name: string,
  setup: (channel: RealtimeChannel) => RealtimeChannel,
  onStatus?: (status: RealtimeStatus) => void,
): { mount: () => void; destroy: () => void } {
  let channel: RealtimeChannel | null = null;

  return {
    mount() {
      if (!supabase) return;
      if (channel) supabase.removeChannel(channel);
      onStatus?.('connecting');
      channel = setup(supabase.channel(name)).subscribe((state) => {
        if (state === 'SUBSCRIBED') {
          onStatus?.('connected');
        } else if (state === 'CLOSED' || state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
          onStatus?.('disconnected');
        }
      });
    },
    destroy() {
      if (channel && supabase) {
        supabase.removeChannel(channel);
        channel = null;
      }
      onStatus?.('disconnected');
    },
  };
}
