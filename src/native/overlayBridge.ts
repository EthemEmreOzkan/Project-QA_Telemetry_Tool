import { NativeEventEmitter, NativeModules } from 'react-native';
import type { CreateSessionInput, SessionResult } from '../types/session';

export const OVERLAY_STATE_CHANGED_EVENT = 'onOverlayStateChanged';
export const OVERLAY_SESSIONS_AVAILABLE_EVENT = 'onOverlaySessionsAvailable';

export type FpsAccess = 'missing' | 'offline' | 'permission' | 'ready';

interface NativeOverlayModule {
  hasOverlayPermission: () => Promise<boolean>;
  requestOverlayPermission: () => Promise<boolean>;
  startOverlay: (gameName: string) => Promise<boolean>;
  openShizuku: () => Promise<boolean>;
  fpsAccess: () => Promise<FpsAccess>;
  requestFpsAccess: () => Promise<FpsAccess>;
  stopOverlay: () => Promise<boolean>;
  isOverlayRunning: () => Promise<boolean>;
  consumePendingSessions: () => Promise<unknown>;
  addListener: (eventType: string) => void;
  removeListeners: (count: number) => void;
}

const overlayNativeModule = NativeModules.OverlayModule as
  | NativeOverlayModule
  | undefined;

let cachedEmitter: NativeEventEmitter | null = null;

function getOverlayEmitter(): NativeEventEmitter | null {
  if (!overlayNativeModule) {
    return null;
  }

  if (!cachedEmitter) {
    cachedEmitter = new NativeEventEmitter(overlayNativeModule);
  }

  return cachedEmitter;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseResult(value: unknown): SessionResult {
  return value === 'LOSE' ? 'LOSE' : 'WIN';
}

function parsePendingSession(item: unknown): CreateSessionInput | null {
  if (!isRecord(item)) {
    return null;
  }

  if (
    typeof item.gameName !== 'string' ||
    typeof item.levelName !== 'string' ||
    typeof item.durationSec !== 'number' ||
    typeof item.avgFps !== 'number' ||
    typeof item.avgTempC !== 'number' ||
    typeof item.maxTempC !== 'number' ||
    typeof item.avgRamMb !== 'number'
  ) {
    return null;
  }

  return {
    gameName: item.gameName,
    levelName: item.levelName,
    result: parseResult(item.result),
    durationSec: item.durationSec,
    avgFps: item.avgFps,
    droppedFrames:
      typeof item.droppedFrames === 'number' ? item.droppedFrames : 0,
    avgTempC: item.avgTempC,
    maxTempC: item.maxTempC,
    avgRamMb: item.avgRamMb,
    qaNotes: typeof item.qaNotes === 'string' ? item.qaNotes : '',
  };
}

export function isOverlayModuleAvailable(): boolean {
  return overlayNativeModule !== undefined;
}

export async function hasOverlayPermission(): Promise<boolean> {
  if (!overlayNativeModule) {
    return false;
  }
  return overlayNativeModule.hasOverlayPermission();
}

export async function requestOverlayPermission(): Promise<boolean> {
  if (!overlayNativeModule) {
    return false;
  }
  return overlayNativeModule.requestOverlayPermission();
}

export async function startOverlay(gameName: string): Promise<boolean> {
  if (!overlayNativeModule) {
    return false;
  }
  return overlayNativeModule.startOverlay(gameName);
}

export async function openShizuku(): Promise<boolean> {
  return overlayNativeModule ? overlayNativeModule.openShizuku() : false;
}

export async function getFpsAccess(request = false): Promise<FpsAccess> {
  if (!overlayNativeModule) {
    return 'offline';
  }
  return request
    ? overlayNativeModule.requestFpsAccess()
    : overlayNativeModule.fpsAccess();
}

export async function stopOverlay(): Promise<void> {
  if (!overlayNativeModule) {
    return;
  }
  await overlayNativeModule.stopOverlay();
}

export async function isOverlayRunning(): Promise<boolean> {
  if (!overlayNativeModule) {
    return false;
  }
  return overlayNativeModule.isOverlayRunning();
}

export async function consumePendingOverlaySessions(): Promise<
  CreateSessionInput[]
> {
  if (!overlayNativeModule) {
    return [];
  }

  const raw = await overlayNativeModule.consumePendingSessions();
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: CreateSessionInput[] = [];
  for (const item of raw) {
    const session = parsePendingSession(item);
    if (session) {
      parsed.push(session);
    }
  }
  return parsed;
}

export function subscribeToOverlayState(
  listener: (isRunning: boolean) => void,
): () => void {
  const emitter = getOverlayEmitter();
  if (!emitter) {
    return () => {};
  }

  const subscription = emitter.addListener(
    OVERLAY_STATE_CHANGED_EVENT,
    (payload: unknown) => {
      if (isRecord(payload) && typeof payload.isRunning === 'boolean') {
        listener(payload.isRunning);
      }
    },
  );

  return () => {
    subscription.remove();
  };
}

export function subscribeToOverlaySessionsAvailable(
  listener: () => void,
): () => void {
  const emitter = getOverlayEmitter();
  if (!emitter) {
    return () => {};
  }

  const subscription = emitter.addListener(
    OVERLAY_SESSIONS_AVAILABLE_EVENT,
    () => {
      listener();
    },
  );

  return () => {
    subscription.remove();
  };
}
