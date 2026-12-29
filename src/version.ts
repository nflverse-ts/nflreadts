declare const __NFLREADTS_VERSION__: string | undefined;

export const version: string =
  typeof __NFLREADTS_VERSION__ === 'string' ? __NFLREADTS_VERSION__ : '0.0.0-dev';
