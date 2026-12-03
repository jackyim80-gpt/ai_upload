'use strict';
// Optional development check. Install Playwright and its Chromium separately.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ib-portmap-test-'));
 const browser=await chromium.launch({headless:true,...(process.env.IB_PORTMAP_BROWSER?{executablePath:process.env.IB_PORTMAP_BROWSER}:{})});
 try{
  const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:1000}});
  const errors=[],network=[];
  context.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith('file:'))network.push(r.url())});p.on('dialog',d=>d.accept());});
  const page=await context.newPage();
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  assert.equal(await page.locator('.port').count(),65);
  await page.click('#downloadsBtn');assert(await page.locator('#downloadsDialog').isVisible());assert.equal(await page.locator('#downloadsDialog a[download]').count(),6);await page.click('[data-close="downloadsDialog"]');
  for(const [value,count]of [['down',36],['isl',12],['up',29]]){await page.selectOption('#statusFilter',value);assert.equal(await page.locator('#portTable tr').count(),count)}
  await page.click('#clearFilter');await page.fill('#search','65');assert.equal(await page.locator('#portTable tr').count(),1);await page.click('#clearFilter');
  await page.locator('.port[data-port="53"]').click();await page.click('#jumpPeer');assert((await page.locator('#mapTitle').innerText()).includes('lab-leaf-01'));
  await page.locator('.switch-item').first().click();await page.locator('.port[data-port="2"]').click();
  const note='cable <tag> </script> & "note"';await page.fill('#portNote',note);await page.click('#saveNote');
  // Host/interface fallback provides a deterministic join without depending on sample GUID ordering.
  const inventory='hostname,interface,mac,ip\nlab-gpu02,mlx5_3,02:00:00:00:00:02,192.0.2.2';
  await page.locator('#inventoryInput').setInputFiles({name:'inventory.csv',mimeType:'text/csv',buffer:Buffer.from(inventory)});
  assert((await page.locator('#detail').innerText()).includes('192.0.2.2'));
  const [d]=await Promise.all([page.waitForEvent('download'),page.click('#htmlBtn')]);const saved=path.join(temp,'portable.html');await d.saveAs(saved);
  const restored=await context.newPage();await restored.goto(pathToFileURL(saved).href);assert.equal(await restored.locator('.port').count(),65);assert.equal(await restored.locator('#portNote').inputValue(),note);assert((await restored.locator('#detail').innerText()).includes('192.0.2.2'));assert.equal(await restored.locator('#downloadsBtn').count(),0);await restored.close();
  const [backupDownload]=await Promise.all([page.waitForEvent('download'),page.click('#backupBtn')]);const backup=path.join(temp,'backup.json');await backupDownload.saveAs(backup);
  await page.fill('#capacityInput','128');await page.click('#applyCapacity');assert.equal(await page.locator('.port').count(),128);assert.equal(await page.locator('.port.unknown').count(),63);
  await page.fill('#capacityInput','16');await page.click('#applyCapacity');assert.equal(await page.locator('.port').count(),128);await page.click('#autoCapacity');assert.equal(await page.locator('.port').count(),65);
  await page.selectOption('#orderSelect','paired');await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const a=await page.locator('.port[data-port="1"]').boundingBox(),b=await page.locator('.port[data-port="2"]').boundingBox();assert.equal(a.x,b.x);assert(b.y>a.y);
  await page.click('#tab-devices');assert.equal(await page.locator('#deviceTable tr').count(),34);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.click('#tab-map');await page.setViewportSize({width:1440,height:1000});
  async function upload(text){await page.locator('#fileInput').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from(text)});await page.waitForTimeout(80);if(await page.locator('#replaceDialog').isVisible())await page.click('#confirmReplace')}
  function fixture(n){return 'Switch: 0x0200000000000001 lab-test:\n'+Array.from({length:n},(_,i)=>`1 ${i+1}[ ] ==( Down/ Polling)==> [ ] "" ( )`).join('\n')}
  for(const n of [16,32,48,64,65,128,16]){await upload(fixture(n));assert.equal(await page.locator('.port').count(),n)}
  await page.locator('#fileInput').setInputFiles(backup);await page.waitForTimeout(80);if(await page.locator('#replaceDialog').isVisible())await page.click('#confirmReplace');assert.equal(await page.locator('.port').count(),65);assert.equal(await page.locator('#portNote').inputValue(),note);
  await upload('invalid file');assert.equal(await page.locator('.port').count(),65);
  const malicious=fixture(4).replace('lab-test','</script><script>window.PWNED=1</script><img src="https://example.invalid/x">');await upload(malicious);assert.equal(await page.evaluate(()=>window.PWNED),undefined);assert.equal(await page.locator('#mapTitle img').count(),0);
  const direct=await context.newPage();await direct.goto(pathToFileURL(path.join(root,'downloads/IB-PortMap-Portable.html')).href);assert.equal(await direct.locator('.port').count(),65);await direct.close();
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS: offline file execution; download menu; filters; peer navigation; inventory; portable HTML and JSON recovery; port resizing; 390px layout; invalid and untrusted input; zero external requests');
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
