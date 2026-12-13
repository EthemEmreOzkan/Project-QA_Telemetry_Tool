import { GOOGLE_SHEETS_CONFIG } from '../config/googleAuth';
import { STRINGS } from '../config/strings';
import type { QASession } from '../types/session';
import type {
  SheetsBatchClearRequestBody,
  SheetsBatchUpdateRequestBody,
  SheetsBatchUpdateResponse,
  SheetsSyncResult,
} from '../types/sheets';
import { buildThreeTableRanges } from './sheetsTableBuilder';

const SPREADSHEET_URL_PATTERN = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/;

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

async function postSheetsJson(
  endpoint: string,
  accessToken: string,
  body: object,
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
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

interface SyncSessionsParams {
  spreadsheetId: string;
  accessToken: string;
  sessions: QASession[];
}

export async function syncSessionsToSheet({
  spreadsheetId,
  accessToken,
  sessions,
}: SyncSessionsParams): Promise<SheetsSyncResult> {
  const cleanSpreadsheetId = extractSpreadsheetId(spreadsheetId);

  if (!cleanSpreadsheetId) {
    throw new SheetsSyncError(STRINGS.sheets.missingSheetIdError);
  }

  if (sessions.length === 0) {
    throw new SheetsSyncError(STRINGS.sheets.noPendingSessions);
  }

  const encodedId = encodeURIComponent(cleanSpreadsheetId);
  const clearEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}/values:batchClear`;
  const updateEndpoint = `${GOOGLE_SHEETS_CONFIG.BASE_URL}/${encodedId}/values:batchUpdate`;

  const clearBody: SheetsBatchClearRequestBody = {
    ranges: [...GOOGLE_SHEETS_CONFIG.CLEAR_RANGES],
  };
  await postSheetsJson(clearEndpoint, accessToken, clearBody);

  const tableRanges = buildThreeTableRanges(sessions);
  const updateBody: SheetsBatchUpdateRequestBody = {
    valueInputOption: GOOGLE_SHEETS_CONFIG.VALUE_INPUT_OPTION,
    data: tableRanges,
  };

  const json = await postSheetsJson(updateEndpoint, accessToken, updateBody);
  const totalUpdatedRows = parseTotalUpdatedRows(json);

  return {
    syncedCount: sessions.length,
    totalUpdatedRows,
  };
}
