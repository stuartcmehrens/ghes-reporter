import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { Config } from './types';

dotenv.config();

interface ConfigFile {
  ghesUrl?: string;
  ghesToken?: string;
  organizations?: string[];
  days?: number;
  outputDir?: string;
  outputFormat?: 'text' | 'json' | 'csv';
}

function loadConfigFile(): ConfigFile | undefined {
  const configPath = process.env.CONFIG_FILE || '/app/config.json';
  
  try {
    const fileContent = readFileSync(configPath, 'utf-8');
    const config = JSON.parse(fileContent);
    console.log(`Loaded configuration from ${configPath}`);
    return config;
  } catch (error) {
    // If file doesn't exist or can't be read, return empty config
    // (env vars can still provide the config)
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return undefined;
    }
    // For other errors (like parse errors), throw
    if (error instanceof Error) {
      throw new Error(`Failed to read or parse config file: ${error.message}`);
    }
    throw error;
  }
}

export function loadConfig(): Config {
  // Load config file first (if exists)
  const fileConfig = loadConfigFile();
  
  // Environment variables take precedence over config file
  let ghesUrl = (process.env.GHES_URL || fileConfig?.ghesUrl)?.trim();
  // Remove trailing slash from URL to avoid double slashes
  if (ghesUrl) {
    ghesUrl = ghesUrl.endsWith('/') ? ghesUrl.slice(0, -1) : ghesUrl;
  }
  
  const ghesToken = (process.env.GHES_TOKEN || fileConfig?.ghesToken)?.trim();

  if (!ghesUrl) {
    throw new Error('GHES_URL must be provided via environment variable or config file');
  }

  if (!ghesToken) {
    throw new Error('GHES_TOKEN must be provided via environment variable or config file');
  }

  // Organizations: env var, then config file, then undefined
  let organizations: string[] | undefined;
  if (process.env.ORGANIZATIONS) {
    organizations = process.env.ORGANIZATIONS.split(',').map(org => org.trim()).filter(Boolean);
  } else if (fileConfig?.organizations) {
    organizations = fileConfig.organizations.map(org => org.trim()).filter(Boolean);
  }

  // Days: env var, then config file, then default to 90
  let days: number;
  if (process.env.DAYS) {
    days = parseInt(process.env.DAYS, 10);
  } else if (fileConfig?.days !== undefined) {
    days = fileConfig?.days;
  } else {
    days = 90;
  }

  if (isNaN(days) || days <= 0) {
    throw new Error('DAYS must be a positive number');
  }

  // Output directory: env var, then config file, then undefined
  let outputDir = (process.env.OUTPUT_DIR || fileConfig?.outputDir)?.trim();
  // Remove trailing slash from output directory for consistency
  if (outputDir) {
    outputDir = outputDir.endsWith('/') ? outputDir.slice(0, -1) : outputDir;
  }

  // Output format: env var, then config file, then 'json' as default
  let outputFormat: 'text' | 'json' | 'csv' = 'json';
  const formatFromEnv = process.env.OUTPUT_FORMAT?.trim().toLowerCase();
  const formatFromFile = fileConfig?.outputFormat ?? 'json';
  
  if (formatFromEnv && ['text', 'json', 'csv'].includes(formatFromEnv)) {
    outputFormat = formatFromEnv as 'text' | 'json' | 'csv';
  } else if (formatFromFile) {
    outputFormat = formatFromFile;
  }

  return {
    ghesUrl,
    ghesToken,
    organizations,
    days,
    outputDir,
    outputFormat,
  };
}