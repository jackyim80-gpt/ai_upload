import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';

const [template, css, script, worker] = await Promise.all(
  ['app/index.html', 'app/styles.css', 'app/dashboard.js', 'worker/index.js']
    .map(path => readFile(path, 'utf8')),
);
const html = template
  .replace('/* SITE_STYLES */', () => css)
  .replace('/* SITE_SCRIPT */', () => script);
await mkdir('dist/server', {recursive:true});
await mkdir('dist/.openai', {recursive:true});
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json');
await writeFile('dist/server/index.js', worker.replace("/* DASHBOARD_HTML */ ''", () => JSON.stringify(html)));
