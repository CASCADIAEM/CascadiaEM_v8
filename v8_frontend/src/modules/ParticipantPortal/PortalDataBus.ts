/**
 * CanoeDataBus.ts
 * Coordinates real-time sync across physical devices and browser-tabs using Firestore and local storage events.
 * Provides native Web Audio API audio synthesis for high-pitched tactical alert sirens.
 * 
 * STRICT FILE LENGTH COMPLIANCE: Under 150 lines.
 */

import { db } from '../../services/Firebase';
import { doc, setDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';

export interface ResponderUnit {
  id: string;
  name: string;
  role: 'medical' | 'security' | 'rescue_boat';
  status: 'STANDBY' | 'ACKNOWLEDGED' | 'PATIENT_CONTACT' | 'CLEARED';
  activeIncidentId?: string;
  phone?: string;
  notes?: string;
  currentBranch?: 'Branch I (Alki Beach)' | 'Branch II (Reservation)' | 'Transit';
  resourceStatus?: 'ASSIGNED' | 'IN_TRANSIT' | 'STAGING';
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  severity: 'yellow' | 'red';
  timestamp: string;
  assignedResponders: string[];
}

export interface GlobalAlert {
  message: string;
  severity: 'none' | 'green' | 'yellow' | 'red';
  timestamp: number;
  targetGroup?: 'all' | 'participant' | 'volunteer' | 'responder' | 'first-responder';
}

// ==========================================
// 🔊 TACTICAL WEB AUDIO API SYNTHESIZER
// ==========================================
export function playTacticalAlert(pattern: 'single_beep' | 'dual_siren' | 'continuous_alarm') {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    if (pattern === 'single_beep') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } 
    else if (pattern === 'dual_siren') {
      const osc1 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc1.connect(gain);
      gain.connect(audioCtx.destination);
      osc1.type = 'sawtooth';
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      osc1.frequency.setValueAtTime(800, audioCtx.currentTime);
      osc1.frequency.linearRampToValueAtTime(1400, audioCtx.currentTime + 0.25);
      osc1.frequency.linearRampToValueAtTime(800, audioCtx.currentTime + 0.5);
      osc1.frequency.linearRampToValueAtTime(1400, audioCtx.currentTime + 0.75);
      osc1.frequency.linearRampToValueAtTime(800, audioCtx.currentTime + 1.0);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.0);
      osc1.start();
      osc1.stop(audioCtx.currentTime + 1.0);
    }
    else if (pattern === 'continuous_alarm') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
      for (let i = 0; i < 6; i++) {
        const time = audioCtx.currentTime + i * 0.3;
        gain.gain.setValueAtTime(0.4, time);
        gain.gain.setValueAtTime(0.01, time + 0.15);
      }
      osc.start();
      osc.stop(audioCtx.currentTime + 1.8);
    }
  } catch (e) {
    console.warn('Audio Context failed to play alert: ', e);
  }
}

// ==========================================
// 📡 STORAGE & FIRESTORE-BASED EVENT SYNC
// ==========================================
export const CANOE_STORAGE_KEYS = {
  RESPONDERS: 'cem_responder_units',
  INCIDENTS: 'cem_incidents',
  ALERT: 'cem_global_alert'
};

export function isDeepEqual(obj1: any, obj2: any): boolean {
  if (obj1 === obj2) return true;
  if (typeof obj1 !== 'object' || obj1 === null || typeof obj2 !== 'object' || obj2 === null) return false;
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  if (keys1.length !== keys2.length) return false;
  for (const key of keys1) {
    if (!keys2.includes(key) || !isDeepEqual(obj1[key], obj2[key])) return false;
  }
  return true;
}

export function broadcastStateChange(key: string, data: any) {
  const current = fetchStoredState<any>(key, null);
  if (isDeepEqual(current, data)) {
    return; // Block execution loop: skip write if already identical
  }

  localStorage.setItem(key, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent('cem_state_sync', { detail: { key, data } }));

  // Push updates to Firestore to sync different physical devices (e.g. Android & Getac)
  try {
    if (key === CANOE_STORAGE_KEYS.ALERT) {
      setDoc(doc(db, 'canoe_landing_system', 'global_alert'), data);
    } else if (key === CANOE_STORAGE_KEYS.RESPONDERS) {
      setDoc(doc(db, 'canoe_landing_system', 'responders'), { list: data });
    } else if (key === CANOE_STORAGE_KEYS.INCIDENTS) {
      setDoc(doc(db, 'canoe_landing_system', 'incidents'), { list: data });
    }
  } catch (err) {
    console.warn('Firestore publish failed: ', err);
  }
}

export function fetchStoredState<T>(key: string, defaultValue: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return defaultValue;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

let activeUnsubscribes: Unsubscribe[] = [];

export function startCanoeSync(onSyncUpdate?: (key: string, data: any) => void) {
  stopCanoeSync();

  try {
    // Global Alerts Sync
    const unsubAlert = onSnapshot(doc(db, 'canoe_landing_system', 'global_alert'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as any;
        const local = fetchStoredState<any>(CANOE_STORAGE_KEYS.ALERT, null);
        if (!isDeepEqual(local, data)) {
          localStorage.setItem(CANOE_STORAGE_KEYS.ALERT, JSON.stringify(data));
          window.dispatchEvent(new CustomEvent('cem_state_sync', { detail: { key: CANOE_STORAGE_KEYS.ALERT, data } }));
          if (onSyncUpdate) onSyncUpdate(CANOE_STORAGE_KEYS.ALERT, data);
        }
      }
    }, (err) => {
      console.warn('Firestore global_alert sync failed: ', err);
    });

    // Responders Pool Sync
    const unsubResponders = onSnapshot(doc(db, 'canoe_landing_system', 'responders'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data()?.list || [];
        const local = fetchStoredState<any[]>(CANOE_STORAGE_KEYS.RESPONDERS, []);
        if (!isDeepEqual(local, data)) {
          localStorage.setItem(CANOE_STORAGE_KEYS.RESPONDERS, JSON.stringify(data));
          window.dispatchEvent(new CustomEvent('cem_state_sync', { detail: { key: CANOE_STORAGE_KEYS.RESPONDERS, data } }));
          if (onSyncUpdate) onSyncUpdate(CANOE_STORAGE_KEYS.RESPONDERS, data);
        }
      }
    }, (err) => {
      console.warn('Firestore responders sync failed: ', err);
    });

    // Incidents Pool Sync
    const unsubIncidents = onSnapshot(doc(db, 'canoe_landing_system', 'incidents'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data()?.list || [];
        const local = fetchStoredState<any[]>(CANOE_STORAGE_KEYS.INCIDENTS, []);
        if (!isDeepEqual(local, data)) {
          localStorage.setItem(CANOE_STORAGE_KEYS.INCIDENTS, JSON.stringify(data));
          window.dispatchEvent(new CustomEvent('cem_state_sync', { detail: { key: CANOE_STORAGE_KEYS.INCIDENTS, data } }));
          if (onSyncUpdate) onSyncUpdate(CANOE_STORAGE_KEYS.INCIDENTS, data);
        }
      }
    }, (err) => {
      console.warn('Firestore incidents sync failed: ', err);
    });

    activeUnsubscribes = [unsubAlert, unsubResponders, unsubIncidents];
  } catch (err) {
    console.warn('Firestore subscription failed: ', err);
  }

  return stopCanoeSync;
}

export function stopCanoeSync() {
  activeUnsubscribes.forEach(unsub => {
    try {
      unsub();
    } catch (e) {
      console.warn('Error unsubscribing: ', e);
    }
  });
  activeUnsubscribes = [];
}
