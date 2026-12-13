import { GOOGLE_SHEETS_CONFIG } from '../config/googleAuth';
import { STRINGS } from '../config/strings';
import { UNASSIGNED_PROJECT_NAME } from '../types/project';
import type { QASession } from '../types/session';
import type {
  SheetsBatchClearRequestBody,
  SheetsBatchUpdateRequestBody,
  SheetsBatchUpdateResponse,
  SheetsSyncResult,
} from '../types/sheets';
import { buildSheetFormatRequests } from './sheetsFormatBuilder';
import { buildThreeTablePayload, formatSheetRange } from './sheetsTableBuilder';

const SPREADSHEET_URL_PATTERN = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/;
const ILLEGAL_TAB_CHARS = /[[\]*?:/\\]/g;
const MAX_TAB_TITLE_LENGTH = 90;

export class SheetsSyncError extends Error {
  readonly statusCode: number | null;

  constructor(message: string, statusCode: number | null = null) {
    super(message);
    this.name = 'SheetsSyncError';
    this.statusCode = statusCode;
  }
}

export function extractSpreadsheetId(rawInput: string): string {
  const trimmed = rawInput.trim();
  const match = SPREADSHEET_URL_PATTERN.exec(trimmed);

  if (match && match[1]) {
    return match[1];
  }

  return trimmed;
}

export function sanitizeSheetTabTitle(projectName: string): string {
  const cleaned = projectName
    .replace(ILLEGAL_TAB_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TAB_TITLE_LENGTH);

  return cleaned.length > 0 ? cleaned : UNASSIGNED_PROJECT_NAME;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseTotalUpdatedRows(payload: unknown): number {
  if (!isRecord(payload)) {
    return 0;
  }

  const response = payload as SheetsBatchUpdateResponse;
  return typeof response.totalUpdatedRows === 'number'
    ? response.totalUpdatedRows
    : 0;
}

function resolveHttpErrorMessage(status: number): string {
  if (status === 401 || status === 403) {
    return STRINGS.sheets.unauthorizedError;
  }

  if (status === 404) {
    return STRINGS.sheets.notFoundError;
  }

  return STRINGS.sheets.genericError;
}

async function requestSheetsJson(
  endpoint: string,
  accessToken: string,
  method: 'GET' | 'POST',
  body?: object,
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(endpoint, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new SheetsSyncError(STRINGS.sheets.networkError);
  }

  if (!response.ok) {
    throw new SheetsSyncError(
      resolveHttpErrorMessage(response.status),
      response.status,
    );
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

interface ExistingSheetTab {
  sheetId: number;
  title: string;
}

function parseSheetTabs(payload: unknown): ExistingSheetTab[] {
  if (!isRecord(payload) || !Array.isArray(payload.sheets)) {
    return [];
  }

  const tabs: ExistingSheetTab[] = [];
  for (const sheet of payload.sheets) {
    if (!isRecord(sheet) || !isRecord(sheet.properties)) {
      continue;
    }
    const { sheetId, title } = sheet.properties;
    if (typeof sheetId === 'number' && typeof title === 'string') {
      tabs.push({ sheetId, title });
    }
  }
  return tabs;
}

function parseAddedSheetId(payload: unknown): number | null {
  if (!isRecord(payload) || !Array.isArray(payload.replies)) {
    return null;
  }

  const firstReply = payload.replies[0];
  if (
    !isRecord(firstReply) ||
    !isRecord(firstReply.addSheet) ||
    !isRecord(firstReply.addSheet.properties)
  ) {
    return null;
  }

  const { sheetId } = firstReply.addSheet.properties;
  return typeof sheetId === 'number' ? sheetId : null;
}

async function ensureProjectSheetTab(
  encodedId: string,
  accessToken: string,
  desiredTitle: string,
): Promise<ExistingSheetTab> {
  const metadataEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}?fields=sheets.properties(sheetId,title)`;
  const metadataJson = await requestSheetsJson(
    metadataEndpoint,
    accessToken,
    'GET',
  );
  const existingTabs = parseSheetTabs(metadataJson);

  const matched = existingTabs.find(
    tab => tab.title.toLowerCase() === desiredTitle.toLowerCase(),
  );
  if (matched) {
    return matched;
  }

  const batchEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}:batchUpdate`;
  const addReply = await requestSheetsJson(batchEndpoint, accessToken, 'POST', {
    requests: [
      {
        addSheet: {
          properties: {
            title: desiredTitle,
          },
        },
      },
    ],
  });

  const createdSheetId = parseAddedSheetId(addReply);
  if (createdSheetId === null) {
    throw new SheetsSyncError(STRINGS.sheets.genericError);
  }

  return { sheetId: createdSheetId, title: desiredTitle };
}

interface SyncSessionsParams {
  spreadsheetId: string;
  accessToken: string;
  sessions: QASession[];
  projectName: string;
}

export async function syncSessionsToSheet({
  spreadsheetId,
  accessToken,
  sessions,
  projectName,
}: SyncSessionsParams): Promise<SheetsSyncResult> {
  const cleanSpreadsheetId = extractSpreadsheetId(spreadsheetId);

  if (!cleanSpreadsheetId) {
    throw new SheetsSyncError(STRINGS.sheets.missingSheetIdError);
  }

  if (sessions.length === 0) {
    throw new SheetsSyncError(STRINGS.sheets.noPendingSessions);
  }

  const encodedId = encodeURIComponent(cleanSpreadsheetId);
  const desiredTitle = sanitizeSheetTabTitle(projectName);
  const targetTab = await ensureProjectSheetTab(
    encodedId,
    accessToken,
    desiredTitle,
  );

  const clearEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}/values:batchClear`;
  const clearBody: SheetsBatchClearRequestBody = {
    ranges: GOOGLE_SHEETS_CONFIG.CLEAR_RANGES.map(colRange =>
      formatSheetRange(targetTab.title, colRange),
    ),
  };
  await requestSheetsJson(clearEndpoint, accessToken, 'POST', clearBody);

  const payload = buildThreeTablePayload(sessions, targetTab.title);
  const valuesUpdateEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}/values:batchUpdate`;
  const updateBody: SheetsBatchUpdateRequestBody = {
    valueInputOption: GOOGLE_SHEETS_CONFIG.VALUE_INPUT_OPTION,
    data: payload.ranges,
  };
  const updateJson = await requestSheetsJson(
    valuesUpdateEndpoint,
    accessToken,
    'POST',
    updateBody,
  );

  const formatEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}:batchUpdate`;
  const formatRequests = buildSheetFormatRequests(targetTab.sheetId, payload);
  await requestSheetsJson(formatEndpoint, accessToken, 'POST', {
    requests: formatRequests,
  });

  return {
    syncedCount: sessions.length,
    sheetTitle: targetTab.title,
    totalUpdatedRows: parseTotalUpdatedRows(updateJson),
  };
}
