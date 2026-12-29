import type { Season } from '../types/common.js';
import { MIN_PARTICIPATION_SEASON } from '../types/constants.js';
import { Err, Ok, toNflReadError, type NflReadError, type Result } from '../types/error.js';
import type { LoadParticipationOptions, ParticipationRecord } from '../types/participation.js';
import type { PlayByPlayRecord } from '../types/pbp.js';
import { getCurrentSeason, getCurrentWeekByDate } from '../utils/datetime.js';
import { attachMetadata, getMetadata } from '../utils/metadata.js';
import { buildParticipationUrl } from '../utils/url.js';
import { loadPerSeason, resolveSeasonList } from './internal.js';
import { loadPbp } from './pbp.js';

function maxParticipationSeason(): Season {
  const current = getCurrentSeason();
  return getCurrentWeekByDate() >= 22 ? current : current - 1;
}

function joinParticipationWithPbp(
  participation: readonly ParticipationRecord[],
  pbp: readonly PlayByPlayRecord[]
): ParticipationRecord[] {
  const pbpByKey = new Map<string, PlayByPlayRecord>();
  for (const play of pbp) {
    pbpByKey.set(`${play.game_id}\0${Number(play.play_id)}`, play);
  }

  const joined: ParticipationRecord[] = [];
  for (const part of participation) {
    const playId = Number(part.play_id);
    const play = pbpByKey.get(`${part.nflverse_game_id}\0${playId}`);
    if (!play) continue;

    const { old_game_id: _dropOldGameId, ...partRest } = part;
    const { game_id: _dropGameId, ...pbpRest } = play;

    joined.push({
      ...pbpRest,
      ...partRest,
      nflverse_game_id: part.nflverse_game_id,
      play_id: playId,
    });
  }

  joined.sort((a, b) => {
    if (a.nflverse_game_id < b.nflverse_game_id) return -1;
    if (a.nflverse_game_id > b.nflverse_game_id) return 1;
    return a.play_id - b.play_id;
  });

  const baseMeta = getMetadata(participation);
  attachMetadata(joined, {
    ...(baseMeta?.nflverseTimestamp !== undefined
      ? { nflverseTimestamp: baseMeta.nflverseTimestamp }
      : {}),
    nflverseType: 'play-by-play participation',
  });

  return joined;
}

export async function loadParticipation(
  seasons?: Season | Season[] | true,
  options: LoadParticipationOptions = {}
): Promise<Result<ParticipationRecord[], NflReadError>> {
  const { includePbp = false, ...loadOptions } = options;
  const maxSeason = maxParticipationSeason();

  if (!includePbp) {
    return loadPerSeason<ParticipationRecord>({
      seasons,
      minSeason: MIN_PARTICIPATION_SEASON,
      maxSeason,
      url: (season, format) => buildParticipationUrl(season, format),
      options: loadOptions,
    });
  }

  try {
    const seasonsToLoad = resolveSeasonList(seasons, {
      minSeason: MIN_PARTICIPATION_SEASON,
      maxSeason,
      defaultSeason: maxSeason,
    });

    const sharedOpts = {
      ...(loadOptions.format !== undefined ? { format: loadOptions.format } : {}),
      ...(loadOptions.cache !== undefined ? { cache: loadOptions.cache } : {}),
      ...(loadOptions.cacheTtl !== undefined ? { cacheTtl: loadOptions.cacheTtl } : {}),
      ...(loadOptions.forceRefresh !== undefined ? { forceRefresh: loadOptions.forceRefresh } : {}),
      ...(loadOptions.signal !== undefined ? { signal: loadOptions.signal } : {}),
    };

    const [partResult, pbpResult] = await Promise.all([
      loadPerSeason<ParticipationRecord>({
        seasons: seasonsToLoad,
        minSeason: MIN_PARTICIPATION_SEASON,
        maxSeason,
        url: (season, format) => buildParticipationUrl(season, format),
        options: sharedOpts,
      }),
      loadPbp(seasonsToLoad, sharedOpts),
    ]);

    if (!partResult.ok) return partResult;
    if (!pbpResult.ok) return pbpResult;

    return Ok(joinParticipationWithPbp(partResult.value, pbpResult.value));
  } catch (error) {
    return Err(toNflReadError(error));
  }
}
