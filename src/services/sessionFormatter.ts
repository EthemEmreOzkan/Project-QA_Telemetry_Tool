import { STRINGS } from '../config/strings';

function padTwoDigits(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }

  const day = padTwoDigits(date.getDate());
  const month = padTwoDigits(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());

  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

export function formatDuration(durationSec: number): string {
  if (durationSec < 60) {
    return `${durationSec} ${STRINGS.sessions.durationSuffix}`;
  }

  const minutes = Math.floor(durationSec / 60);
  const remainingSec = durationSec % 60;
  return `${minutes}dk ${padTwoDigits(remainingSec)}${STRINGS.sessions.durationSuffix}`;
}
