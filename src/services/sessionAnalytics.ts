import type { QASession } from '../types/session';

export function summarizeSessions(sessions: QASession[]) {
  let wins = 0;
  let duration = 0;
  const losses = new Map<string, number>();
  const measured: number[] = [];

  for (const session of sessions) {
    duration += session.durationSec;
    if (session.avgFps > 0) {
      measured.push(session.avgFps);
    }
    if (session.result === 'WIN') {
      wins += 1;
    } else {
      const label = `${session.gameName} · ${session.levelName}`;
      losses.set(label, (losses.get(label) ?? 0) + 1);
    }
  }

  return {
    count: sessions.length,
    winRate: sessions.length ? Math.round((100 * wins) / sessions.length) : 0,
    averageDuration: sessions.length ? Math.round(duration / sessions.length) : 0,
    averageFps: measured.length
      ? (measured.reduce((sum, value) => sum + value, 0) / measured.length).toFixed(1)
      : '—',
    history: measured.slice(0, 30).reverse(),
    hardest: [...losses.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
  };
}
