export type SessionResult = 'WIN' | 'LOSE';

export interface QASession {
  id: string;
  gameName: string;
  levelName: string;
  result: SessionResult;
  durationSec: number;
  avgFps: number;
  droppedFrames: number;
  avgTempC: number;
  maxTempC: number;
  avgRamMb: number;
  qaNotes: string;
  isSynced: boolean;
  createdAt: string;
}

export interface CreateSessionInput {
  gameName: string;
  levelName: string;
  result: SessionResult;
  durationSec: number;
  avgFps: number;
  droppedFrames: number;
  avgTempC: number;
  maxTempC: number;
  avgRamMb: number;
  qaNotes: string;
}

export interface UpdateSessionInput {
  levelName: string;
  result: SessionResult;
  qaNotes: string;
}
