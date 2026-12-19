import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockStore.delete(key); }),
  },
}));
jest.mock('react-native-purchases', () => ({ __esModule: true, default: { getCustomerInfo: jest.fn() } }));
jest.mock('../../utils/revenueCat', () => ({ initRevenueCatOnce: jest.fn(async () => true) }));

type Lab = typeof import('../labEntitlement');
type Membership = typeof import('../../src/core/subscriptions/membership');

/** Loads the modules fresh as a Lab build or as a production install. */
function load(lab: boolean): { lab: Lab; membership: Membership } {
  let loaded!: { lab: Lab; membership: Membership };
  jest.isolateModules(() => {
    jest.doMock('../innerLab', () => ({ INNER_LAB_BUILD: lab }));
    loaded = {
      lab: require('../labEntitlement'),
      membership: require('../../src/core/subscriptions/membership'),
    };
  });
  return loaded;
}

const realInfo = (active: Record<string, unknown>) => ({ originalAppUserId: 'user-1', entitlements: { all: {}, active } });

beforeEach(() => { mockStore.clear(); });

describe('the Inner Lab entitlement switch', () => {
  it('reads the real membership until it is switched', async () => {
    const { lab, membership } = load(true);
    expect(lab.getLabEntitlementMode()).toBe('live');
    expect(lab.labEntitlementOverride()).toBeNull();
    const status = await membership.resolveMembership({ cacheMs: 0, fetchInfo: async () => realInfo({}) });
    expect(status).toBe('not_member');
  });

  it('forces member and not member without asking RevenueCat, and returns to the real one', async () => {
    const { lab, membership } = load(true);
    const fetchInfo = jest.fn(async () => realInfo({ continuing_with_inner: {} }));
    await lab.setLabEntitlementMode('not_member');
    expect(await membership.resolveMembership({ fetchInfo })).toBe('not_member');
    await lab.setLabEntitlementMode('member');
    expect(await membership.resolveMembership({ fetchInfo })).toBe('member');
    expect(fetchInfo).not.toHaveBeenCalled();
    await lab.setLabEntitlementMode('live');
    membership.clearMembershipCache();
    expect(await membership.resolveMembership({ fetchInfo, cacheMs: 0 })).toBe('member');
    expect(fetchInfo).toHaveBeenCalledTimes(1);
  });

  it('keeps the choice across a restart', async () => {
    const first = load(true).lab;
    await first.setLabEntitlementMode('member');
    const second = load(true).lab;
    expect(second.getLabEntitlementMode()).toBe('live');
    await second.loadLabEntitlementMode();
    expect(second.getLabEntitlementMode()).toBe('member');
  });

  it('forces the entitlement in the customer info and keeps the rest of it real', async () => {
    const { lab } = load(true);
    const on = await lab.withLabEntitlement(async () => realInfo({}) as never, 'member');
    expect((on as never as { originalAppUserId: string }).originalAppUserId).toBe('user-1');
    expect(Object.keys(on.entitlements.active)).toEqual(['continuing_with_inner']);
    const off = await lab.withLabEntitlement(async () => realInfo({ continuing_with_inner: {}, other: {} }) as never, 'not_member');
    expect(Object.keys(off.entitlements.active)).toEqual(['other']);
    // With no RevenueCat reachable it still answers.
    const none = await lab.withLabEntitlement(async () => { throw new Error('no sdk'); }, 'member');
    expect(Object.keys(none.entitlements.active)).toEqual(['continuing_with_inner']);
  });

  it('does nothing at all in a production install', async () => {
    const { lab, membership } = load(false);
    mockStore.set('inner.lab.entitlement', 'member');
    await lab.loadLabEntitlementMode();
    await lab.setLabEntitlementMode('member');
    expect(lab.getLabEntitlementMode()).toBe('live');
    expect(lab.labEntitlementOverride()).toBeNull();
    expect(mockStore.get('inner.lab.entitlement')).toBe('member'); // the stored value was never read or written
    membership.clearMembershipCache();
    expect(await membership.resolveMembership({ cacheMs: 0, fetchInfo: async () => realInfo({}) })).toBe('not_member');
    expect(await membership.resolveMembership({ cacheMs: 0, fetchInfo: async () => { throw new Error('offline'); } })).toBe('unknown');
  });
});
