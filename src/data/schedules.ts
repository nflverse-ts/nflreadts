import type { Season } from '../types/common.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadSchedulesOptions, ScheduleRecord } from '../types/schedule.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildScheduleUrl } from '../utils/url.js';
import { loadFiltered } from './internal.js';

const VALID_ROOF_VALUES = new Set<string>(['closed', 'dome', 'outdoors', 'open', 'retractable']);

function cleanRoof(rows: ScheduleRecord[]): ScheduleRecord[] {
  for (const row of rows) {
    if ('roof' in row) {
      const roof = row.roof;
      if (roof !== null && (typeof roof !== 'string' || !VALID_ROOF_VALUES.has(roof))) {
        row.roof = null;
      }
    }
  }
  return rows;
}

export async function loadSchedules(
  seasons?: Season | Season[] | true,
  options: LoadSchedulesOptions = {}
): Promise<Result<ScheduleRecord[], NflReadError>> {
  return loadFiltered<ScheduleRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: getCurrentSeason(),
    url: (format) => buildScheduleUrl(format),
    options,
    transform: cleanRoof,
  });
}
