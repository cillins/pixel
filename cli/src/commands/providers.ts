import { Command } from 'commander';
import { api } from '../utils/api.js';
import { isLoggedIn } from '../utils/config.js';
import { error, info, createSpinner, formatTable, formatJson, header } from '../utils/output.js';

interface Provider {
  id: string;
  name: string;
  type: string;
  models: Model[];
  enabled: boolean;
}

interface Model {
  id: string;
  name: string;
  type: string;
}

export function providersCommand(): Command {
  const cmd = new Command('providers')
    .description('Provider management commands');

  // List providers
  cmd
    .command('list')
    .description('List all providers')
    .option('-t, --type <type>', 'Filter by type (llm, image, video, audio)')
    .option('-j, --json', 'Output as JSON')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching providers...');
        
        const params = new URLSearchParams();
        if (options.type) params.set('type', options.type);

        const providers = await api.get<Provider[]>(`/v1/providers?${params.toString()}`);
        spinner.stop();

        if (options.json) {
          formatJson(providers);
        } else {
          header(`Providers (${providers.length})`);
          
          if (providers.length === 0) {
            info('No providers found');
          } else {
            formatTable(
              providers.map((p) => ({
                ID: p.id,
                Name: p.name,
                Type: p.type,
                Models: p.models.length,
                Status: p.enabled ? '✓ Enabled' : '✗ Disabled',
              }))
            );
          }
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch providers');
        process.exit(1);
      }
    });

  // List models
  cmd
    .command('models')
    .description('List available models')
    .option('-p, --provider <provider>', 'Filter by provider')
    .option('-t, --type <type>', 'Filter by type (llm, image, video, audio)')
    .option('-j, --json', 'Output as JSON')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching models...');
        
        const params = new URLSearchParams();
        if (options.provider) params.set('provider', options.provider);
        if (options.type) params.set('type', options.type);

        const providers = await api.get<Provider[]>(`/v1/providers?${params.toString()}`);
        
        const models: Array<{ provider: string; id: string; name: string; type: string }> = [];
        providers.forEach((p) => {
          p.models.forEach((m) => {
            models.push({
              provider: p.name,
              id: m.id,
              name: m.name,
              type: m.type,
            });
          });
        });

        spinner.stop();

        if (options.json) {
          formatJson(models);
        } else {
          header(`Models (${models.length})`);
          
          if (models.length === 0) {
            info('No models found');
          } else {
            formatTable(
              models.map((m) => ({
                Provider: m.provider,
                ID: m.id,
                Name: m.name,
                Type: m.type,
              }))
            );
          }
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch models');
        process.exit(1);
      }
    });

  return cmd;
}
