import type { ContractRecord, LoadContractsOptions } from '../types/contracts.js';
import type { NflReadError, Result } from '../types/error.js';
import { buildContractsUrl } from '../utils/url.js';
import { loadSnapshot } from './internal.js';

export async function loadContracts(
  options: LoadContractsOptions = {}
): Promise<Result<ContractRecord[], NflReadError>> {
  return loadSnapshot<ContractRecord>({
    url: (format) => buildContractsUrl(format),
    options,
  });
}
