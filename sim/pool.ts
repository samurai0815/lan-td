// Spreads simulated games over the processor cores.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { build } from 'esbuild';
import type { Job, Result } from './run.ts';

let workers: Worker[] = [];
export async function runAll(jobs: Job[]): Promise<Result[]> {
  // Two cores stay free, so the computer remains usable.
  if (!workers.length) {
    // Worker threads cannot load TypeScript, so they get a bundled script.
    const bundle = await build({
      entryPoints: [new URL('worker.ts', import.meta.url).pathname],
      bundle: true, write: false, platform: 'node', format: 'cjs', target: 'node20',
    });
    workers = Array.from({ length: Math.max(1, availableParallelism() - 2) },
      () => new Worker(bundle.outputFiles[0].text, { eval: true }));
  }
  return new Promise((resolve, reject) => {
    const results = new Array<Result>(jobs.length);
    let next = 0, open = jobs.length;
    for (const w of workers) {
      w.removeAllListeners();
      let current = -1;
      const feed = () => { if (next < jobs.length) { current = next++; w.postMessage(jobs[current]); } };
      w.on('error', reject);
      w.on('message', (r: Result) => {
        results[current] = r;
        if (--open === 0) resolve(results); else feed();
      });
      feed();
    }
  });
}
export const stopPool = () => Promise.all(workers.map((w) => w.terminate()));
