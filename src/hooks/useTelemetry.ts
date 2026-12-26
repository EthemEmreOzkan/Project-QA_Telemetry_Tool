import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { STRINGS } from '../config/strings';
import {
  getTelemetrySnapshot,
  isTelemetryModuleAvailable,
  startTelemetry,
  stopTelemetry,
  subscribeToTelemetry,
} from '../native/telemetryBridge';
import type { TelemetrySnapshot } from '../types/telemetry';

interface UseTelemetryResult {
  snapshot: TelemetrySnapshot | null;
  history: TelemetrySnapshot[];
  isAvailable: boolean;
  isActive: boolean;
  error: string | null;
}

export function useTelemetry(isEnabled = true): UseTelemetryResult {
  const isFocused = useIsFocused();
  const isAvailable = isTelemetryModuleAvailable();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const shouldStream = isAvailable && isFocused && isEnabled && foreground;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      setForeground(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  const [snapshot, setSnapshot] = useState<TelemetrySnapshot | null>(null);
  const [history, setHistory] = useState<TelemetrySnapshot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const isStreamingRef = useRef(false);

  useEffect(() => {
    if (!isAvailable) {
      setError(STRINGS.dashboard.telemetryUnavailableError);
      return;
    }

    if (!shouldStream) {
      if (isStreamingRef.current) {
        stopTelemetry();
        isStreamingRef.current = false;
      }
      return;
    }

    let isMounted = true;
    setHistory([]);
    setError(null);

    async function loadInitialSnapshot() {
      try {
        const initialSnapshot = await getTelemetrySnapshot();
        if (isMounted && initialSnapshot) {
          setSnapshot(initialSnapshot);
        }
      } catch {
        if (isMounted) {
          setError(STRINGS.dashboard.telemetryReadError);
        }
      }
    }

    const unsubscribe = subscribeToTelemetry(nextSnapshot => {
      if (isMounted) {
        setSnapshot(nextSnapshot);
        setHistory(previous => [...previous.slice(-29), nextSnapshot]);
        setError(null);
      }
    });

    loadInitialSnapshot();
    startTelemetry();
    isStreamingRef.current = true;

    return () => {
      isMounted = false;
      unsubscribe();
      if (isStreamingRef.current) {
        stopTelemetry();
        isStreamingRef.current = false;
      }
    };
  }, [isAvailable, shouldStream]);

  return {
    snapshot,
    history,
    isAvailable,
    isActive: shouldStream,
    error,
  };
}
