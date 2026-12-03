function parse(text,file='입력'){
 const bro=/switchName:|Defined configuration:|^\s*(?:alias|zone):/m.test(text),headers=text.match(/switchName:/g)||[],parts=bro&&headers.length>1?text.split(/(?=switchName:)/).slice(1):[text];
 return parts.map((t,si)=>{
 const vendor=bro?'Brocade':'Cisco',name=(t.match(/switchName:\s*(\S+)|switchname\s+(\S+)/i)||[]).slice(1).find(Boolean)||(bro?(t.match(/^([^\s:>]+):[^>\n]*>/m)||[])[1]:null)||file.replace(/\.txt$/,'');
 const domain=(t.match(/switchDomain:\s*(\d+)/)||[])[1], ports={},ww={},aliases={},zones=new Map();
 const W='(?:[0-9a-f]{2}:){7}[0-9a-f]{2}';
 function port(id){return ports[id]??=( {id,state:'확인 안 됨',speed:'',wwpns:[]});}
 function attach(id,w){w=w.toLowerCase();let p=port(id);if(!p.wwpns.includes(w))p.wwpns.push(w);ww[w]=id;}
 for(const l of t.split('\n')){
 let m;
 if(bro&&(m=l.match(/^\s*(\d+)\s+(\d+)\s+([0-9a-f]{6})\s+\S+\s+(\S+)\s+(\S+)\s+FC\s*(.*)/i))){let p=port(m[2]);p.state=m[5];p.speed=m[4];for(let w of m[6].match(new RegExp(W,'gi'))||[])attach(m[2],w);}
 if(!bro&&(m=l.match(new RegExp('^\\s*(fc\\d+/\\d+)\\s+(\\d+)\\s+(0x[0-9a-f]+)\\s+('+W+')','i')))){let p=port(m[1].toLowerCase());p.state='Online';p.vsan=m[2];attach(p.id,m[4]);}
 if(!bro&&(m=l.match(/^\s*(fc\d+\/\d+)\s+\d+\s+\S+\s+\S+\s+(\S+)\s+(.*)/i))&&!/0x/.test(l)){let p=port(m[1].toLowerCase());p.state=/up/i.test(m[2])?'Online':m[2];p.speed=(m[3].match(/\b(2|4|8|16|32|64)\b/)||[])[0]||'';}
 }
 let kind='',obj=null,scope='Defined',vsan='';
 for(const l of t.split('\n')){
 let m;
 if(bro&&(/^[^\s]*:[^>]*>/.test(l)||/^switchName:/.test(l))){obj=null;kind='';}
 if(/Effective configuration:/.test(l)){scope='Effective';kind='';obj=null;}
 if(/Defined configuration:/.test(l)){scope='Defined';kind='';obj=null;}
 if(bro&&(m=l.match(/^\s*(zone|alias|cfg):\s*(\S+)(.*)/))){kind=m[1];obj={name:m[2],members:[],scope,vsan:''};if(kind==='zone')zones.set(scope+'|'+m[2],obj);if(kind==='alias')aliases[m[2]]=obj.members;if(m[3].trim())obj.members.push(...m[3].split(';').map(x=>x.trim()).filter(Boolean));continue;}
 if(bro&&obj&&/^\s+\S/.test(l)&&!/[>#]/.test(l)&&!/^\s*(zone|cfg|alias):/.test(l)){obj.members.push(...l.trim().split(';').map(x=>x.trim()).filter(Boolean));continue;}
 if(!bro&&(m=l.match(/^\s*(zone|fcalias) name (\S+) vsan (\d+)/))){kind=m[1];vsan=m[3];obj={name:m[2],members:[],scope:'Defined',vsan};if(kind==='zone')zones.set(vsan+'|'+m[2],obj);else aliases[vsan+'|'+m[2]]=obj.members;continue;}
 if(!bro&&obj&&(m=l.match(/^\s+member\s+(.+)/))){let v=m[1],a=v.match(/^(?:pwwn\s+)?((?:[0-9a-f]{2}:){7}[0-9a-f]{2})/i),p=v.match(/^interface\s+(fc\d+\/\d+)(?:\s+swwn\s+(\S+))?/i);obj.members.push(a?a[1].toLowerCase():p?'port:'+p[1].toLowerCase():'alias:'+v.replace(/^fcalias\s+/,''));continue;}
 if(!bro&&/^\S/.test(l)){obj=null;kind='';}
 }
 function resolve(v,z,seen=new Set()){
 v=v.replace(/^alias:/,'').trim();if(seen.has(v))return [{key:v,ref:v,port:null,wwpn:'',reason:'alias 순환 참조'}];seen.add(v);
 if(aliases[v]||aliases[z.vsan+'|'+v])return (aliases[v]||aliases[z.vsan+'|'+v]).flatMap(x=>resolve(x,z,new Set(seen))).map(e=>({...e,aliases:[...new Set([v,...(e.aliases||[])])]}));
 let dp=v.match(/^(\d+)\s*,\s*(\d+)$/),w=v.match(new RegExp('^'+W+'$','i'));
 if(dp){let id=dp[1]===domain?dp[2]:null;return [{key:'dp:'+v,ref:v,port:id,wwpn:id?ports[id]?.wwpns[0]||'':'',remote:!id}];}
 if(v.startsWith('port:')){let id=v.slice(5);return [{key:v,ref:id,port:id,wwpn:ports[id]?.wwpns[0]||''}];}
 if(w)return [{key:v.toLowerCase(),ref:v.toLowerCase(),port:ww[v.toLowerCase()]||null,wwpn:v.toLowerCase()}];
 return [{key:v,ref:v,port:null,wwpn:''}];
 }
 for(let z of zones.values()){z.members=[...new Set(z.members)];z.endpoints=z.members.flatMap(v=>resolve(v,z));for(let e of z.endpoints){e.aliases=[...new Set([...(e.aliases||[]),...Object.keys(aliases).filter(a=>resolve(a,z).some(r=>r.key===e.key))])];}}
 return {instance:si+1,vendor,name,ports,zones:[...zones.values()],file,domain,aliases};
 });
}
if(typeof module!=='undefined')module.exports={parse};
