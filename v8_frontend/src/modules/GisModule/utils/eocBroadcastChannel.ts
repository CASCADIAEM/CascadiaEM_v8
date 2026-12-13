import type { SignalMapFlyToTarget } from '../../watchOfficer/signalMapTarget';
import type { NetworkConnectionSnapshot } from '../../networkConnection/types';
import type { MapCoordinateMode } from './gisGeoUtils';

export const EOC_BROADCAST_CHANNEL_NAME = 'cascadia_eoc';

export type EocBroadcastMessage =
  | { type: 'SIGNAL_MAP_FLY_TO'; target: SignalMapFlyToTarget }
  | { type: 'MAP_COORDINATE_MODE'; mode: MapCoordinateMode }
  | { type: 'NETWORK_HEALTH_UPDATED'; snapshot: NetworkConnectionSnapshot }
  | { type: 'HANDOFF_LOG_UPDATED'; updatedAt: string };

type MessageListener = (message: EocBroadcastMessage) => void;

/**
 * Module-scoped BroadcastChannel('cascadia_eoc') registry declared strictly
 * outside React component render cycles. Tears down the shared channel when
 * the last subscriber unmounts to prevent duplicate telemetry or leaks.
 */
const listeners = new Set<MessageListener>();
let sharedChannel: BroadcastChannel | null = null;

function handleChannelMessage(event: MessageEvent<unknown>): void {
  const payload = event.data as Partial<EocBroadcastMessage> | null;
  if (!payload || typeof payload !== 'object' || typeof payload.type !== 'string') {
    return;
  }
  if (
    payload.type !== 'SIGNAL_MAP_FLY_TO' &&
    payload.type !== 'MAP_COORDINATE_MODE' &&
    payload.type !== 'NETWORK_HEALTH_UPDATED' &&
    payload.type !== 'HANDOFF_LOG_UPDATED'
  ) {
    return;
  }
  for (const listener of listeners) {
    try {
      listener(payload as EocBroadcastMessage);
    } catch {
      // Isolate individual listener failures so other subscribers keep receiving updates
    }
  }
}

function ensureChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(EOC_BROADCAST_CHANNEL_NAME);
    sharedChannel.addEventListener('message', handleChannelMessage);
  }
  return sharedChannel;
}

function releaseChannelIfIdle(): void {
  if (listeners.size === 0 && sharedChannel) {
    sharedChannel.removeEventListener('message', handleChannelMessage);
    sharedChannel.close();
    sharedChannel = null;
  }
}

export function publishEocBroadcast(message: EocBroadcastMessage): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    if (sharedChannel) {
      sharedChannel.postMessage(message);
      return;
    }
    const transient = new BroadcastChannel(EOC_BROADCAST_CHANNEL_NAME);
    transient.postMessage(message);
    transient.close();
  } catch {
    // Ignore restricted/closed channel environments cleanly
  }
}

export function subscribeEocBroadcast(listener: MessageListener): () => void {
  listeners.add(listener);
  ensureChannel();
  return () => {
    listeners.delete(listener);
    releaseChannelIfIdle();
  };
}

export function getActiveEocBroadcastSubscriberCount(): number {
  return listeners.size;
}
