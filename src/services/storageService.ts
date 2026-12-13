import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';
import type {
  CreateSessionInput,
  QASession,
  UpdateSessionInput,
} from '../types/session';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidSession(value: unknown): value is QASession {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.gameName === 'string' &&
    typeof value.levelName === 'string' &&
    (value.result === 'WIN' || value.result === 'LOSE') &&
    typeof value.durationSec === 'number' &&
    typeof value.avgFps === 'number' &&
    typeof value.avgTempC === 'number' &&
    typeof value.maxTempC === 'number' &&
    typeof value.avgRamMb === 'number' &&
    typeof value.qaNotes === 'string' &&
    typeof value.isSynced === 'boolean' &&
    typeof value.createdAt === 'string'
  );
}

function parseStoredSessions(raw: string): QASession[] {
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(isValidSession);
}

function generateSessionId(): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `session-${timestamp}-${randomPart}`;
}

async function saveSessions(sessions: QASession[]): Promise<void> {
  const serialized = JSON.stringify(sessions);
  await AsyncStorage.setItem(STORAGE_KEYS.SESSIONS, serialized);
}

export async function loadSessions(): Promise<QASession[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.SESSIONS);

  if (!raw) {
    return [];
  }

  const sessions = parseStoredSessions(raw);
  return sessions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createSession(
  input: CreateSessionInput,
): Promise<QASession[]> {
  const existing = await loadSessions();

  const newSession: QASession = {
    id: generateSessionId(),
    gameName: input.gameName.trim(),
    levelName: input.levelName.trim(),
    result: input.result,
    durationSec: input.durationSec,
    avgFps: input.avgFps,
    avgTempC: input.avgTempC,
    maxTempC: input.maxTempC,
    avgRamMb: input.avgRamMb,
    qaNotes: input.qaNotes.trim(),
    isSynced: false,
    createdAt: new Date().toISOString(),
  };

  const updated = [newSession, ...existing];
  await saveSessions(updated);
  return updated;
}

export async function updateSession(
  sessionId: string,
  updates: UpdateSessionInput,
): Promise<QASession[]> {
  const existing = await loadSessions();

  const updated = existing.map(session => {
    if (session.id !== sessionId) {
      return session;
    }

    return {
      ...session,
      levelName: updates.levelName.trim(),
      result: updates.result,
      qaNotes: updates.qaNotes.trim(),
      isSynced: false,
    };
  });

  await saveSessions(updated);
  return updated;
}

export async function deleteSession(sessionId: string): Promise<QASession[]> {
  const existing = await loadSessions();
  const updated = existing.filter(session => session.id !== sessionId);
  await saveSessions(updated);
  return updated;
}
