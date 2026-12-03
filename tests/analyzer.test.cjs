const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../web/analyzer.js'), 'utf8'));
const allconf = `<<DKC Information>>
Serial Number#
TEST-001
<<LDEV>>
LDEV#,LDEV Type,LDEV Attribute,Pool ID,Pool Name,Volume Size(Blocks),ECC Group
00:00:01,Dynamic Provisioning,Regular,0,TestPool,2048,-
00:0a:00,Basic,Pool,0,TestPool,8192,1-1
<<LUN Information>>
Port,Host Group,LUN#,LDEV#
1A,TEST_HOST,0001,00:00:01
`;
const lun = `<<LUN Information>>
Port,Host Group,LUN#,LDEV#
1A,TEST_HOST,0001,00:00:01
2A,TEST_HOST,0001,00:00:01
`;
const m = analyzeAllConf(allconf);
assert.equal(m.pools[0].backing_bytes, 8192 * 512);
assert.equal(m.pools[0].provisioned_bytes, 2048 * 512);
assert.equal(m.pools[0].used_bytes, null);
assert.equal(m.pools[0].free_bytes, null);
const standalone = withLunInfo(null, lun, 'LunInfo.csv');
assert.equal(standalone.volumes.length, 1);
assert.equal(standalone.volumes[0].bytes, null);
assert.equal(standalone.lun_path_count, 2);
assert.throws(() => withLunInfo(m, lun, 'LunInfo.csv'));
const combined = withLunInfo(m, lun, 'LunInfo.csv', true);
assert.equal(combined.lun_path_count, 2);
assert.equal(combined.pools[0].provisioned_bytes, 2048 * 512);
assert.equal(m.lun_path_count, 1); // Import is transactional.
assert.throws(() => withLunInfo(m, lun.replaceAll('00:00:01', 'ff:ff:ff'), 'bad.csv', true));
const pool = 'storage_serial,pool_id,pool_name,total_bytes,used_bytes,free_bytes,collected_at\nTEST-001,0,TestPool,1000,600,400,2026-11-09T10:00:00+09:00';
assert.equal(applyPoolCSV(m, pool).pools[0].usage_pct, 60);
for (const bad of [pool.replace('TEST-001', 'WRONG'), pool.replace('600,400', '601,400'), pool.replace('+09:00', '')]) assert.throws(() => applyPoolCSV(m, bad));
assert.throws(() => analyzeAllConf(allconf + allconf));
assert.throws(() => analyzeAllConf('foo,bar\n1,2'));
assert.deepEqual(parseCSV('a,b\n"x,y","q""v"'), [['a','b'],['x,y','q"v']]);
assert.throws(() => parseCSV('a\n"unterminated'));
console.log('PASS: capacity semantics, standalone/joined LUN import, identity guard, transactional failure, Pool validation, CSV parsing.');
