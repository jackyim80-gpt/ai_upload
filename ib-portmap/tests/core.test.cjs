'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const portable=fs.readFileSync(path.join(root,'downloads/IB-PortMap-Portable.html'),'utf8');
const sample=fs.readFileSync(path.join(root,'examples/iblinkinfo.txt'),'utf8');
const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const coreScript=scripts.find(m=>!m[1].includes('application/json'))[2];
const context={module:{exports:{}}};
vm.runInNewContext(coreScript,context);
const core=context.module.exports;
const model=core.parse(sample);
const json=o=>JSON.parse(JSON.stringify(o));
function fixture(count,omit){return 'Switch: 0x0200000000000001 lab-test:\n'+Array.from({length:count},(_,i)=>i+1).filter(p=>p!==omit).map(p=>`1 ${p}[ ] ==( Down/ Polling)==> [ ] "" ( )`).join('\n');}

test('sample preserves 65 ports, CA GUIDs, and reciprocal inter-switch links',()=>{
 assert.equal(model.switches.length,2);assert.equal(model.cas.length,34);
 assert.equal(new Set(model.cas.map(n=>core.splitDevice(n.name).hostname)).size,23);
 assert.equal(model.warnings.length,0);
 for(const s of model.switches){
  assert.equal(s.maxPort,65);assert.equal(s.ports.length,65);
  for(const [kind,count]of [['active',17],['isl',12],['down',36]])assert.equal(s.ports.filter(r=>r.kind===kind).length,count);
  assert(s.ports.filter(r=>r.logical==='Active').every(r=>r.reciprocal));
  assert.equal(s.ports[64].port,65);assert.equal(s.ports[64].logical,'Down');
 }
 const p2=model.switches[0].ports[1],p53=model.switches[0].ports[52];
 assert.equal(p2.remoteName,'lab-gpu02 mlx5_3');assert.equal(p2.peerGuidType,'Port GUID');
 assert.equal(p53.peerGuidType,'Node GUID');assert.equal(p53.peerGuid,model.switches[1].guid);
 assert.equal(core.parse(sample.split(/(?=^(?:Switch|CA):)/m).reverse().join('\n')).warnings.length,0);
});

test('port capacities follow input and missing ports remain distinguishable',()=>{
 for(const n of [16,32,48,64,65,128]){const s=core.parse(fixture(n)).switches[0];assert.equal(s.maxPort,n);assert.equal(s.ports.length,n);}
 const gap=core.parse(fixture(3,2));assert.equal(gap.switches[0].maxPort,3);assert.equal(gap.switches[0].ports.length,2);assert(gap.warnings.some(w=>w.message.includes('누락')));
 const duplicate=core.parse(fixture(2)+'\n1 2[ ] ==( Down/ Polling)==> [ ] "" ( )');assert.equal(duplicate.switches[0].ports.length,2);assert(duplicate.warnings.some(w=>w.message.includes('중복')));
 assert.throws(()=>core.parse('not a switch dump'),/스위치/);
});

test('inventory uses GUID first and exact host/interface only without a GUID',()=>{
 const r=model.switches[0].ports[1];
 const rows=core.parseInventory(`port_guid,hostname,interface,mac,ip,note\r\n${r.peerGuid},,,AA-BB-CC-DD-EE-FF,192.0.2.2,"rack A, cable 1"`);
 assert.equal(core.inventoryFor(r,rows).mac,'aa:bb:cc:dd:ee:ff');assert.equal(core.inventoryFor(r,rows).note,'rack A, cable 1');
 const host=core.parseInventory('hostname,interface,ip\nlab-gpu02,mlx5_3,192.0.2.3');assert.equal(core.inventoryFor(r,host).ip,'192.0.2.3');
 const wrongGuid=core.parseInventory('port_guid,hostname,interface,ip\n0x020000000000ffff,lab-gpu02,mlx5_3,192.0.2.4');assert.equal(core.inventoryFor(r,wrongGuid),null);
 assert.throws(()=>core.parseInventory(`port_guid\n${r.peerGuid}\n${r.peerGuid}`),/중복/);
 assert.throws(()=>core.parseInventory(`port_guid,mac\n${r.peerGuid},invalid`),/MAC/);
 assert.throws(()=>core.parseInventory('hostname,interface\nlab-gpu02,'),/호스트명/);
 assert.throws(()=>core.parseInventory(`port_guid,ipoib_address\n${r.peerGuid},aa:bb:cc:dd:ee:ff`),/20바이트/);
});

test('snapshot roundtrip preserves notes and rejects capacity that would hide ports',()=>{
 const n=model.switches[0],note='cable <tag> </script> & "note"';
 const snapshot=core.validateSnapshot({format:'ib-portmap',version:1,source:sample,notes:{[n.guid+':2']:note},inventory:[{port_guid:n.ports[1].peerGuid,note:'=test'}],capacities:{[n.guid]:32}});
 assert.equal(snapshot.notes[n.guid+':2'],note);assert.equal(snapshot.inventory[0].note,'=test');assert.equal(snapshot.capacities[n.guid],undefined);
 assert.throws(()=>core.validateSnapshot({version:2,source:sample}),/JSON/);
});

test('CSV handles BOM, quotes and newlines, and protects formula cells on export',()=>{
 const rows=core.parseCSV('\uFEFFname,note\r\nlab,"rack, A"\r\nx,"two\nlines"');assert.deepEqual(json(rows),[['name','note'],['lab','rack, A'],['x','two\nlines']]);
 assert.throws(()=>core.parseCSV('a,b\n"unclosed'),/닫히지/);
 const text=core.csv([['=SUM(1,2)',' +SUM(1)','@name','ordinary "quote"']]);
 const exported=core.parseCSV(text)[0];assert.equal(exported[0],"'=SUM(1,2)");assert.equal(exported[1],"' +SUM(1)");assert.equal(exported[2],"'@name");assert.equal(exported[3],'ordinary "quote"');
});

test('both entry points compile and contain the same anonymized sample',()=>{
 for(const text of [html,portable]){
  const blocks=[...text.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  for(const b of blocks){if(b[1].includes('application/json')){const s=JSON.parse(b[2]);assert.equal(s.source,sample);assert.equal(s.sourceName,'sample-iblinkinfo.txt');assert.equal(s.inventory.length,0);}else new vm.Script(b[2]);}
  assert(!/vsmr-|0x5c257303|0xfc6a1c03/.test(text));
 }
 for(const g of sample.matchAll(/0x[\da-f]{16}/g))assert(g[0].startsWith('0x020000000000'));
 const links=[...html.matchAll(/href="(downloads\/[^"]+)"/g)];assert.equal(links.length,6);for(const link of links)assert(fs.statSync(path.join(root,link[1])).isFile());
 const code=scripts.filter(m=>!m[1].includes('application/json')).map(m=>m[2]).join('\n');assert(!/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(code));
});

test('published CSVs match the sample topology and leave addresses empty',()=>{
 for(const [file,size]of [['all-ports.csv',130],['devices.csv',34],['inventory-template.csv',34]]){
  const rows=core.parseCSV(fs.readFileSync(path.join(root,'downloads',file),'utf8'));const headers=rows.shift();assert.equal(rows.length,size);
  for(const key of headers.filter(k=>/^(mac|ip|ipoib_address)(_|$)/.test(k))){const i=headers.indexOf(key);assert(rows.every(r=>r[i]===''));}
 }
});
