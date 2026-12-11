import { describe, expect, it } from '@jest/globals';
import {
  GUARDIANS,
  canPlayGuardianTrack,
  getTracksForGuardian,
  guardianArchwayA11yLabel,
  guardianTrackA11yLabel,
  guardianTrackStatusLabel,
  isGuardianInProduction,
} from '../guardianCatalog';

describe('Guardian availability', () => {
  it('offers Guardian I Cultivation free and playable', () => {
    const [cultivation, calibration, field] = getTracksForGuardian(1);
    expect(cultivation.status).toBe('free');
    expect(canPlayGuardianTrack(cultivation)).toBe(true);
    expect(guardianTrackStatusLabel(cultivation)).toBe('Free');
    expect(calibration.status).toBe('in_production');
    expect(field.status).toBe('in_production');
    expect(isGuardianInProduction(1)).toBe(false);
  });

  it('marks Guardians II–V as in production, never playable', () => {
    for (const g of GUARDIANS.filter(g => g.num !== 1)) {
      expect(isGuardianInProduction(g.num)).toBe(true);
      for (const track of getTracksForGuardian(g.num)) {
        expect(track.status).toBe('in_production');
        expect(canPlayGuardianTrack(track)).toBe(false);
        expect(guardianTrackStatusLabel(track)).toBe('In production');
      }
      expect(guardianArchwayA11yLabel(g.num)).toMatch(/In production\.$/);
    }
  });

  it('says in production to screen readers, never locked', () => {
    const track = getTracksForGuardian(2)[0];
    expect(guardianTrackA11yLabel(track)).toBe('Cultivation. In production, not yet available.');
    expect(guardianTrackA11yLabel(getTracksForGuardian(1)[0])).toBe('Play Cultivation. Free.');
    expect(guardianArchwayA11yLabel(1)).toBe('Guardian I, Recognition');
  });

  it('keeps premium content unplayable until an entitlement check is wired', () => {
    expect(canPlayGuardianTrack({ id: 'x', title: 'X', status: 'premium' })).toBe(false);
  });
});
