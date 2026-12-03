import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {parseArgs} from 'node:util';
import './build.mjs';

const {default: worker} = await import('../dist/server/index.js');
const {values} = parseArgs({options:{
  host:{type:'string',default:'127.0.0.1'},
  port:{type:'string',default:'4173'},
  strictPort:{type:'boolean'},
  browser:{type:'boolean'},
}, allowNegative:true});
createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://localhost');
    const request = new Request(url, {
      method: incoming.method,
      headers: incoming.headers,
      ...(incoming.method === 'POST' ? {body: Readable.toWeb(incoming), duplex:'half'} : {}),
    });
    const response = await worker.fetch(request);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    outgoing.writeHead(500).end('Preview error');
  }
}).listen(Number(values.port), values.host);
