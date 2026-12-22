// Renders the 3D models and the ground to the pictures in client/assets.
// Usage: npm run bake -- [part of a picture's name]   (needs Chrome, see CHROME)
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const here = new URL('./', import.meta.url), assets = new URL('../../client/assets/', import.meta.url);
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
  const names = await page.evaluate('Object.keys(pictures)') as string[];
  for (const name of names.filter((n) => n.includes(process.argv[2] ?? ''))) {
    const start = Date.now();
    const url = await page.evaluate(`pictures[${JSON.stringify(name)}]()`) as string;
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    await writeFile(new URL(`${name}.webp`, assets), bytes);
    console.log(`${name}: ${Math.round(bytes.length / 1024)} kB, ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
} finally {
  await browser.close();
  server.close();
}
