import React, { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import MorningReturnModal from './MorningReturnModal';
import { MorningReturnProvider } from './MorningReturnContext';
import {
  canPresentMorningReturn,
  canShowMorningReturnContinuation,
  loadFirstOpenMorningReturn,
  type PendingMorningReturn,
} from '../core/morningReturn';

type Props = {
  currentRouteName?: string;
  children: ReactNode;
};

export default function MorningReturnHost({ currentRouteName, children }: Props) {
  const [pending, setPending] = useState<PendingMorningReturn | null>(null);
  const [visible, setVisible] = useState(false);
  const [continuationAvailable, setContinuationAvailable] = useState(false);
  const [continuationHidden, setContinuationHidden] = useState(false);
  const [homeEntryReady, setHomeEntryReady] = useState(false);
  const offeredThisForegroundRef = useRef<string | null>(null);
  const opening = useRef<Promise<PendingMorningReturn | null> | null>(null);

  useEffect(() => {
    let mounted = true;
    function open() {
      const request = opening.current ??= loadFirstOpenMorningReturn();
      void request.then(next => {
        if (mounted && opening.current === request) setPending(next);
      }).catch(() => {
        // Skip the automatic prompt if storage is unavailable.
      });
    }
    if (AppState.currentState === 'active') open();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !opening.current) open();
      if (state === 'background') {
        opening.current = null;
        offeredThisForegroundRef.current = null;
        setPending(null);
        setVisible(false);
        setContinuationAvailable(false);
        setContinuationHidden(false);
      }
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    const canPresent = canPresentMorningReturn(currentRouteName, homeEntryReady);
    if (!canShowMorningReturnContinuation(currentRouteName)) setContinuationAvailable(false);
    if (!canPresent) setVisible(false);
    if (!pending || !canPresent) return;
    if (offeredThisForegroundRef.current === pending.id) return;
    offeredThisForegroundRef.current = pending.id;
    setContinuationAvailable(false);
    setVisible(true);
  }, [currentRouteName, homeEntryReady, pending]);

  const continuation = useMemo(() => ({
    visible: Boolean(
      pending &&
      continuationAvailable &&
      !continuationHidden &&
      !visible &&
      canShowMorningReturnContinuation(currentRouteName)
    ),
    modalVisible: Boolean(pending && visible),
    open: () => {
      setContinuationAvailable(false);
      setVisible(true);
    },
    dismiss: () => setContinuationHidden(true),
    setHomeEntryReady,
  }), [continuationAvailable, continuationHidden, currentRouteName, pending, visible]);

  return (
    <MorningReturnProvider value={continuation}>
      {children}
      <MorningReturnModal
        pending={pending}
        visible={visible}
        onRequestClose={() => {
          setVisible(false);
          setContinuationAvailable(true);
        }}
        onResolved={() => {
          setVisible(false);
          setContinuationAvailable(false);
          setPending(null);
        }}
      />
    </MorningReturnProvider>
  );
}
