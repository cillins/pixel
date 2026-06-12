import { Command } from 'commander';
import { api } from '../utils/api.js';
import { isLoggedIn } from '../utils/config.js';
import { success, error, info, createSpinner, formatTable, formatJson, header } from '../utils/output.js';

interface Project {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  episodes_count?: number;
}

export function projectsCommand(): Command {
  const cmd = new Command('projects')
    .description('Project management commands');

  // List projects
  cmd
    .command('list')
    .description('List all projects')
    .option('-l, --limit <limit>', 'Number of projects to show', '50')
    .option('-j, --json', 'Output as JSON')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching projects...');
        
        const projects = await api.get<Project[]>(`/v1/projects?limit=${options.limit}`);
        spinner.stop();

        if (options.json) {
          formatJson(projects);
        } else {
          header(`Projects (${projects.length})`);
          
          if (projects.length === 0) {
            info('No projects found');
          } else {
            formatTable(
              projects.map((p) => ({
                ID: p.id.substring(0, 8) + '...',
                Name: p.name,
                Episodes: p.episodes_count ?? '-',
                Created: new Date(p.created_at).toLocaleDateString(),
              }))
            );
          }
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch projects');
        process.exit(1);
      }
    });

  // Get project details
  cmd
    .command('get <project_id>')
    .description('Get project details')
    .option('-j, --json', 'Output as JSON')
    .action(async (projectId, options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching project...');
        const project = await api.get<Project>(`/v1/projects/${projectId}`);
        spinner.stop();

        if (options.json) {
          formatJson(project);
        } else {
          header(`Project: ${project.name}`);
          info(`ID: ${project.id}`);
          info(`Description: ${project.description || '-'}`);
          info(`Episodes: ${project.episodes_count ?? '-'}`);
          info(`Created: ${new Date(project.created_at).toLocaleString()}`);
          info(`Updated: ${new Date(project.updated_at).toLocaleString()}`);
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch project');
        process.exit(1);
      }
    });

  // Create project
  cmd
    .command('create')
    .description('Create a new project')
    .requiredOption('-n, --name <name>', 'Project name')
    .option('-d, --description <description>', 'Project description')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Creating project...');
        
        const project = await api.post<Project>('/v1/projects', {
          name: options.name,
          description: options.description,
        });

        spinner.stop();
        success(`Project created: ${project.name} (${project.id})`);
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to create project');
        process.exit(1);
      }
    });

  // Delete project
  cmd
    .command('delete <project_id>')
    .description('Delete a project')
    .option('-f, --force', 'Skip confirmation')
    .action(async (projectId, options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      if (!options.force) {
        const { confirm } = await import('inquirer').then((m) =>
          m.default.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: 'Are you sure you want to delete this project?',
              default: false,
            },
          ])
        );

        if (!confirm) {
          info('Cancelled');
          return;
        }
      }

      try {
        const spinner = createSpinner('Deleting project...');
        await api.delete(`/v1/projects/${projectId}`);
        spinner.stop();
        success('Project deleted');
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to delete project');
        process.exit(1);
      }
    });

  return cmd;
}
