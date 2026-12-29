// Renders the 3D models and the ground to the pictures in client/assets.
// Usage: npm run bake -- [part of a picture's name, or = and the whole name]   (needs Chrome, see CHROME)
//        npm run bake -- --dark [...]          the same for the dark style, to client/assets/dark
//        npm run bake -- look <file.png> <tower> ...   only shows towers, large and as in the game; changes nothing
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import { FRAMES } from '../../client/frames.ts';
import { TOWERS } from '../../shared/data.ts';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const here = new URL('./', import.meta.url), args = process.argv.slice(2).filter((a) => a !== '--dark'), dark = process.argv.includes('--dark');
const assets = new URL(`../../client/assets/${dark ? 'dark/' : ''}`, import.meta.url);
await mkdir(assets, { recursive: true });
const bundle = await build({ entryPoints: [new URL('scene.ts', here).pathname], bundle: true, write: false, format: 'esm', target: 'es2022' });

const server = createServer(async (req, res) => {
  const name = /^\/models\/([a-z]+\.glb)$/.exec(req.url ?? '')?.[1];
  if (name) res.end(await readFile(new URL(`models/${name}`, here)));
  else if (req.url === '/scene.js') res.writeHead(200, { 'content-type': 'text/javascript' }).end(bundle.outputFiles[0].contents);
  else res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><script type="module" src="/scene.js"></script>');
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl-egl'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await page.waitForFunction('window.pictures', { timeout: 20000 });
  const [wanted = '', file, ...shown] = args;
  await page.evaluate(`style.dark = ${dark}`);
  if (wanted === 'look') {
    const kinds = shown.map((name) => TOWERS.findIndex((t) => t.name.toLowerCase() === name.toLowerCase()));
    if (!kinds.length || kinds.includes(-1)) throw new Error(`Which towers? ${TOWERS.map((t) => t.name).join(' ')}`);
    const url = await page.evaluate(`look(${JSON.stringify(kinds)})`) as string;
    await writeFile(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  const names = wanted === 'look' ? [] : await page.evaluate('Object.keys(pictures)') as string[];
  for (const name of names.filter((n) => (wanted.startsWith('=') ? n === wanted.slice(1) : n.includes(wanted)))) {
    const start = Date.now();
    const made = await page.evaluate(`pictures[${JSON.stringify(name)}]()`) as string | { url: string; frame: (typeof FRAMES)[string] };
    const url = typeof made === 'string' ? made : made.url;
    if (typeof made !== 'string') {
      const key = name.replace('creep-', '');
      // Both styles are cut the same way
      if (dark && JSON.stringify(Object.entries(FRAMES[key]).sort()) !== JSON.stringify(Object.entries(made.frame).sort())) throw new Error(`${name} has another frame than the light one`);
      FRAMES[key] = made.frame;
    }
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    await writeFile(new URL(`${name}.webp`, assets), bytes);
    console.log(`${name}: ${Math.round(bytes.length / 1024)} kB, ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
  if (!dark && names.some((n) => n.startsWith('creep-') && n.includes(wanted))) await writeFile(new URL('../../client/frames.ts', import.meta.url), `// Space that each creep needs in its picture: '<kind>-<element>'. Written by \`npm run bake\`.
export const FRAMES: Record<string, { width: number; height: number; anchorX: number; anchorY: number; low: number }> = {
${
    Object.entries(FRAMES).sort(([a], [b]) => a.localeCompare(b)).map(([name, f]) => `  '${name}': { ${Object.entries(f).map(([k, v]) => `${k}: ${v}`).join(', ')} },\n`).join('')}};
`);
} finally {
  await browser.close();
  server.close();
}
