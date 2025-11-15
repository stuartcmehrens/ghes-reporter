#!/usr/bin/env node

import { loadConfig } from './config';
import { ContributorReporter } from './reporter';

async function main() {
  try {
    console.log('GHES Contributor Reporter');
    console.log('========================\n');

    const config = loadConfig();
    const reporter = new ContributorReporter(config);
    await reporter.run();

    process.exit(0);
  } catch (error) {
    if (error instanceof Error) {
      console.error('Error:', error.message);
    } else {
      console.error('Unknown error:', error);
    }
    process.exit(1);
  }
}

main();
