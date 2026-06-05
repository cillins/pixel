/**
 * Per-type task configuration. Mirrors `manager.py:79-114` in the Python
 * backend so behavior matches across the cutover. The `type` field on a
 * created task is validated against the keys of this map.
 */
export interface TaskConfig {
  maxRetries: number;
  timeoutSeconds: number;
  maxConcurrent: number;
  retryDelaySeconds: number;
  exponentialBackoff: boolean;
}

export const TASK_CONFIGS: Record<string, TaskConfig> = {
  image: {
    maxRetries: 3,
    timeoutSeconds: 180,
    maxConcurrent: 10,
    retryDelaySeconds: 5,
    exponentialBackoff: true,
  },
  video: {
    maxRetries: 5,
    timeoutSeconds: 600,
    maxConcurrent: 5,
    retryDelaySeconds: 10,
    exponentialBackoff: true,
  },
  audio: {
    maxRetries: 3,
    timeoutSeconds: 240,
    maxConcurrent: 8,
    retryDelaySeconds: 5,
    exponentialBackoff: true,
  },
  music: {
    maxRetries: 3,
    timeoutSeconds: 600,
    maxConcurrent: 5,
    retryDelaySeconds: 5,
    exponentialBackoff: true,
  },
  script: {
    maxRetries: 2,
    timeoutSeconds: 120,
    maxConcurrent: 3,
    retryDelaySeconds: 3,
    exponentialBackoff: true,
  },
};

export const TASK_TYPES = Object.keys(TASK_CONFIGS);
