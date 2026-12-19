(function(root,factory){if(typeof module==='object')module.exports=factory();else root.BUU=factory();})(this,function(){
'use strict';
const stageNames={buu:'Dalam semakan BUU',ops:'Menunggu Operasi',proc:'Menunggu Perolehan',ext:'Menunggu pihak lain',done:'Selesai'};
const categories=['Perjanjian','SST / Perolehan','Nasihat perundangan','Semakan dasar','Tadbir urus'];
const headers=['reference','subject','category','division','officer','received','initial_stage','events','quality_check','procurement_referral'];
const day=86400000;
function stamp(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return NaN;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:NaN;}
function days(a,b,mode='calendar'){let x=stamp(a),y=stamp(b);if(!Number.isFinite(x)||!Number.isFinite(y)||y<x)throw Error('Tarikh tidak sah atau susunan tarikh salah.');if(mode==='calendar')return (y-x)/day;let total=0;for(let z=x;z<y;z+=day){let w=new Date(z).getUTCDay();if(w!==0&&w!==6)total++;}return total;}
function normalize(r){
 let out={}; for(const k of ['reference','subject','category','division','officer','received','initial_stage','quality_check','procurement_referral'])out[k]=String(r[k]??'').trim();
 for(const k of ['reference','subject','category','division','officer','received'])if(!out[k])throw Error(k+' wajib diisi.');
 if(!Number.isFinite(stamp(out.received)))throw Error('received: guna YYYY-MM-DD.');
 if(!categories.includes(out.category))throw Error('Kategori tidak dikenali: '+out.category);
 if(!['buu','ops','proc','ext'].includes(out.initial_stage))throw Error('initial_stage: buu, ops, proc atau ext.');
 out.quality_check=out.quality_check||'pending';out.procurement_referral=out.procurement_referral||'na';
 if(!['pending','passed','returned'].includes(out.quality_check))throw Error('quality_check: pending, passed, returned.');
 if(!['yes','no','na'].includes(out.procurement_referral))throw Error('procurement_referral: yes, no, na.');
 let es=r.events??[];if(typeof es==='string')es=es.trim()?JSON.parse(es):[];
 if(!Array.isArray(es)||es.length>200)throw Error('events mesti senarai JSON (maksimum 200).');
 let last=out.received,state=out.initial_stage;
 out.events=es.map(e=>{let d=String(e.date??''),s=String(e.stage??''),note=String(e.note??'').trim();
 if(!Number.isFinite(stamp(d))||d<last)throw Error('Tarikh kemas kini mesti pada/selepas tarikh sebelumnya.');
 if(!(s in stageNames)||s===state||state==='done')throw Error('Pertukaran status tidak sah atau rekod telah selesai.');
 if(s!=='done'&&s!=='buu'&&!note)throw Error('Nyatakan sebab menunggu pihak lain.');
 last=d;state=s;return {date:d,stage:s,note};});
 return out;
}
function measure(r,asof,mode='calendar',target=14){if(r.received>asof)return null;let cur=r.initial_stage,prev=r.received,tot={buu:0,ops:0,proc:0,ext:0},end=asof,history=[];
 for(const e of r.events){if(e.date>asof)break;if(cur!=='done'){let n=days(prev,e.date,mode);tot[cur]+=n;history.push({stage:cur,from:prev,to:e.date,days:n});}cur=e.stage;prev=e.date;if(cur==='done'){end=e.date;break;}}
 if(cur!=='done'){let n=days(prev,asof,mode);tot[cur]+=n;history.push({stage:cur,from:prev,to:asof,days:n});}
 const outside=tot.ops+tot.proc+tot.ext;return {...tot,outside,total:tot.buu+outside,stage:cur,done:cur==='done',late:tot.buu>target,completed:cur==='done'?end:'',since:prev,history};}
function analytics(records,asof,mode,target){let a=records.map(r=>({r,m:measure(r,asof,mode,target)})).filter(x=>x.m),completed=a.filter(x=>x.m.done),sum=(rs,k)=>rs.reduce((s,x)=>s+x.m[k],0),avg=(rs,k)=>rs.length?Math.round(sum(rs,k)*10/rs.length)/10:null;
 return {a,received:a.length,completed:completed.length,pending:a.length-completed.length,within:completed.filter(x=>!x.m.late).length,onTime:completed.length?Math.round(completed.filter(x=>!x.m.late).length/completed.length*100):null,avgBUU:avg(completed,'buu'),avgTotal:avg(completed,'total'),outside:sum(a,'outside'),buu:sum(a,'buu'),ops:sum(a,'ops'),proc:sum(a,'proc'),ext:sum(a,'ext'),overdue:a.filter(x=>!x.m.done&&x.m.late).length,waiting:a.filter(x=>!x.m.done&&x.m.stage!=='buu').length,quality:completed.filter(x=>x.r.quality_check==='passed').length,referralMissing:a.filter(x=>x.r.category==='SST / Perolehan'&&x.r.procurement_referral!=='yes').length};}
function parseDelimited(t,sep){t=t.replace(/^\ufeff/,'');let rows=[],row=[],field='',quoted=false;for(let i=0;i<t.length;i++){let c=t[i];if(quoted){if(c==='"'&&t[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"'&&field==='')quoted=true;else if(c===sep){row.push(field);field='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))rows.push(row);row=[];field='';}else field+=c;}if(quoted)throw Error('Tanda petik CSV belum ditutup.');row.push(field);if(row.some(x=>x.trim()))rows.push(row);return rows;}
function importText(t){if(t.trim().startsWith('[')){let a=JSON.parse(t);if(!Array.isArray(a))throw Error('JSON mesti senarai rekod.');return a.map((r,i)=>{try{return normalize(r)}catch(e){throw Error('Rekod '+(i+1)+': '+e.message)}});}
 let sep=t.split(/\r?\n/)[0].includes('\t')?'\t':',',rows=parseDelimited(t,sep);if(rows.length<2)throw Error('Fail perlu tajuk lajur dan sekurang-kurangnya satu rekod.');
 let h=rows.shift().map(x=>x.trim().toLowerCase());for(const k of headers.slice(0,7))if(!h.includes(k))throw Error('Lajur diperlukan: '+k);
 return rows.map((r,i)=>{try{if(r.length!==h.length)throw Error('Bilangan lajur tidak sepadan.');let raw=Object.fromEntries(h.map((k,j)=>[k,r[j]??'']));if(!raw.events?.trim()&&['complete_received','returned_to_ops','resumed','completed'].some(k=>raw[k]?.trim())){let ev=[];const add=(key,stage,note)=>{if(raw[key]?.trim())ev.push({date:raw[key].trim(),stage,note});};add('complete_received','buu','Dokumen lengkap diterima');if(raw.returned_to_ops?.trim()&&!raw.waiting_reason?.trim())throw Error('Isi waiting_reason untuk tarikh returned_to_ops.');add('returned_to_ops','ops',raw.waiting_reason?.trim()||'');add('resumed','buu','Maklum balas diterima');add('completed','done','Semakan selesai');raw.events=ev;}return normalize(raw)}catch(e){throw Error('Baris '+(i+2)+': '+e.message)}});
}
function csv(records){const safe=x=>{let s=String(x??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return [headers.join(','),...records.map(r=>headers.map(k=>safe(k==='events'?JSON.stringify(r.events):r[k])).join(','))].join('\r\n');}
function demo(){let rows=[],divs=['Operasi A','Operasi B','Perolehan','Pentadbiran','ICT','Strategik'],off=['PUU A','PUU B','PUU C','PUU D'],subjects=['Perjanjian pembekalan','Perjanjian perkhidmatan','Perjanjian kerjasama','Semakan SST','Nasihat kontrak','Semakan polisi','Perjanjian lesen','Semakan tatakelola'];let date=n=>new Date(Date.UTC(2027,0,1+n)).toISOString().slice(0,10);
 for(let i=0;i<54;i++){let n=Math.floor(i*1.52),start=i%5===0?'ops':'buu',events=[],p=n,stage=start;const add=(d,s,note)=>{if(d<=89){events.push({date:date(d),stage:s,note});stage=s;p=d;}};if(start==='ops')add(n+3+i%6,'buu','Dokumen lengkap diterima');if(i%3===0&&stage==='buu')add(p+3+i%4,'ops','Maklumat / draf tambahan diperlukan');if(stage==='ops'&&i%7!==0)add(p+5+i%9,'buu','Maklum balas Operasi diterima');if(i%10===0&&stage==='buu'){add(p+2,'proc','Pengesahan terma perolehan');if(stage==='proc')add(p+4,'buu','Terma disahkan');}if(stage==='buu'&&i%9!==0)add(p+4+i%15,'done','Semakan selesai');let cat=i%5===0?'SST / Perolehan':i%11===0?'Tadbir urus':i%8===0?'Nasihat perundangan':i%7===0?'Semakan dasar':'Perjanjian';
 rows.push(normalize({reference:'DEMO-27-'+String(i+1).padStart(3,'0'),subject:subjects[i%subjects.length]+' (contoh '+(i+1)+')',category:cat,division:divs[i%divs.length],officer:off[i%off.length],received:date(n),initial_stage:start,events,quality_check:stage==='done'?(i%8===0?'returned':'passed'):'pending',procurement_referral:cat==='SST / Perolehan'?(i%4===0?'no':'yes'):'na'}));}
 return rows;}
return {stageNames,categories,headers,stamp,days,normalize,measure,analytics,importText,csv,demo};
});
