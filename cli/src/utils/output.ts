import chalk from 'chalk';
import ora, { Ora } from 'ora';

export function success(message: string): void {
  console.log(chalk.green('✓'), message);
}

export function error(message: string): void {
  console.error(chalk.red('✗'), message);
}

export function warn(message: string): void {
  console.warn(chalk.yellow('⚠'), message);
}

export function info(message: string): void {
  console.log(chalk.blue('ℹ'), message);
}

export function debug(message: string): void {
  if (process.env.DEBUG) {
    console.log(chalk.gray('🔍'), message);
  }
}

export function createSpinner(text: string): Ora {
  return ora({ text, color: 'cyan' }).start();
}

export function formatTable(data: Record<string, unknown>[]): void {
  if (data.length === 0) {
    info('No data to display');
    return;
  }

  const keys = Object.keys(data[0]);
  const widths: Record<string, number> = {};

  // Calculate column widths
  keys.forEach((key) => {
    widths[key] = key.length;
    data.forEach((row) => {
      const value = String(row[key] ?? '');
      widths[key] = Math.max(widths[key], value.length);
    });
  });

  // Print header
  const header = keys.map((key) => chalk.bold(key.padEnd(widths[key]))).join('  ');
  console.log(header);
  console.log(keys.map((key) => '─'.repeat(widths[key])).join('──'));

  // Print rows
  data.forEach((row) => {
    const line = keys.map((key) => String(row[key] ?? '').padEnd(widths[key])).join('  ');
    console.log(line);
  });
}

export function formatJson(data: unknown): void {
  console.log(JSON.stringify(data, null, 2));
}

export function divider(): void {
  console.log(chalk.gray('─'.repeat(50)));
}

export function header(text: string): void {
  console.log();
  console.log(chalk.bold.cyan(text));
  console.log(chalk.gray('─'.repeat(text.length)));
}
