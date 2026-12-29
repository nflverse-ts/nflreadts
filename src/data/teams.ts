import { NFL_TEAMS } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadTeamsOptions, TeamRecord } from '../types/team.js';
import { buildTeamsUrl } from '../utils/url.js';
import { loadSnapshot } from './internal.js';

const CURRENT_TEAM_SET = new Set<string>(NFL_TEAMS);

export async function loadTeams(
  options: LoadTeamsOptions = {}
): Promise<Result<TeamRecord[], NflReadError>> {
  const { current = true, ...loadOptions } = options;
  return loadSnapshot<TeamRecord>({
    url: (format) => buildTeamsUrl(format),
    options: loadOptions,
    ...(current
      ? { transform: (rows) => rows.filter((t) => CURRENT_TEAM_SET.has(t.team_abbr)) }
      : {}),
  });
}
