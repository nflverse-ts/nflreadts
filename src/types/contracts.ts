import type { LoadOptions } from './utils.js';

export interface ContractSeasonDetail {
  year: string | null;
  team: string | null;
  base_salary: number | null;
  prorated_bonus: number | null;
  option_bonus: number | null;
  roster_bonus: number | null;
  guaranteed_salary: number | null;
  cap_number: number | null;
  cap_percent: number | null;
  cash_paid: number | null;
  workout_bonus: number | null;
  per_game_roster_bonus: number | null;
  other_bonus: number | null;
  [key: string]: string | number | boolean | null | undefined;
}

export interface ContractHistoryDetail {
  team: string | null;
  contract_type: string | null;
  status: string | null;
  year_signed: number | null;
  yrs: number | null;
  total: number | null;
  apy: number | null;
  guarantees: number | null;
  amount_earned: number | null;
  percent_earned: number | null;
  effective_apy: number | null;
  [key: string]: string | number | boolean | null | undefined;
}

export interface ContractRecord {
  player: string;
  position: string | null;
  team: string | null;
  is_active: boolean;
  year_signed: number;
  years: number | null;
  value: number | null;
  apy: number | null;
  guaranteed: number | null;
  apy_cap_pct: number | null;
  inflated_value: number | null;
  inflated_apy: number | null;
  inflated_guaranteed: number | null;
  player_page: string | null;
  otc_id: number | null;
  gsis_id: string | null;
  date_of_birth: string | null;
  height: string | null;
  weight: string | null;
  college: string | null;
  draft_year: number | null;
  draft_round: number | null;
  draft_overall: number | null;
  draft_team: string | null;
  season_history: ContractSeasonDetail[] | null;
  contract_history: ContractHistoryDetail[] | null;
  [key: string]:
    | string
    | number
    | boolean
    | ContractSeasonDetail[]
    | ContractHistoryDetail[]
    | null
    | undefined;
}

export type LoadContractsOptions = LoadOptions<ContractRecord>;
