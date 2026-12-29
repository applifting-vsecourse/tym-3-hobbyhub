import { spawn, type SpawnOptions } from 'node:child_process';

/** Runs a command to its end; rejects when it fails. */
export const run = (
  command: string,
  args: string[],
  options: SpawnOptions,
): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(
            `${command} ${args.join(' ')} ended with ${signal ?? code}`,
          ),
        );
    });
  });
