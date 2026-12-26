import { summarizeSessions } from '../src/services/sessionAnalytics';
import { buildThreeTablePayload } from '../src/services/sheetsTableBuilder';
import type { QASession } from '../src/types/session';

function attempt(id: number, result: 'WIN' | 'LOSE', avgFps: number): QASession {
  return {
    id: String(id),
    gameName: 'Alpha',
    levelName: 'Level 12',
    createdAt: new Date(id * 1000).toISOString(),
    durationSec: 12,
    result,
    avgFps,
    droppedFrames: 0,
    avgTempC: 32,
    maxTempC: 34,
    avgRamMb: 2000,
    isSynced: false,
    qaNotes: 'Checkpoint',
  };
}

const runs = [attempt(3, 'WIN', 60), attempt(2, 'LOSE', 0), attempt(1, 'LOSE', 30)];

test('groups retries and skips missing FPS without losing outcomes', () => {
  expect(summarizeSessions(runs)).toMatchObject({
    count: 3, winRate: 33, averageDuration: 12, averageFps: '45.0',
    history: [30, 60], hardest: [['Alpha · Level 12', 2]],
  });
});

test('keeps levels from separate projects distinct', () => {
  const other = { ...attempt(4, 'LOSE', 60), gameName: 'Beta' };
  expect(summarizeSessions([other, ...runs]).hardest).toHaveLength(2);
});

test('handles empty and unmeasured projects', () => {
  expect(summarizeSessions([]).count).toBe(0);
  expect(summarizeSessions([attempt(1, 'WIN', 0)]).averageFps).toBe('—');
});

test('writes two losses and one win to a single LD row', () => {
  const { ranges } = buildThreeTablePayload(runs, 'Alpha');
  expect(ranges[0].values[3].slice(0, 6)).toEqual(['Level 12', 'Win', 2, 1, 12, 36]);
  expect(ranges[1].values[4].slice(3, 5)).toEqual(['', '']);
  expect(ranges[2].values[4].slice(6, 8)).toEqual(['', '']);
  expect(ranges[2].values[4][8]).toContain('Checkpoint');
});

test('limits chart history to the last 30 measured runs', () => {
  const many = Array.from({ length: 36 }, (_, i) => attempt(36 - i, 'WIN', 60 - i));
  expect(summarizeSessions(many).history).toEqual(
    Array.from({ length: 30 }, (_, i) => 31 + i),
  );
});
