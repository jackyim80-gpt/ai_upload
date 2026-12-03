const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parse}=require('../dist/parser.js');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../dist/demo.js'),'utf8'),ctx);
const sample=ctx.window.DEMO_REPORT;
test('VNX demo keeps disk, LUN and no-pool configuration',()=>{
 const r=parse(sample);assert.equal(r.disks.length,100);assert.equal(r.luns.length,182);assert.equal(r.noPools,true);assert.equal(r.family,'VNX');
});
test('RAID5 residual subtracts unique FLUs including Private capacity',()=>{
 const r=parse(sample);const g=r.groups.find(g=>g.id==='0');assert.equal(g.usable,864);assert.equal(g.allocated,801);assert.equal(g.free,63);
 assert.equal(r.groups.find(g=>g.id==='18').free,null);
 assert.equal(r.groups.find(g=>g.id==='23').free,null);
 assert.equal(r.capacitySummary.free,r.groups.reduce((s,g)=>s+(g.free??0),0));
});
test('SPB logical table is also supported',()=>{
 assert.equal(parse(sample.replace('SPA LOGICAL UNIT','SPB LOGICAL UNIT')).luns.length,182);
});
test('missing disk section is rejected',()=>{assert.throws(()=>parse('invalid report'));});
