import { Command } from 'commander';
import { api } from '../utils/api.js';
import { isLoggedIn } from '../utils/config.js';
import { success, error, info, createSpinner, formatTable, formatJson, header } from '../utils/output.js';

interface Task {
  id: string;
  type: string;
  status: string;
  created_at: string;
  updated_at: string;
  result?: unknown;
  error?: string;
}

export function tasksCommand(): Command {
  const cmd = new Command('tasks')
    .description('Task management commands');

  // Get task by ID
  cmd
    .command('get <task_id>')
    .description('Get task details')
    .option('-j, --json', 'Output as JSON')
    .action(async (taskId, options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching task...');
        const task = await api.get<Task>(`/v1/tasks/${taskId}`);
        spinner.stop();

        if (options.json) {
          formatJson(task);
        } else {
          header(`Task: ${taskId}`);
          info(`Type: ${task.type}`);
          info(`Status: ${task.status}`);
          info(`Created: ${new Date(task.created_at).toLocaleString()}`);
          info(`Updated: ${new Date(task.updated_at).toLocaleString()}`);
          
          if (task.result) {
            info('Result:');
            console.log(JSON.stringify(task.result, null, 2));
          }
          
          if (task.error) {
            error(`Error: ${task.error}`);
          }
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch task');
        process.exit(1);
      }
    });

  // List tasks
  cmd
    .command('list')
    .description('List tasks')
    .option('-t, --type <type>', 'Filter by type (image, video, audio, music)')
    .option('-s, --status <status>', 'Filter by status (pending, processing, completed, failed)')
    .option('-l, --limit <limit>', 'Number of tasks to show', '20')
    .option('-j, --json', 'Output as JSON')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Fetching tasks...');
        
        const params = new URLSearchParams();
        if (options.type) params.set('type', options.type);
        if (options.status) params.set('status', options.status);
        params.set('limit', options.limit);

        const tasks = await api.get<Task[]>(`/v1/tasks?${params.toString()}`);
        spinner.stop();

        if (options.json) {
          formatJson(tasks);
        } else {
          header(`Tasks (${tasks.length})`);
          
          if (tasks.length === 0) {
            info('No tasks found');
          } else {
            formatTable(
              tasks.map((t) => ({
                ID: t.id.substring(0, 8) + '...',
                Type: t.type,
                Status: t.status,
                Created: new Date(t.created_at).toLocaleDateString(),
              }))
            );
          }
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to fetch tasks');
        process.exit(1);
      }
    });

  // Wait for task
  cmd
    .command('wait <task_id>')
    .description('Wait for task completion')
    .option('-t, --timeout <seconds>', 'Timeout in seconds', '120')
    .action(async (taskId, options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const timeout = parseInt(options.timeout) * 1000;
        const startTime = Date.now();
        const spinner = createSpinner('Waiting for task...');

        while (Date.now() - startTime < timeout) {
          const task = await api.get<Task>(`/v1/tasks/${taskId}`);

          if (task.status === 'completed' || task.status === 'COMPLETED') {
            spinner.stop();
            success('Task completed!');
            if (task.result) {
              info('Result:');
              console.log(JSON.stringify(task.result, null, 2));
            }
            return;
          }

          if (task.status === 'failed' || task.status === 'FAILED') {
            spinner.stop();
            error(`Task failed: ${task.error || 'Unknown error'}`);
            return;
          }

          spinner.text = `Task status: ${task.status}`;
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }

        spinner.stop();
        error('Timeout waiting for task');
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Failed to wait for task');
        process.exit(1);
      }
    });

  return cmd;
}
