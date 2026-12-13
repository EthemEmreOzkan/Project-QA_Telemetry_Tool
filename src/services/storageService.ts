import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';
import type {
  CreateProjectInput,
  QAProject,
} from '../types/project';
import type {
  CreateSessionInput,
  QASession,
  UpdateSessionInput,
} from '../types/session';
import type { AppSettings } from '../types/settings';

const DEFAULT_APP_SETTINGS: AppSettings = {
  gameName: '',
  googleSheetId: '',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseStoredSession(value: unknown): QASession | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.id !== 'string' ||
    typeof value.gameName !== 'string' ||
    typeof value.levelName !== 'string' ||
    (value.result !== 'WIN' && value.result !== 'LOSE') ||
    typeof value.durationSec !== 'number' ||
    typeof value.avgFps !== 'number' ||
    typeof value.avgTempC !== 'number' ||
    typeof value.maxTempC !== 'number' ||
    typeof value.avgRamMb !== 'number' ||
    typeof value.qaNotes !== 'string' ||
    typeof value.isSynced !== 'boolean' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }

  return {
    id: value.id,
    gameName: value.gameName,
    levelName: value.levelName,
    result: value.result,
    durationSec: value.durationSec,
    avgFps: value.avgFps,
    droppedFrames:
      typeof value.droppedFrames === 'number' ? value.droppedFrames : 0,
    avgTempC: value.avgTempC,
    maxTempC: value.maxTempC,
    avgRamMb: value.avgRamMb,
    qaNotes: value.qaNotes,
    isSynced: value.isSynced,
    createdAt: value.createdAt,
  };
}

function parseStoredSessions(raw: string): QASession[] {
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    return [];
  }

  const sessions: QASession[] = [];
  for (const item of parsed) {
    const valid = parseStoredSession(item);
    if (valid) {
      sessions.push(valid);
    }
  }
  return sessions;
}

function generateId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${timestamp}-${randomPart}`;
}

function parseStoredProject(value: unknown): QAProject | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.createdAt !== 'string'
  ) {
    return null;
  }

  return {
    id: value.id,
    name: value.name,
    googleSheetId:
      typeof value.googleSheetId === 'string' ? value.googleSheetId : '',
    createdAt: value.createdAt,
  };
}

function parseStoredProjects(raw: string): QAProject[] {
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    return [];
  }

  const projects: QAProject[] = [];
  for (const item of parsed) {
    const valid = parseStoredProject(item);
    if (valid) {
      projects.push(valid);
    }
  }
  return projects;
}

async function saveProjects(projects: QAProject[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
}

export async function loadProjects(): Promise<QAProject[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.PROJECTS);

  if (!raw) {
    return [];
  }

  return parseStoredProjects(raw).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export async function createProject(
  input: CreateProjectInput,
): Promise<{ project: QAProject; projects: QAProject[] }> {
  const existing = await loadProjects();
  const trimmedName = input.name.trim();

  const duplicate = existing.find(
    item => item.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicate) {
    return { project: duplicate, projects: existing };
  }

  const newProject: QAProject = {
    id: generateId('project'),
    name: trimmedName,
    googleSheetId: (input.googleSheetId ?? '').trim(),
    createdAt: new Date().toISOString(),
  };

  const updated = [newProject, ...existing];
  await saveProjects(updated);
  return { project: newProject, projects: updated };
}

export async function deleteProject(projectId: string): Promise<QAProject[]> {
  const existing = await loadProjects();
  const updated = existing.filter(item => item.id !== projectId);
  await saveProjects(updated);
  return updated;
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
  return createSessionsBatch([input]);
}

export async function createSessionsBatch(
  inputs: CreateSessionInput[],
): Promise<QASession[]> {
  if (inputs.length === 0) {
    return loadSessions();
  }

  const existing = await loadSessions();
  const baseTimestamp = Date.now();

  const newSessions: QASession[] = inputs.map((input, index) => ({
    id: generateId('session'),
    gameName: input.gameName.trim(),
    levelName: input.levelName.trim(),
    result: input.result,
    durationSec: input.durationSec,
    avgFps: input.avgFps,
    droppedFrames: input.droppedFrames,
    avgTempC: input.avgTempC,
    maxTempC: input.maxTempC,
    avgRamMb: input.avgRamMb,
    qaNotes: input.qaNotes.trim(),
    isSynced: false,
    createdAt: new Date(baseTimestamp + index).toISOString(),
  }));

  const updated = [...newSessions.reverse(), ...existing];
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

export async function markSessionsSynced(
  sessionIds: string[],
): Promise<QASession[]> {
  const idSet = new Set(sessionIds);
  const existing = await loadSessions();

  const updated = existing.map(session => {
    if (!idSet.has(session.id)) {
      return session;
    }

    return {
      ...session,
      isSynced: true,
    };
  });

  await saveSessions(updated);
  return updated;
}

export async function loadAppSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.APP_SETTINGS);

  if (!raw) {
    return DEFAULT_APP_SETTINGS;
  }

  const parsed: unknown = JSON.parse(raw);

  if (!isRecord(parsed)) {
    return DEFAULT_APP_SETTINGS;
  }

  return {
    gameName: typeof parsed.gameName === 'string' ? parsed.gameName : '',
    googleSheetId:
      typeof parsed.googleSheetId === 'string' ? parsed.googleSheetId : '',
  };
}

export async function saveAppSettings(settings: AppSettings): Promise<AppSettings> {
  const normalized: AppSettings = {
    gameName: settings.gameName.trim(),
    googleSheetId: settings.googleSheetId.trim(),
  };

  await AsyncStorage.setItem(
    STORAGE_KEYS.APP_SETTINGS,
    JSON.stringify(normalized),
  );

  return normalized;
}
