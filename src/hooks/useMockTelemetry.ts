import { useEffect, useRef, useState } from 'react';
import {
  MOCK_TELEMETRY_BASELINE,
  MOCK_TELEMETRY_INTERVAL_MS,
  THERMAL_THRESHOLDS,
} from '../config/constants';
import type { TelemetrySnapshot, ThermalStatus } from '../types/telemetry';

function resolveThermalStatus(tempC: number): ThermalStatus {
  if (tempC >= THERMAL_THRESHOLDS.HOT_C) {
    return 'HOT';
  }

  if (tempC >= THERMAL_THRESHOLDS.WARM_C) {
    return 'WARM';
  }

  return 'NORMAL';
}

function createInitialSnapshot(): TelemetrySnapshot {
  return {
    fps: MOCK_TELEMETRY_BASELINE.FPS,
    tempC: MOCK_TELEMETRY_BASELINE.TEMP_C,
    ramMb: MOCK_TELEMETRY_BASELINE.RAM_MB,
    totalRamMb: MOCK_TELEMETRY_BASELINE.TOTAL_RAM_MB,
    thermalStatus: resolveThermalStatus(MOCK_TELEMETRY_BASELINE.TEMP_C),
    sampleCount: 0,
  };
}

function createMockSample(sampleCount: number): TelemetrySnapshot {
  const fpsDelta = (Math.random() - 0.5) * 4.2;
  const tempDelta = (Math.random() - 0.35) * 2.4;
  const ramDelta = Math.round((Math.random() - 0.5) * 180);

  const fps = Number(
    Math.min(60, Math.max(45, MOCK_TELEMETRY_BASELINE.FPS + fpsDelta)).toFixed(
      1,
    ),
  );
  const tempC = Number(
    Math.max(33, MOCK_TELEMETRY_BASELINE.TEMP_C + tempDelta).toFixed(1),
  );
  const ramMb = Math.max(1200, MOCK_TELEMETRY_BASELINE.RAM_MB + ramDelta);

  return {
    fps,
    tempC,
    ramMb,
    totalRamMb: MOCK_TELEMETRY_BASELINE.TOTAL_RAM_MB,
    thermalStatus: resolveThermalStatus(tempC),
    sampleCount,
  };
}

export function useMockTelemetry(isActive: boolean): TelemetrySnapshot {
  const [snapshot, setSnapshot] = useState<TelemetrySnapshot>(
    createInitialSnapshot,
  );
  const sampleCountRef = useRef(0);

  useEffect(() => {
    if (!isActive) {
      sampleCountRef.current = 0;
      setSnapshot(createInitialSnapshot());
      return;
    }

    const timerId = setInterval(() => {
      sampleCountRef.current += 1;
      setSnapshot(createMockSample(sampleCountRef.current));
    }, MOCK_TELEMETRY_INTERVAL_MS);

    return () => {
      clearInterval(timerId);
    };
  }, [isActive]);

  return snapshot;
}
