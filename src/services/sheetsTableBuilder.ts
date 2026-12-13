import type { QASession, SessionResult } from '../types/session';
import type { SheetCellValue, SheetsValueRange } from '../types/sheets';
import { formatSessionDate } from './sessionFormatter';

interface LevelAggregate {
  levelLabel: string;
  lastStatus: SessionResult;
  failCount: number;
  winCount: number;
  lastAttemptTime: number;
  cumulativeTime: number;
  lastUpdated: string;
}

function formatStatusLabel(result: SessionResult): string {
  return result === 'WIN' ? 'Win' : 'Lose';
}

function buildLogText(session: QASession): string {
  const telemetrySummary = `Temp:${session.avgTempC}/${session.maxTempC}°C | RAM:${session.avgRamMb}MB`;
  const trimmedNotes = session.qaNotes.trim();

  if (!trimmedNotes) {
    return telemetrySummary;
  }

  return `${trimmedNotes} (${telemetrySummary})`;
}

function resolveLevelLabel(
  session: QASession,
  hasMultipleGames: boolean,
): string {
  if (hasMultipleGames) {
    return `${session.gameName} - ${session.levelName}`;
  }
  return session.levelName;
}

export function buildThreeTableRanges(
  sessions: QASession[],
): SheetsValueRange[] {
  const chronological = [...sessions].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  const uniqueGames = new Set(
    chronological.map(item => item.gameName.trim().toLowerCase()),
  );
  const hasMultipleGames = uniqueGames.size > 1;

  const levelMap = new Map<string, LevelAggregate>();
  const devRows: SheetCellValue[][] = [
    ['PERFORMANCE (DEV)', '', '', '', '', ''],
    ['PERFORMANS DETAYLARI', '', '', '', '', ''],
    ['LevelID', 'Timestamp', 'AttemptTime', 'AvgFPS', 'Drops', 'Logs'],
  ];

  const allDataRows: SheetCellValue[][] = [
    ['ALL DATA', '', '', '', '', '', '', '', ''],
    ['GENEL', '', '', '', '', '', '', '', 'LOGS'],
    [
      'LevelID',
      'Timestamp',
      'Status',
      'AttemptTime',
      'CumulativeTime',
      'FailCount',
      'AvgFPS',
      'Drops',
      'Logs',
    ],
  ];

  for (const session of chronological) {
    const levelLabel = resolveLevelLabel(session, hasMultipleGames);
    const levelKey = `${session.gameName.trim().toLowerCase()}::${session.levelName.trim().toLowerCase()}`;
    const formattedDate = formatSessionDate(session.createdAt);
    const statusLabel = formatStatusLabel(session.result);
    const logText = buildLogText(session);

    const existing = levelMap.get(levelKey);
    const nextFailCount =
      (existing?.failCount ?? 0) + (session.result === 'LOSE' ? 1 : 0);
    const nextWinCount =
      (existing?.winCount ?? 0) + (session.result === 'WIN' ? 1 : 0);
    const nextCumulativeTime =
      (existing?.cumulativeTime ?? 0) + session.durationSec;

    levelMap.set(levelKey, {
      levelLabel,
      lastStatus: session.result,
      failCount: nextFailCount,
      winCount: nextWinCount,
      lastAttemptTime: session.durationSec,
      cumulativeTime: nextCumulativeTime,
      lastUpdated: formattedDate,
    });

    devRows.push([
      levelLabel,
      formattedDate,
      session.durationSec,
      session.avgFps,
      session.droppedFrames,
      logText,
    ]);

    allDataRows.push([
      levelLabel,
      formattedDate,
      statusLabel,
      session.durationSec,
      nextCumulativeTime,
      nextFailCount,
      session.avgFps,
      session.droppedFrames,
      logText,
    ]);
  }

  const ldRows: SheetCellValue[][] = [
    ['LEVEL DESIGN (LD)', '', '', '', '', '', '', ''],
    ['GENEL BİLGİLER', '', '', '', '', '', '', ''],
    [
      'LevelID',
      'Status',
      'FailCount',
      'WinCount',
      'AttemptTime',
      'CumulativeTime',
      'RunningTotalTime',
      'LastUpdated',
    ],
  ];

  let runningTotalTime = 0;
  let totalFails = 0;
  let totalWins = 0;
  let latestUpdated = '-';

  for (const level of levelMap.values()) {
    runningTotalTime += level.cumulativeTime;
    totalFails += level.failCount;
    totalWins += level.winCount;
    latestUpdated = level.lastUpdated;

    ldRows.push([
      level.levelLabel,
      formatStatusLabel(level.lastStatus),
      level.failCount,
      level.winCount,
      level.lastAttemptTime,
      level.cumulativeTime,
      runningTotalTime,
      level.lastUpdated,
    ]);
  }

  ldRows.push([
    'TOTAL',
    '-',
    totalFails,
    totalWins,
    '-',
    '-',
    runningTotalTime,
    latestUpdated,
  ]);

  return [
    {
      range: `A1:H${ldRows.length}`,
      values: ldRows,
    },
    {
      range: `J1:O${devRows.length}`,
      values: devRows,
    },
    {
      range: `Q1:Y${allDataRows.length}`,
      values: allDataRows,
    },
  ];
}
