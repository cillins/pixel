import { Command } from 'commander';
import { api } from '../utils/api.js';
import { isLoggedIn } from '../utils/config.js';
import { success, error, info, warn, createSpinner, formatTable, header } from '../utils/output.js';

interface TaskResponse {
  task_id: string;
  status: string;
}

export function generateCommand(): Command {
  const cmd = new Command('generate')
    .description('Generate AI content')
    .alias('gen');

  // Image generation
  cmd
    .command('image')
    .description('Generate an image')
    .requiredOption('-p, --prompt <prompt>', 'Image description')
    .option('-m, --model <model>', 'Model to use (e.g., dashscope/wanx)')
    .option('-s, --style <style>', 'Style preset')
    .option('-w, --width <width>', 'Image width', '1024')
    .option('-h, --height <height>', 'Image height', '1024')
    .option('-n, --num <num>', 'Number of images', '1')
    .option('--negative <prompt>', 'Negative prompt')
    .option('--wait', 'Wait for completion')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Submitting image generation job...');

        const response = await api.post<TaskResponse>('/v1/generations/image', {
          prompt: options.prompt,
          model: options.model,
          style: options.style,
          width: parseInt(options.width),
          height: parseInt(options.height),
          num_images: parseInt(options.num),
          negative_prompt: options.negative,
        });

        spinner.stop();
        success(`Job submitted! Task ID: ${response.task_id}`);
        info(`Status: ${response.status}`);

        if (options.wait) {
          await waitForTask(response.task_id);
        } else {
          info('Run "pixel tasks get <task_id>" to check status');
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Generation failed');
        process.exit(1);
      }
    });

  // Video generation
  cmd
    .command('video')
    .description('Generate a video')
    .requiredOption('-p, --prompt <prompt>', 'Video description')
    .option('-m, --model <model>', 'Model to use (e.g., kling, hailuo)')
    .option('-i, --image <url>', 'First frame image URL')
    .option('-l, --last-image <url>', 'Last frame image URL')
    .option('-d, --duration <seconds>', 'Video duration in seconds', '5')
    .option('--wait', 'Wait for completion')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Submitting video generation job...');

        const response = await api.post<TaskResponse>('/v1/generations/video', {
          prompt: options.prompt,
          model: options.model,
          first_frame_image: options.image,
          last_frame_image: options.lastImage,
          duration: parseInt(options.duration),
        });

        spinner.stop();
        success(`Job submitted! Task ID: ${response.task_id}`);
        info(`Status: ${response.status}`);

        if (options.wait) {
          await waitForTask(response.task_id);
        } else {
          info('Run "pixel tasks get <task_id>" to check status');
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Generation failed');
        process.exit(1);
      }
    });

  // Audio generation
  cmd
    .command('audio')
    .description('Generate audio (TTS)')
    .requiredOption('-t, --text <text>', 'Text to speak')
    .option('-m, --model <model>', 'Model to use')
    .option('-v, --voice <voice>', 'Voice to use')
    .option('--wait', 'Wait for completion')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Submitting audio generation job...');

        const response = await api.post<TaskResponse>('/v1/generations/audio', {
          text: options.text,
          model: options.model,
          voice: options.voice,
        });

        spinner.stop();
        success(`Job submitted! Task ID: ${response.task_id}`);
        info(`Status: ${response.status}`);

        if (options.wait) {
          await waitForTask(response.task_id);
        } else {
          info('Run "pixel tasks get <task_id>" to check status');
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Generation failed');
        process.exit(1);
      }
    });

  // Music generation
  cmd
    .command('music')
    .description('Generate music')
    .requiredOption('-p, --prompt <prompt>', 'Music description or lyrics')
    .option('-m, --model <model>', 'Model to use')
    .option('-d, --duration <seconds>', 'Duration in seconds', '30')
    .option('--wait', 'Wait for completion')
    .action(async (options) => {
      if (!isLoggedIn()) {
        error('Please login first: pixel auth login');
        process.exit(1);
      }

      try {
        const spinner = createSpinner('Submitting music generation job...');

        const response = await api.post<TaskResponse>('/v1/generations/music', {
          prompt: options.prompt,
          model: options.model,
          duration: parseInt(options.duration),
        });

        spinner.stop();
        success(`Job submitted! Task ID: ${response.task_id}`);
        info(`Status: ${response.status}`);

        if (options.wait) {
          await waitForTask(response.task_id);
        } else {
          info('Run "pixel tasks get <task_id>" to check status');
        }
      } catch (err: unknown) {
        error(err instanceof Error ? err.message : 'Generation failed');
        process.exit(1);
      }
    });

  return cmd;
}

async function waitForTask(taskId: string, maxAttempts = 60): Promise<void> {
  const spinner = createSpinner('Waiting for task completion...');
  
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const task = await api.get<{ status: string; result?: unknown }>(`/v1/tasks/${taskId}`);
      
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
        error('Task failed');
        return;
      }

      spinner.text = `Task status: ${task.status} (${i + 1}/${maxAttempts})`;
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (err) {
      spinner.stop();
      error(err instanceof Error ? err.message : 'Failed to check task status');
      return;
    }
  }
  
  spinner.stop();
  warn('Timeout waiting for task. Check status manually with: pixel tasks get <task_id>');
}
