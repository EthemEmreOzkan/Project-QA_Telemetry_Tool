export type SheetCellValue = string | number | boolean;

export interface SheetsValueRange {
  range: string;
  values: SheetCellValue[][];
}

export interface SheetsBatchClearRequestBody {
  ranges: string[];
}

export interface SheetsBatchUpdateRequestBody {
  valueInputOption: string;
  data: SheetsValueRange[];
}

export interface SheetsBatchUpdateResponse {
  spreadsheetId?: string;
  totalUpdatedRows?: number;
  totalUpdatedCells?: number;
}

export interface SheetsSyncResult {
  syncedCount: number;
  totalUpdatedRows: number;
}
