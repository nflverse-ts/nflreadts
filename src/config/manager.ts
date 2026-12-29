import { DEFAULT_CONFIG, detectEnvironment, getEnvironmentDefaults } from './defaults.js';
import { loadConfigFromEnv } from './env.js';

import type { NflReadConfig, PartialNflReadConfig } from './types.js';

type ConfigListener = (config: Readonly<NflReadConfig>) => void;

function mergeConfig(base: NflReadConfig, patch: PartialNflReadConfig): NflReadConfig {
  return {
    http: patch.http
      ? {
          ...base.http,
          ...patch.http,
          headers: patch.http.headers
            ? { ...base.http.headers, ...patch.http.headers }
            : { ...base.http.headers },
        }
      : { ...base.http, headers: { ...base.http.headers } },
    cache: patch.cache ? { ...base.cache, ...patch.cache } : { ...base.cache },
    dataSources: patch.dataSources
      ? { ...base.dataSources, ...patch.dataSources }
      : { ...base.dataSources },
    logging: patch.logging ? { ...base.logging, ...patch.logging } : { ...base.logging },
  };
}

function buildInitialConfig(userConfig?: PartialNflReadConfig): NflReadConfig {
  let config = mergeConfig(DEFAULT_CONFIG, getEnvironmentDefaults(detectEnvironment()));
  config = mergeConfig(config, loadConfigFromEnv());
  if (userConfig) {
    config = mergeConfig(config, userConfig);
  }
  return config;
}

export class ConfigManager {
  private static instance: ConfigManager | null = null;
  private static listeners = new Set<ConfigListener>();
  private config: NflReadConfig;

  private constructor(userConfig?: PartialNflReadConfig) {
    this.config = buildInitialConfig(userConfig);
  }

  public static getInstance(userConfig?: PartialNflReadConfig): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager(userConfig);
      ConfigManager.notify(ConfigManager.instance.config);
    } else if (userConfig) {
      ConfigManager.instance.update(userConfig);
    }
    return ConfigManager.instance;
  }

  public static reset(): void {
    ConfigManager.instance = null;
  }

  public static subscribe(listener: ConfigListener): () => void {
    ConfigManager.listeners.add(listener);
    return () => {
      ConfigManager.listeners.delete(listener);
    };
  }

  private static notify(config: Readonly<NflReadConfig>): void {
    for (const listener of ConfigManager.listeners) {
      listener(config);
    }
  }

  public getConfig(): Readonly<NflReadConfig> {
    return this.config;
  }

  public update(userConfig: PartialNflReadConfig): void {
    this.config = mergeConfig(this.config, userConfig);
    ConfigManager.notify(this.config);
  }
}

export function getConfig(): Readonly<NflReadConfig> {
  return ConfigManager.getInstance().getConfig();
}

export function configure(userConfig: PartialNflReadConfig): void {
  ConfigManager.getInstance(userConfig);
}
