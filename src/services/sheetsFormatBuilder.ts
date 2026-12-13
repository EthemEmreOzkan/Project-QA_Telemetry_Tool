import type { BuiltThreeTablePayload } from '../types/sheets';

interface SheetRgbColor {
  red: number;
  green: number;
  blue: number;
}

interface SheetGridRange {
  sheetId: number;
  startRowIndex: number;
  endRowIndex: number;
  startColumnIndex: number;
  endColumnIndex: number;
}

function rgb(r: number, g: number, b: number): SheetRgbColor {
  return {
    red: Number((r / 255).toFixed(4)),
    green: Number((g / 255).toFixed(4)),
    blue: Number((b / 255).toFixed(4)),
  };
}

const SHEET_COLORS = {
  white: rgb(255, 255, 255),
  zebra: rgb(248, 250, 252),
  textDark: rgb(15, 23, 42),
  border: rgb(203, 213, 225),
  slateHeader: rgb(30, 41, 59),
  ldPrimary: rgb(30, 58, 95),
  ldSub: rgb(43, 76, 126),
  devPrimary: rgb(49, 46, 129),
  devSub: rgb(67, 56, 202),
  allPrimary: rgb(15, 118, 110),
  allSub: rgb(17, 94, 89),
  winBg: rgb(220, 252, 231),
  winText: rgb(22, 101, 52),
  loseBg: rgb(255, 228, 230),
  loseText: rgb(159, 18, 57),
  warnBg: rgb(254, 243, 199),
  warnText: rgb(146, 64, 14),
} as const;

function range(
  sheetId: number,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
): SheetGridRange {
  return {
    sheetId,
    startRowIndex: startRow,
    endRowIndex: endRow,
    startColumnIndex: startCol,
    endColumnIndex: endCol,
  };
}

function styleRange(
  gridRange: SheetGridRange,
  options: {
    bg: SheetRgbColor;
    fg: SheetRgbColor;
    bold?: boolean;
    fontSize?: number;
    align?: 'LEFT' | 'CENTER' | 'RIGHT';
    wrap?: boolean;
  },
): object {
  return {
    repeatCell: {
      range: gridRange,
      cell: {
        userEnteredFormat: {
          backgroundColor: options.bg,
          horizontalAlignment: options.align ?? 'CENTER',
          verticalAlignment: 'MIDDLE',
          wrapStrategy: options.wrap ? 'WRAP' : 'OVERFLOW_CELL',
          textFormat: {
            foregroundColor: options.fg,
            bold: options.bold ?? false,
            fontSize: options.fontSize ?? 10,
          },
        },
      },
      fields:
        'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)',
    },
  };
}

function borderRange(gridRange: SheetGridRange): object {
  const solid = {
    style: 'SOLID',
    width: 1,
    color: SHEET_COLORS.border,
  };

  return {
    updateBorders: {
      range: gridRange,
      top: solid,
      bottom: solid,
      left: solid,
      right: solid,
      innerHorizontal: solid,
      innerVertical: solid,
    },
  };
}

function columnWidth(
  sheetId: number,
  startCol: number,
  endCol: number,
  pixelSize: number,
): object {
  return {
    updateDimensionProperties: {
      range: {
        sheetId,
        dimension: 'COLUMNS',
        startIndex: startCol,
        endIndex: endCol,
      },
      properties: { pixelSize },
      fields: 'pixelSize',
    },
  };
}

