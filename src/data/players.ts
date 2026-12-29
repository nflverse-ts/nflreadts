import type { NflReadError, Result } from '../types/error.js';
import type { LoadPlayersOptions, PlayerRecord } from '../types/player.js';
import { buildPlayersUrl } from '../utils/url.js';
import { loadSnapshot } from './internal.js';

export async function loadPlayers(
  options: LoadPlayersOptions = {}
): Promise<Result<PlayerRecord[], NflReadError>> {
  return loadSnapshot<PlayerRecord>({
    url: (format) => buildPlayersUrl(format),
    options,
  });
}
