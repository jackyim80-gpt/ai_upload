(function(root){
function parse(text,name='업로드 보고서'){
 const lines=text.split(/\r?\n/), disks=[], luns=[];let mode='',diskStart=0,lunStart=0;
 const field=k=>{const m=text.match(new RegExp('^'+k+':\\s*(.+)$','m'));return m?m[1].trim():null};
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^DETAILED DISK INFORMATION\s/.test(line)){mode='disk';diskStart=i;continue}
  if(/^SP[AB] LOGICAL UNIT INFORMATION\s/.test(line)){mode='lun';lunStart=i;continue}
  if(mode==='disk'&&i>diskStart+4&&/^[A-Z].*INFORMATION/.test(line))mode='';
  if(mode==='lun'&&/Total number of luns listed/.test(line))mode='';
  if(mode==='disk'&&/^\d+\.\d+\.\d+\s/.test(line)){
   const loc=line.match(/^(\d+)\.(\d+)\.(\d+)/),cap=line.match(/(\d+(?:\.\d+)?)\s+(GB|TB|MB)/),state=line.match(/HS Ready|Unbound|Enabled|Empty|Faulted|Removed|Rebuilding|Online|Offline|Ready/);
   const prefix=cap?line.slice(loc[0].length,cap.index).trim().split(/\s+/).filter(Boolean):[];
   disks.push({id:loc[0],bus:+loc[1],enclosure:+loc[2],slot:+loc[3],rg:line.slice(7,13).trim()||null,pool:line.slice(14,19).trim()||null,capacity:cap?+cap[1]:null,unit:cap?.[2],state:state?.[0]??'Unknown',replacing:line.slice(133,144).trim()||null,line:i+1,raw:line});
  }
  if(mode==='lun'){
   const m=line.match(/^\s*(-|\d+)\s+(-|\d+)\s+(-|\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+([YN-])\s+(\S+)\s+([\d.]+)\s+(GB|MB|TB)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.*)$/);
   if(m)luns.push({alu:m[3],flu:m[4],rg:m[5],type:m[7],priv:m[8],ld:m[9],capacity:+m[10],unit:m[11],owner:m[13],state:m[14],disks:m[15].match(/\d+\.\d+\.\d+/g)??[],line:i+1,raw:line});
  }
 }
 if(!disks.length)throw Error('디스크 상세 표를 찾을 수 없습니다. VNX / CX4 / Unity TRiiAGE 전체 분석 TXT를 업로드해 주세요.');
 const family=/Unity/i.test(field('Array Model')||'')?'Unity':/CX/i.test(field('Array Model')||'')?'CX4':'VNX';
 const pools=[],privateLuns=[];let section='',previous=null;
 const cells=line=>line.split('|').slice(1,-1).map(v=>v.trim());
 for(let i=0;i<lines.length;i++){
  const line=lines[i], heading=line.match(/^\[([^\]]+)\]/);if(heading){section=heading[1];previous=null;}
  if(!line.startsWith('|'))continue;const c=cells(line);
  if(section==='Pool Information'&&/^0x[0-9a-f]+$/i.test(c[1]||'')&&Number.isFinite(Number(c[3]))&&Number.isFinite(Number(c[4]))){
   pools.push({name:c[0],id:c[2],oid:c[1],total:+c[3],consumed:+c[4],free:+c[3]-+c[4],percent:+c[5],system:c[0].startsWith('~'),state:c[7],rgs:(c[17]||'').split(/\s+/),line:i+1,raw:line});
  }
  if(family==='Unity'&&section==='LUN Information'&&c[0]&&/^\d+$/.test(c[3])&&/^\d+(\.\d+)?$/.test(c[7])){
   luns.push({alu:c[3],flu:c[4],name:c[1],poolName:c[0],rg:'—',type:c[5]||'Pool LUN',priv:c[0].startsWith('~')?'Y':'N',capacity:+c[7],unit:'GB',owner:c[8],state:c[12],disks:[],line:i+1,raw:line});
  }
  if(family==='Unity'&&section==='Pool Private LUN Information'){
   if(c[0]&&/^\d+$/.test(c[1])){const cap=(c[14]||'').match(/([\d.]+)\s*(GB|TB|MB)/);previous={alu:'-',flu:c[1],rg:c[3],type:c[4],priv:'Y',poolName:c[0],capacity:cap?+cap[1]:null,unit:cap?.[2]||'GB',owner:'—',state:c[15],disks:[],line:i+1,raw:line};privateLuns.push(previous)}
   if(previous&&c[16]){for(const loc of c[16].split(/\s+/)){const m=loc.match(/^(\d+)_(\d+)_(\d+)(?:~(\d+))?$/);if(m)for(let slot=+m[3];slot<=+(m[4]||m[3]);slot++)previous.disks.push(m[1]+'.'+m[2]+'.'+slot)}}
  }
 }
 const groupLuns=family==='Unity'?privateLuns:luns;
 const groups=[...new Set([...disks.map(d=>d.rg),...groupLuns.map(l=>l.rg)].filter(v=>v!==null))].sort((a,b)=>+a-+b).map(id=>({id,disks:disks.filter(d=>d.rg===id),luns:groupLuns.filter(l=>l.rg===id)}));
 const toGB=d=>d.capacity==null?null:d.capacity*(d.unit==='TB'?1000:d.unit==='MB'?.001:1);
 for(const p of pools){const rows=[...new Map(luns.filter(l=>l.poolName===p.name).map(l=>[l.flu,l])).values()];p.logicalAllocated=rows.reduce((a,l)=>a+toGB(l),0);p.logicalFree=p.total-p.logicalAllocated;p.logicalKnown=rows.length>0;}
 for(const g of groups){
  g.allocated=[...new Map(g.luns.map(l=>[l.flu,l])).values()].reduce((a,l)=>a+(toGB(l)||0),0);
  g.usable=null;g.free=null;g.reason='RAID 방식 또는 디스크 용량 정보 부족';
  const types=[...new Set(g.luns.map(l=>l.type))];g.raid=types.length===1?types[0]:null;
  if(+g.id>=1000){g.reason='시스템 영역 · 합계 제외';continue}
  if(types.includes('HotSpare')){g.reason='예비 디스크 · 합계 제외';continue}
  if(family==='Unity'){g.reason='Pool 내부 RG · Pool에서 용량 확인';continue}
  const members=g.disks.filter(d=>d.state!=='Empty');const caps=members.map(toGB);const n=members.length;
  if(!n||caps.some(v=>v===null)||!g.luns.length)continue;
  const min=Math.min(...caps);let data=null;
  if(['RAID-5','RAID-3'].includes(g.raid)&&n>=3)data=n-1;
  if(g.raid==='RAID-6'&&n>=4)data=n-2;
  if(['RAID-1','RAID-10','RAID-1/0'].includes(g.raid)&&n>=2&&n%2===0)data=n/2;
  if(g.raid==='RAID-0')data=n;
  if(data===null)continue;
  g.usable=min*data;g.free=g.usable-g.allocated;g.reason='추정: 최소 디스크 표기 용량 × 데이터 디스크 수 − 고유 FLU 할당 합계';
 }
 const eligible=groups.filter(g=>g.free!==null);const candidates=groups.filter(g=>+g.id<1000&&!g.luns.some(l=>l.type==='HotSpare'));
 const capacitySummary={usable:eligible.reduce((a,g)=>a+g.usable,0),allocated:eligible.reduce((a,g)=>a+g.allocated,0),free:eligible.reduce((a,g)=>a+g.free,0),count:eligible.length,excluded:candidates.length-eligible.length};
 const noPools=/\[Pool Information\]\s*No Pools/.test(text),warnings=[];
 warnings.push({level:'info',title:noPools?'Storage Pool이 없는 구성입니다':pools.length?'Pool 용량을 확인했습니다':'Pool 용량 표를 확인할 수 없습니다',detail:noPools?'RAID Group과 LUN 기준으로 표시합니다.':pools.length?'잔여 용량은 Pool 총량 − Consumed입니다. 사용자 Pool과 시스템 Pool을 분리합니다. 서버 파일시스템 사용량과는 다릅니다.':'지원되는 Pool 표가 없습니다. 누락 값을 0으로 표시하지 않습니다.'});
 if(!pools.length)warnings.push({level:'warning',title:'정확한 미할당 용량은 추가 자료가 필요합니다',detail:'RAID Group 잔여는 디스크 표기 용량과 RAID 방식에서 고유 FLU 할당량(Private 포함)을 뺀 추정값입니다. 메타데이터·예약 공간·단위 차이로 장비 Free Space와 다를 수 있습니다. 자료 부족 RG는 합계에서 제외합니다.'});
 if(disks.some(d=>d.state!=='Empty'&&d.capacity===null))warnings.push({level:'warning',title:'용량이 누락된 디스크가 있습니다',detail:'Removed 등 용량 미기재 슬롯은 물리 용량 합계에서 제외됩니다. 교체 전후 디스크를 중복 합산하지 않습니다.'});
 const sys=disks.filter(d=>d.state==='Unbound'&&luns.some(l=>+l.rg>=1000&&l.disks.includes(d.id)));
 if(sys.length)warnings.push({level:'warning',title:'Unbound 디스크에 시스템 영역이 있습니다',detail:sys.map(d=>d.id).join(', ')+' — 일반 미사용 디스크 용량에 합산하지 않습니다.'});
 for(const g of groups.filter(g=>g.disks.length&&!g.luns.length&&g.disks.some(d=>d.rg)))warnings.push({level:'warning',title:'RG '+g.id+'에 LUN이 확인되지 않습니다',detail:'소속 디스크 '+g.disks.length+'개. 즉시 재사용 가능한 용량으로 확정하지 않습니다.'});
 const declared=+(field('Disks')||0),present=disks.filter(d=>d.state!=='Empty').length;
 if(declared&&declared!==present)warnings.push({level:'warning',title:'디스크 수가 일치하지 않습니다',detail:'요약 '+declared+'개 / 상세 표 '+present+'개. 보고서 누락 여부를 확인하세요.'});
 if(!luns.length)warnings.push({level:'warning',title:'LUN 상세 표를 찾지 못했습니다',detail:'부분 보고서일 수 있습니다. RG와 LUN의 연결을 확인할 수 없습니다.'});
 return {name,array:field('Array Name')??'이름 없음',model:field('Array Model')??'VNX',time:field('SP Time')??'기준 시각 없음',disks,luns,privateLuns,pools,family,groups,noPools,capacitySummary,warnings,lines,text};
}
if(typeof module!=='undefined')module.exports={parse};else root.StorageParser={parse};
})(globalThis);
