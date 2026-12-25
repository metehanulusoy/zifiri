import { Worker } from 'node:worker_threads';
import type { NightResult, Task } from './night.ts';

/** Hands the tasks to the workers one by one, so no core waits for a long game at the end. */
export function playAll(tasks: Task[], workers: number): Promise<NightResult[][]> {
  const out: NightResult[][] = new Array(tasks.length);
  let next = 0;
  let open = 0;
  return new Promise((resolve, reject) => {
    for (let k = 0; k < Math.min(workers, tasks.length); k++) {
      const worker = new Worker(new URL('./worker.ts', import.meta.url));
      let current = -1;
      const feed = (): void => {
        if (next === tasks.length) {
          void worker.terminate();
          if (open === 0) resolve(out);
          return;
        }
        current = next++;
        open++;
        worker.postMessage(tasks[current]);
      };
      worker.on('message', (r: NightResult[]) => {
        out[current] = r;
        open--;
        feed();
      });
      worker.on('error', reject);
      feed();
    }
  });
}
