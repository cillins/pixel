import { Command } from 'commander';
import inquirer from 'inquirer';
import { api } from '../utils/api.js';
import { setToken, clearToken, isLoggedIn, getConfig, setConfig } from '../utils/config.js';
import { success, error, info, createSpinner, header } from '../utils/output.js';

interface LoginResponse {
  access_token: string;
  refresh_token?: string;
  user: {
    id: string;
    username: string;
    email: string;
  };
}

export function authCommand(): Command {
  const cmd = new Command('auth')
    .description('Authentication commands');

  cmd
    .command('login')
    .description('Login to Pixel platform')
    .option('-u, --username <username>', 'Username')
    .option('-p, --password <password>', 'Password')
    .option('--api-url <url>', 'API server URL')
    .action(async (options) => {
      try {
        if (options.apiUrl) {
          setConfig({ apiUrl: options.apiUrl });
        }

        let { username, password } = options;

        if (!username || !password) {
          const answers = await inquirer.prompt([
            {
              type: 'input',
              name: 'username',
              message: 'Username:',
              when: !username,
            },
            {
              type: 'password',
              name: 'password',
              message: 'Password:',
              when: !password,
              mask: '*',
            },
          ]);
          username = username || answers.username;
          password = password || answers.password;
        }

        const spinner = createSpinner('Logging in...');
        
        const response = await api.post<LoginResponse>('/v1/auth/login', {
          username,
          password,
        });

        setToken(response.access_token, response.refresh_token);
        setConfig({
          userId: response.user.id,
          username: response.user.username,
        });

        spinner.stop();
        success(`Logged in as ${response.user.username}`);
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Login failed');
        process.exit(1);
      }
    });

  cmd
    .command('logout')
    .description('Logout from Pixel platform')
    .action(() => {
      clearToken();
      success('Logged out successfully');
    });

  cmd
    .command('status')
    .description('Show authentication status')
    .action(() => {
      header('Authentication Status');
      
      const config = getConfig();
      const loggedIn = isLoggedIn();
      
      info(`Status: ${loggedIn ? 'Logged in' : 'Not logged in'}`);
      
      if (loggedIn) {
        info(`Username: ${config.username || 'Unknown'}`);
        info(`API URL: ${config.apiUrl}`);
      } else {
        info(`API URL: ${config.apiUrl}`);
        info('Run "pixel auth login" to authenticate');
      }
    });

  return cmd;
}
