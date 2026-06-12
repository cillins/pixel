#!/usr/bin/env node

import { Command } from 'commander';
import { authCommand } from './commands/auth.js';
import { generateCommand } from './commands/generate.js';
import { tasksCommand } from './commands/tasks.js';
import { projectsCommand } from './commands/projects.js';
import { providersCommand } from './commands/providers.js';
import { getConfig } from './utils/config.js';

const program = new Command();

program
  .name('pixel')
  .description('CLI tool for Pixel AI Video Creation Platform')
  .version('1.0.0');

// Add commands
program.addCommand(authCommand());
program.addCommand(generateCommand());
program.addCommand(tasksCommand());
program.addCommand(projectsCommand());
program.addCommand(providersCommand());

// Config command
program
  .command('config')
  .description('Show CLI configuration')
  .action(() => {
    const config = getConfig();
    console.log('\n  Configuration:\n');
    console.log(`  API URL:     ${config.apiUrl}`);
    console.log(`  Logged in:   ${config.token ? 'Yes' : 'No'}`);
    if (config.username) {
      console.log(`  Username:    ${config.username}`);
    }
    console.log();
  });

// Set API URL command
program
  .command('set-api <url>')
  .description('Set API server URL')
  .action((url: string) => {
    import('./utils/config.js').then(({ setConfig }) => {
      setConfig({ apiUrl: url });
      console.log(`API URL set to: ${url}`);
    });
  });

// Parse arguments
program.parse();

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
