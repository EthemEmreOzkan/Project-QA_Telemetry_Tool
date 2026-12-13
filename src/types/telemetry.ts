export type ThermalStatus = 'NORMAL' | 'WARM' | 'HOT';

export interface TelemetrySnapshot {
  fps: number;
  tempC: number;
  ramMb: number;
  totalRamMb: number;
  thermalStatus: ThermalStatus;
  sampleCount: number;
}
