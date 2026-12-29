import React, { createContext, useContext, useState } from 'react';
import { INNER_LAB_BUILD } from '../core/innerLab';

const Session = createContext<readonly [boolean, (enabled: boolean) => void]>([false, () => {}]);

// Shared across navigation, deliberately reset on cold launch.
export function LabOrbSession({ children }: React.PropsWithChildren) {
  const [enabled, setEnabled] = useState(false);
  return <Session.Provider value={[INNER_LAB_BUILD && enabled, setEnabled]}>{children}</Session.Provider>;
}

export const useLabOrbs = () => useContext(Session);
