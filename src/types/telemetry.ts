export type ThermalStatus =
  | 'NONE'
  | 'LIGHT'
  | 'MODERATE'
  | 'SEVERE'
  | 'CRITICAL';

export interface TelemetrySnapshot {
  fps: number;
  droppedFrames: number;
  batteryTempC: number;
  thermalStatus: ThermalStatus;
  thermalHeadroom: number | null;
  usedRamMb: number;
  availableRamMb: number;
  totalRamMb: number;
  timestamp: number;
}
