import { NativeEventEmitter, NativeModules } from 'react-native';
import type { TelemetrySnapshot, ThermalStatus } from '../types/telemetry';

export const TELEMETRY_UPDATE_EVENT = 'onTelemetryUpdate';

interface NativeTelemetryModule {
  startTelemetry: () => void;
  stopTelemetry: () => void;
  getSnapshot: () => Promise<unknown>;
  addListener: (eventType: string) => void;
  removeListeners: (count: number) => void;
}

const VALID_THERMAL_STATUSES: ReadonlySet<ThermalStatus> = new Set([
  'NONE',
  'LIGHT',
  'MODERATE',
  'SEVERE',
  'CRITICAL',
]);

const telemetryNativeModule = NativeModules.TelemetryModule as
  | NativeTelemetryModule
  | undefined;

let cachedEmitter: NativeEventEmitter | null = null;

function getTelemetryEmitter(): NativeEventEmitter | null {
  if (!telemetryNativeModule) {
    return null;
  }

  if (!cachedEmitter) {
    cachedEmitter = new NativeEventEmitter(telemetryNativeModule);
  }

  return cachedEmitter;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseThermalStatus(value: unknown): ThermalStatus {
  if (
    typeof value === 'string' &&
    VALID_THERMAL_STATUSES.has(value as ThermalStatus)
  ) {
    return value as ThermalStatus;
  }

  return 'NONE';
}

function parseTelemetrySnapshot(payload: unknown): TelemetrySnapshot | null {
  if (!isRecord(payload)) {
    return null;
  }

  if (
    typeof payload.fps !== 'number' ||
    typeof payload.batteryTempC !== 'number' ||
    typeof payload.usedRamMb !== 'number' ||
    typeof payload.availableRamMb !== 'number' ||
    typeof payload.totalRamMb !== 'number' ||
    typeof payload.timestamp !== 'number'
  ) {
    return null;
  }

  return {
    fps: payload.fps,
    droppedFrames:
      typeof payload.droppedFrames === 'number' ? payload.droppedFrames : 0,
    batteryTempC: payload.batteryTempC,
    thermalStatus: parseThermalStatus(payload.thermalStatus),
    thermalHeadroom:
      typeof payload.thermalHeadroom === 'number'
        ? payload.thermalHeadroom
        : null,
    usedRamMb: payload.usedRamMb,
    availableRamMb: payload.availableRamMb,
    totalRamMb: payload.totalRamMb,
    timestamp: payload.timestamp,
  };
}

export function isTelemetryModuleAvailable(): boolean {
  return telemetryNativeModule !== undefined;
}

export function startTelemetry(): void {
  telemetryNativeModule?.startTelemetry();
}

export function stopTelemetry(): void {
  telemetryNativeModule?.stopTelemetry();
}

export async function getTelemetrySnapshot(): Promise<TelemetrySnapshot | null> {
  if (!telemetryNativeModule) {
    return null;
  }

  const raw = await telemetryNativeModule.getSnapshot();
  return parseTelemetrySnapshot(raw);
}

export function subscribeToTelemetry(
  listener: (snapshot: TelemetrySnapshot) => void,
): () => void {
  const emitter = getTelemetryEmitter();

  if (!emitter) {
    return () => {};
  }

  const subscription = emitter.addListener(
    TELEMETRY_UPDATE_EVENT,
    (rawPayload: unknown) => {
      const snapshot = parseTelemetrySnapshot(rawPayload);
      if (snapshot) {
        listener(snapshot);
      }
    },
  );

  return () => {
    subscription.remove();
  };
}