export function buildSheetFormatRequests(
  sheetId: number,
  payload: BuiltThreeTablePayload,
): object[] {
  const requests: object[] = [];
  const { ldRowCount, attemptRowCount, ldRowStatuses, attemptStatuses, attemptDrops } =
    payload;

  // Reset header merges before re-applying cleanly
  requests.push({
    unmergeCells: {
      range: range(sheetId, 0, 3, 0, 25),
    },
  });

  // Merge banner and sub-banner cells for LD, DEV, and ALL DATA
  const merges: SheetGridRange[] = [
    range(sheetId, 0, 1, 0, 8),
    range(sheetId, 1, 2, 0, 8),
    range(sheetId, 0, 1, 9, 15),
    range(sheetId, 1, 2, 9, 15),
    range(sheetId, 0, 1, 16, 25),
    range(sheetId, 1, 2, 16, 24),
  ];

  for (const mergeRange of merges) {
    requests.push({
      mergeCells: {
        range: mergeRange,
        mergeType: 'MERGE_ALL',
      },
    });
  }

  // Row 1 Banners
  requests.push(
    styleRange(range(sheetId, 0, 1, 0, 8), {
      bg: SHEET_COLORS.ldPrimary,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 12,
    }),
    styleRange(range(sheetId, 0, 1, 9, 15), {
      bg: SHEET_COLORS.devPrimary,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 12,
    }),
    styleRange(range(sheetId, 0, 1, 16, 25), {
      bg: SHEET_COLORS.allPrimary,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 12,
    }),
  );

  // Row 2 Sub-banners
  requests.push(
    styleRange(range(sheetId, 1, 2, 0, 8), {
      bg: SHEET_COLORS.ldSub,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
    styleRange(range(sheetId, 1, 2, 9, 15), {
      bg: SHEET_COLORS.devSub,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
    styleRange(range(sheetId, 1, 2, 16, 25), {
      bg: SHEET_COLORS.allSub,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
  );

  // Row 3 Column Headers
  requests.push(
    styleRange(range(sheetId, 2, 3, 0, 8), {
      bg: SHEET_COLORS.slateHeader,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
    styleRange(range(sheetId, 2, 3, 9, 15), {
      bg: SHEET_COLORS.slateHeader,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
    styleRange(range(sheetId, 2, 3, 16, 25), {
      bg: SHEET_COLORS.slateHeader,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
  );

  // LD Data Rows + Zebra + Win/Lose Status Badges + TOTAL Row
  const ldDataEnd = ldRowCount - 1;
  for (let row = 3; row < ldDataEnd; row += 1) {
    const rowBg = row % 2 === 1 ? SHEET_COLORS.white : SHEET_COLORS.zebra;
    requests.push(
      styleRange(range(sheetId, row, row + 1, 0, 8), {
        bg: rowBg,
        fg: SHEET_COLORS.textDark,
      }),
    );

    const status = ldRowStatuses[row - 3];
    if (status) {
      requests.push(
        styleRange(range(sheetId, row, row + 1, 1, 2), {
          bg: status === 'WIN' ? SHEET_COLORS.winBg : SHEET_COLORS.loseBg,
          fg: status === 'WIN' ? SHEET_COLORS.winText : SHEET_COLORS.loseText,
          bold: true,
        }),
      );
    }
  }

  // LD TOTAL Row
  requests.push(
    styleRange(range(sheetId, ldDataEnd, ldRowCount, 0, 8), {
      bg: SHEET_COLORS.slateHeader,
      fg: SHEET_COLORS.white,
      bold: true,
      fontSize: 10,
    }),
  );

  // DEV & ALL DATA Rows + Zebra + Status + Drops Highlights
  for (let row = 3; row < attemptRowCount; row += 1) {
    const rowBg = row % 2 === 1 ? SHEET_COLORS.white : SHEET_COLORS.zebra;
    requests.push(
      styleRange(range(sheetId, row, row + 1, 9, 14), {
        bg: rowBg,
        fg: SHEET_COLORS.textDark,
      }),
      styleRange(range(sheetId, row, row + 1, 14, 15), {
        bg: rowBg,
        fg: SHEET_COLORS.textDark,
        align: 'LEFT',
        wrap: true,
      }),
      styleRange(range(sheetId, row, row + 1, 16, 24), {
        bg: rowBg,
        fg: SHEET_COLORS.textDark,
      }),
      styleRange(range(sheetId, row, row + 1, 24, 25), {
        bg: rowBg,
        fg: SHEET_COLORS.textDark,
        align: 'LEFT',
        wrap: true,
      }),
    );

    const status = attemptStatuses[row - 3];
    if (status) {
      requests.push(
        styleRange(range(sheetId, row, row + 1, 18, 19), {
          bg: status === 'WIN' ? SHEET_COLORS.winBg : SHEET_COLORS.loseBg,
          fg: status === 'WIN' ? SHEET_COLORS.winText : SHEET_COLORS.loseText,
          bold: true,
        }),
      );
    }

    const drops = attemptDrops[row - 3] ?? 0;
    if (drops > 0) {
      requests.push(
        styleRange(range(sheetId, row, row + 1, 13, 14), {
          bg: SHEET_COLORS.warnBg,
          fg: SHEET_COLORS.warnText,
          bold: true,
        }),
        styleRange(range(sheetId, row, row + 1, 23, 24), {
          bg: SHEET_COLORS.warnBg,
          fg: SHEET_COLORS.warnText,
          bold: true,
        }),
      );
    }
  }

  // Borders around all 3 tables
  requests.push(
    borderRange(range(sheetId, 0, ldRowCount, 0, 8)),
    borderRange(range(sheetId, 0, attemptRowCount, 9, 15)),
    borderRange(range(sheetId, 0, attemptRowCount, 16, 25)),
  );

  // Freeze top 3 header rows
  requests.push({
    updateSheetProperties: {
      properties: {
        sheetId,
        gridProperties: {
          frozenRowCount: 3,
        },
      },
      fields: 'gridProperties.frozenRowCount',
    },
  });

  // Clean column widths (narrow separators I & P, wider Logs & Timestamps)
  requests.push(
    columnWidth(sheetId, 0, 1, 125),
    columnWidth(sheetId, 1, 7, 105),
    columnWidth(sheetId, 7, 8, 140),
    columnWidth(sheetId, 8, 9, 26),
    columnWidth(sheetId, 9, 10, 125),
    columnWidth(sheetId, 10, 11, 140),
    columnWidth(sheetId, 11, 14, 96),
    columnWidth(sheetId, 14, 15, 250),
    columnWidth(sheetId, 15, 16, 26),
    columnWidth(sheetId, 16, 17, 125),
    columnWidth(sheetId, 17, 18, 140),
    columnWidth(sheetId, 18, 24, 98),
    columnWidth(sheetId, 24, 25, 250),
  );

  return requests;
}
