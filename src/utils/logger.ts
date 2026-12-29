import { getConfig } from '../config/manager.js';

import type { LogLevelName } from '../config/types.js';

const LEVEL_WEIGHT: Record<LogLevelName, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

export function logMessage(level: LogLevelName, message: string, ...args: unknown[]): void {
  const { logging } = getConfig();
  if (level === 'debug' && !logging.debug) {
    return;
  }
  const effectiveWeight = logging.debug ? LEVEL_WEIGHT.debug : LEVEL_WEIGHT[logging.level];
  if (LEVEL_WEIGHT[level] > effectiveWeight) {
    return;
  }

  if (logging.logger) {
    logging.logger(level, message, ...args);
    return;
  }

  if (level === 'warn') {
    console.warn(`[nflreadts] ${message}`, ...args);
  } else if (level === 'error' && logging.debug) {
    console.error(`[nflreadts] ${message}`, ...args);
  }
}
