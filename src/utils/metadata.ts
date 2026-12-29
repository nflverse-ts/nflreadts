import type { NflverseMetadata } from '@nflverse/types';

export type { NflverseMetadata } from '@nflverse/types';

const metadataStore = new WeakMap<readonly unknown[], NflverseMetadata>();

export function attachMetadata<T extends readonly unknown[]>(
  data: T,
  metadata: NflverseMetadata | undefined
): T {
  if (
    metadata &&
    (metadata.nflverseType !== undefined || metadata.nflverseTimestamp !== undefined)
  ) {
    metadataStore.set(data, metadata);
  }
  return data;
}

export function copyMetadata<T extends readonly unknown[]>(
  source: readonly unknown[],
  target: T
): T {
  const meta = metadataStore.get(source);
  if (meta) {
    metadataStore.set(target, meta);
  }
  return target;
}

/**
 * Return nflverse Parquet metadata (`nflverseType`, `nflverseTimestamp`)
 * attached to a dataset returned by a loader.
 */
export function getMetadata(data: readonly unknown[]): NflverseMetadata | undefined {
  return metadataStore.get(data);
}
