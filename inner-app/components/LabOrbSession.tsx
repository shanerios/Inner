import React, { createContext, useContext, useState } from 'react';
import { INNER_LAB_BUILD } from '../core/innerLab';

type OrbSession = readonly [
  enabled: boolean, setEnabled: (enabled: boolean) => void,
  fingerprint: number, setFingerprint: React.Dispatch<React.SetStateAction<number>>,
];
const Session = createContext<OrbSession>([false, () => {}, 0, () => {}]);

// Shared across navigation, deliberately reset on cold launch.
export function LabOrbSession({ children }: React.PropsWithChildren) {
  const [enabled, setEnabled] = useState(false);
  const [fingerprint, setFingerprint] = useState(0);
  return <Session.Provider value={[INNER_LAB_BUILD && enabled, setEnabled, fingerprint, setFingerprint]}>{children}</Session.Provider>;
}

export const useLabOrbs = () => useContext(Session);
