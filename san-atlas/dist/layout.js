// Physical numbering is column-major: top, bottom, next column.
function portIds(d){if(d.vendor==='Brocade')return Array.from({length:48},(_,i)=>String(i));let slots=[...new Set(Object.keys(d.ports).map(p=>p.split('/')[0]))];if(!slots.length)slots=['fc1'];return slots.flatMap(s=>Array.from({length:48},(_,i)=>s+'/'+(i+1)));}
function switchKey(d){return d.file+'|'+d.instance+'|'+d.name;}
function logicalLayout(d,zs,getRole){
 const ids=portIds(d),isUp=p=>p&&/^(Online|up)$/i.test(p.state),ends=new Map();
 for(let z of zs)for(let e of z.endpoints)ends.set(e.key,e);
 const known=[],unknown=[];
 for(let e of ends.values()){
 let p=d.ports[e.port],r=getRole(e);
 if(!e.port||!isUp(p)||!e.wwpn||r==='unknown')unknown.push({...e,reason:!e.port?'포트 매핑 없음':!isUp(p)?'Link down / 상태 미확인':!e.wwpn?'WWPN 미확인':'분류 미확인'});
 else known.push({...e,role:r});
 }
 // Include logged-in endpoints even when they have no zone membership.
 for(let p of Object.values(d.ports))if(isUp(p))for(let w of p.wwpns){if(known.some(e=>e.port===p.id&&e.wwpn===w)||unknown.some(e=>e.port===p.id&&e.wwpn===w))continue;let e={key:'login:'+p.id+':'+w,ref:w,wwpn:w,port:p.id},r=getRole(e);if(r==='unknown')unknown.push({...e,reason:'분류 미확인'});else known.push({...e,role:r});}
 const sort=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
 let top=[...new Set(known.filter(e=>e.role==='server').map(e=>e.port))].sort(sort),bottom=[...new Set(known.filter(e=>e.role==='storage'&&!top.includes(e.port)).map(e=>e.port))].sort(sort);
 let rest=ids.filter(id=>!top.includes(id)&&!bottom.includes(id));
 for(let id of rest){if(top.length<24)top.push(id);else bottom.push(id);}
 for(let id of ids)if(!isUp(d.ports[id]))unknown.push({key:'unused:'+id,ref:id,port:id,wwpn:'',reason:d.ports[id]?.state||'원본에 상태 없음'});
 known.sort((a,b)=>sort(a.port,b.port)||sort(a.wwpn,b.wwpn));
 return {top,bottom,known,unknown,zones:zs};
}
if(typeof module!=='undefined')module.exports={portIds,logicalLayout,switchKey};
