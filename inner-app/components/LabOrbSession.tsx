import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { watchOrbGrowth } from '../core/orbEvolution';
import { personalOrbSeed } from '../core/personalOrb';
import { PROCEDURAL_ORBS } from '../core/innerLab';

const Growth = createContext(0);
export const useOrbDays = () => useContext(Growth);

type OrbSession = readonly [
  enabled: boolean, setEnabled: (enabled: boolean) => void,
  fingerprint: number, setFingerprint: React.Dispatch<React.SetStateAction<number>>,
];
const Session = createContext<OrbSession>([false, () => {}, 0, () => {}]);

// Shared across navigation, deliberately reset on cold launch.
export function LabOrbSession({ children }: React.PropsWithChildren) {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => PROCEDURAL_ORBS ? watchOrbGrowth(setDays) : undefined, []);
  const [enabled, setEnabled] = useState(PROCEDURAL_ORBS);
  const [selection, setSelection] = useState<number | null>(null);
  const setFingerprint = useCallback<OrbSession[3]>(next => {
    setSelection(current => typeof next === 'function' ? next(current ?? 0) : next);
  }, []);
  useEffect(() => {
    if (!PROCEDURAL_ORBS) return;
    let active = true;
    // A choice made during startup (including Original) wins over a late storage read.
    void personalOrbSeed().then(seed => {
      if (active) setSelection(current => current ?? seed);
    }).catch(() => { if (active) setSelection(current => current ?? 0); });
    return () => { active = false; };
  }, []);
  const fingerprint = selection ?? 0;
  return <Growth.Provider value={days ?? 0}><Session.Provider value={[PROCEDURAL_ORBS && enabled && selection !== null && days !== null, setEnabled, fingerprint, setFingerprint]}>{children}</Session.Provider></Growth.Provider>;
}

export const useLabOrbs = () => useContext(Session);
