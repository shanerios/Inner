import type { CustomerInfo } from 'react-native-purchases';
import { ENTITLEMENT_ID } from '../src/core/subscriptions/constants';
import { INNER_LAB_BUILD } from './innerLab';

/**
 * Inner Lab only: a switch that makes the app read as a member, as not a member, or as it really is (live), so premium
 * content and its gating can both be exercised on a build that has no store account. Nothing here does anything in a
 * production install: every read checks INNER_LAB_BUILD first, so the mode can neither be stored, loaded nor applied there.
 * It changes what the app reads; it never grants anything with RevenueCat and never touches a purchase.
 */
export type LabEntitlementMode = 'live' | 'member' | 'not_member';

const KEY = 'inner.lab.entitlement';

/** Loaded only when the Lab uses it, so a production install never touches the store for this. */
const storage = () => (require('@react-native-async-storage/async-storage') as typeof import('@react-native-async-storage/async-storage')).default;
const LOOKUP_TIMEOUT_MS = 1_500;

let mode: LabEntitlementMode = 'live';
const listeners = new Set<(next: LabEntitlementMode) => void>();

const isMode = (value: unknown): value is LabEntitlementMode => value === 'live' || value === 'member' || value === 'not_member';

/** The membership the Lab is forcing, or null when the app should read the real one (always null outside the Lab). */
export function labEntitlementOverride(): 'member' | 'not_member' | null {
  return INNER_LAB_BUILD && mode !== 'live' ? mode : null;
}

export function getLabEntitlementMode(): LabEntitlementMode {
  return INNER_LAB_BUILD ? mode : 'live';
}

export function subscribeLabEntitlement(listener: (next: LabEntitlementMode) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Reads the stored mode at startup. Does nothing outside the Lab. */
export async function loadLabEntitlementMode(): Promise<void> {
  if (!INNER_LAB_BUILD) return;
  try {
    const stored = await storage().getItem(KEY);
    if (isMode(stored)) mode = stored;
  } catch {
    // The real membership is the safe default.
  }
}

/** Sets and stores the mode. Does nothing outside the Lab. */
export async function setLabEntitlementMode(next: LabEntitlementMode): Promise<void> {
  if (!INNER_LAB_BUILD) return;
  mode = next;
  listeners.forEach(listener => listener(next));
  try {
    await storage().setItem(KEY, next);
  } catch {
    // The mode still holds for this run.
  }
}

/**
 * The customer info the app would read with the Lab's mode applied: the real one where it can be had (so the user id and
 * everything else stays real), with the Inner entitlement forced on or off.
 */
export async function withLabEntitlement(real: () => Promise<CustomerInfo>, forced: 'member' | 'not_member'): Promise<CustomerInfo> {
  let info: CustomerInfo | null = null;
  try {
    info = await Promise.race([
      real(),
      new Promise<null>(resolve => setTimeout(() => resolve(null), LOOKUP_TIMEOUT_MS)),
    ]);
  } catch {
    info = null;
  }
  const active: Record<string, unknown> = { ...(info?.entitlements?.active ?? {}) };
  if (forced === 'member') active[ENTITLEMENT_ID] = { identifier: ENTITLEMENT_ID, isActive: true, willRenew: true, productIdentifier: 'inner_lab' };
  else delete active[ENTITLEMENT_ID];
  return { ...(info ?? {}), entitlements: { all: {}, verification: 'NOT_REQUESTED', ...(info?.entitlements ?? {}), active } } as unknown as CustomerInfo;
}
