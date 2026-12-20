/* Interactive reporting explorer. All values come from the same measured records as the dashboard. */
'use strict';
(() => {
 const dlg=$('#chart-explorer'), palette=['#207c83','#4e77a8','#b58136','#8766a6','#c06371','#587e55','#6a8997','#b08e60'];
 const status=x=>x.m.done?'Completed':'Not yet completed';
 const owner=x=>x.m.done?'Completed':x.m.owner==='buu'?'BUU':x.m.owner==='ops'?'Operations Division':E.OWNER[x.m.owner]||'Not recorded';
 const labelModule=x=>M[x.r.module]?.name||x.r.module;
 const month=s=>s?s.slice(0,7):'Not recorded';
 const dimensions={
  workstream:['Workstream',labelModule], status:['Completion status',status], owner:['Who has the next action?',owner],
  type:['Work / case type',x=>x.r.type||'Not recorded'], division:['Requesting division',x=>x.r.division||'Not recorded'],
  officer:['BUU officer',x=>x.r.officer||'Not assigned'], stage:['Current stage',x=>M[x.r.module].stages[x.m.stage]?.label||'Not recorded'],
  receipt:['Month received',x=>month(x.r.received)], completion:['Month completed',x=>x.m.done?month(x.m.completed):'Not yet completed'],
  deadline:['Action deadline',x=>x.m.done?'Completed':({overdue:'Missed deadline',upcoming:'Due within 14 days',scheduled:'Scheduled',none:'No deadline recorded'}[x.m.deadline]||'No deadline recorded')],
  court:['Court status',x=>x.r.details.court_status||'Not recorded'], role:['MyIPO case role',x=>E.caseRole(x.r)], ip:['IP area',x=>x.r.details.ip_area||'Not recorded'],
  age:['Elapsed days',x=>x.m.total<=14?'0–14 days':x.m.total<=30?'15–30 days':x.m.total<=60?'31–60 days':x.m.total<=120?'61–120 days':'Over 120 days']
 };
 let trail=[],mode='bars',source=null,focusReturn=null;
 function allRows(){return E.annualWorkload(data,asof(),reportYear).map(r=>({r,m:E.measure(r,asof(),settings.mode,target(r.module))})).filter(x=>x.m);}
 function options(rows){let out=['workstream','status','owner','type','division','officer','stage','receipt','completion','deadline','age'];if(rows.some(x=>x.r.module==='litigation'))out.push('court','role','ip');return out;}
 function color(label,i){return label==='Completed'?'#16876d':label==='Not yet completed'?'#d69a3c':label==='Missed deadline'?'#b94349':label==='BUU'?'#207c83':label==='Operations Division'?'#d69a3c':palette[i%palette.length];}
 function groups(rows,dim,weight){let map=new Map();for(const x of rows){let label=dimensions[dim][1](x);if(!map.has(label))map.set(label,{label,rows:[],n:0});let g=map.get(label);g.rows.push(x);g.n+=weight?weight(x):1;}let results=[...map.values()];if(['receipt','completion','age'].includes(dim))results.sort((a,b)=>a.label.localeCompare(b.label));else if(dim==='status')results.sort((a,b)=>a.label.localeCompare(b.label));else results.sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label));return results.map((x,i)=>({...x,color:color(x.label,i)}));}
 function chooseNext(rows,current){let preferred=['workstream','status','owner','type','division','officer','stage','deadline','receipt','age','court','role'];return preferred.find(k=>k!==current&&groups(rows,k).length>1)||'status';}
 function open(title,rows,dim='workstream',context='',weight=null,unit='records',initial=null){
  focusReturn=document.activeElement;source={title,context,weight,unit,scope:dateFmt(asof())+' · Reporting year '+reportYear+(page==='home'||page==='stats'?' · Annual workload':' · Current workstream filters')};
  trail=[{label:title,rows,dim,weight,unit}];if(initial){trail.push({label:initial.label,rows:initial.rows,dim:chooseNext(initial.rows,dim),weight,unit});}
  mode='bars';dlg.showModal();draw();$('#chart-close').focus();
 }
 function current(){return trail.at(-1);}
 function drill(g){let c=current();if(!g.rows.length)return;trail.push({label:g.label,rows:g.rows,dim:chooseNext(g.rows,c.dim),weight:c.weight,unit:c.unit});draw();$('#chart-group').focus();}
 const amount=(n,u)=>n+' '+(u==='days'?(n===1?'day':'days'):(n===1?'record':'records'));
 function draw(){
  if(!dlg.open||!source)return;let c=current(),gs=groups(c.rows,c.dim,c.weight),sum=gs.reduce((s,g)=>s+g.n,0),max=Math.max(1,...gs.map(g=>g.n));$('#chart-heading').textContent=source.title;$('#chart-scope').textContent=source.scope;
  $('#chart-path').innerHTML=trail.map((x,i)=>'<button type="button" data-chart-level="'+i+'" '+(i===trail.length-1?'aria-current="step"':'')+'>'+esc(x.label)+'</button>').join('<span aria-hidden="true">›</span>');
  $('#chart-context').innerHTML='<div class="chart-total"><strong>'+sum+'</strong><span>'+esc(c.unit==='days'?'recorded days':'matching records')+'</span></div>'+(source.context?'<p>'+esc(source.context)+'</p>':'')+(c.unit==='days'?'<p>'+c.rows.length+' record(s) contribute to these days.</p>':'');
  $('#chart-group').innerHTML=options(c.rows).map(k=>'<option value="'+k+'" '+(c.dim===k?'selected':'')+'>'+esc(dimensions[k][0])+'</option>').join('');
  $$('.chart-modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chartMode===mode)));
  const btn=(g,i,inner,cls)=>'<button type="button" class="'+cls+'" data-chart-slice="'+i+'" aria-label="'+esc(g.label+': '+amount(g.n,c.unit)+', view breakdown')+'">'+inner+'</button>';
  const legendHtml='<div class="explore-legend">'+gs.map((g,i)=>btn(g,i,'<i style="background:'+g.color+'"></i><span>'+esc(g.label)+'</span><strong>'+g.n+'</strong><small>'+(sum?Math.round(g.n/sum*100):0)+'%</small>','explore-legend-item')).join('')+'</div>';
  let html;
  if(!gs.length)html='<p class="empty">No matching records for this selection.</p>';
  else if(mode==='pie'){
   let offset=0,stops=gs.filter(g=>g.n>0).map(g=>{let start=offset;offset+=g.n/sum*100;return g.color+' '+start+'% '+offset+'%';});
   html='<div class="explore-pie-layout"><button type="button" id="explore-donut" class="explore-donut" style="background:'+(sum?'conic-gradient('+stops.join(',')+')':'#dce4e8')+'" aria-label="Pie chart, select a slice or use the list of categories"><span><strong>'+sum+'</strong><small>'+esc(c.unit)+'</small></span></button>'+legendHtml+'</div>';
  }else{
   html='<div class="explore-bars '+(mode==='depth'?'depth-bars':'flat-bars')+'">'+gs.map((g,i)=>btn(g,i,'<span class="explore-bar-label">'+esc(g.label)+'</span><span class="explore-track"><i style="--bar-color:'+g.color+';width:'+g.n/max*100+'%"></i></span><strong>'+g.n+'</strong><small>'+(sum?Math.round(g.n/sum*100):0)+'%</small>','explore-bar')).join('')+'</div>';
  }
  $('#chart-graphic').innerHTML=html;
  let donut=$('#explore-donut'); if(donut)donut.onclick=e=>{if(e.detail===0){let first=$('#chart-graphic [data-chart-slice]');first?.focus();return;}let g=hitRing(e,donut,gs);if(g)drill(g);else $('#chart-graphic [data-chart-slice]')?.focus();};
  $$('#chart-graphic [data-chart-slice]').forEach(b=>b.onclick=()=>drill(gs[+b.dataset.chartSlice]));
  $('#chart-tip').textContent=gs.length?'Select a bar, pie slice or category to go one level deeper. Use the path above to go back.':'Choose another chart or go back.';
  $('#chart-record-heading').textContent='Underlying records ('+c.rows.length+')';
  $('#chart-download').disabled=!c.rows.length;
  $('#chart-records').innerHTML=c.rows.length?c.rows.slice().sort((a,b)=>a.r.received.localeCompare(b.r.received)).map(x=>'<tr><td><strong>'+esc(x.r.reference)+'</strong><small>'+esc(x.r.subject)+'</small><small>'+esc(labelModule(x))+'</small></td><td>'+esc(x.r.division)+'<small>'+esc(x.r.officer)+'</small></td><td><strong>'+esc(status(x))+'</strong><small>'+esc(owner(x))+'</small><small>'+esc(x.r.next_action||'')+'</small>'+(x.m.deadline==='overdue'?'<small class="danger">Missed deadline</small>':'')+'</td><td>'+esc(dateFmt(x.r.received))+'</td><td>'+x.m.buu+'</td><td>'+x.m.outside+(c.weight?'<small>'+c.weight(x)+' counted in chart</small>':'')+'</td><td><button class="tablelink" data-chart-record="'+esc(x.r.reference)+'">Open →</button></td></tr>').join(''):'<tr><td colspan="7" class="empty">No records.</td></tr>';
 }
 function hitRing(e,el,gs){let b=el.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,r=Math.hypot(dx,dy),outer=b.width/2;if(r<outer*(el.classList.contains('explore-donut') ? .65 : .72)||r>outer+2)return null;let angle=(Math.atan2(dx,-dy)*180/Math.PI+360)%360,total=gs.reduce((s,g)=>s+g.n,0),n=0;for(let g of gs){n+=g.n;if(total&&angle<n/total*360)return g;}return null;}
 $('#chart-close').onclick=()=>dlg.close();
 dlg.addEventListener('close',()=>{if(focusReturn?.isConnected)focusReturn.focus();});
 $('#chart-group').onchange=e=>{current().dim=e.target.value;draw();};
 $('#chart-path').onclick=e=>{let b=e.target.closest('[data-chart-level]');if(b){trail=trail.slice(0,+b.dataset.chartLevel+1);draw();$('#chart-group').focus();}};
 $$('.chart-modes button').forEach(b=>b.onclick=()=>{mode=b.dataset.chartMode;draw();});
 $('#chart-download').onclick=()=>download('BUU-chart-records.csv','\ufeff'+E.csv(current().rows.map(x=>x.r)),'text/csv;charset=utf-8');
 $('#chart-records').onclick=e=>{let b=e.target.closest('[data-chart-record]');if(b){dlg.close();openEditor(b.dataset.chartRecord);}};
 function active(el,fn,label){if(!el)return;el.classList.add('chart-clickable');if(el.tagName!=='BUTTON'){el.setAttribute('role','button');el.tabIndex=0;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn(null);}};}el.setAttribute('aria-label',label);el.title=label;el.onclick=e=>{e.stopPropagation();fn(e);};}
 function action(el,title,rows,dim='workstream',context='',weight=null,unit='records'){active(el,()=>open(title,rows,dim,context,weight,unit),'Explore '+title);}
 function ring(el,title,rows,dim,orderedLabels,context=''){
  if(!el)return;let gs=orderedLabels.map(label=>({label,rows:rows.filter(x=>dimensions[dim][1](x)===label)})).map(g=>({...g,n:g.rows.length}));
  active(el,e=>{let selected=e&&e.detail?hitRing(e,el,gs):null;open(title,rows,dim,context,null,'records',selected&&selected.n?selected:null);},'Explore '+title+' — tap a slice for details');
 }
 function legendBind(root,title,rows,dim,labels){if(!root)return;[...root.querySelectorAll('.perf-legend>div')].forEach((el,i)=>{let label=labels[i];if(label!==undefined)action(el,label,rows.filter(x=>dimensions[dim][1](x)===label),chooseNext(rows,dim),'From '+title);});}
 function exploreHint(root){if(!root||root.querySelector(':scope > .explore-hint'))return;let h=document.createElement('span');h.className='explore-hint';h.textContent='Select chart to view details ↗';root.append(h);}
 function home(){
  let rows=allRows(),done=rows.filter(x=>x.m.done),pending=rows.filter(x=>!x.m.done),late=pending.filter(x=>x.m.deadline==='overdue'),outside=pending.filter(x=>x.m.owner!=='buu'),pct=rows.length?Math.round(done.length/rows.length*100):0;
  let metrics=[['Total work',rows,rows.length,'Includes unfinished work from earlier years','blue','workstream'],['Completed',done,done.length,rows.length?pct+'% of total work':'No records','green','workstream'],['Not yet completed',pending,pending.length,'Still being handled or waiting','amber','owner'],['Missed deadlines',late,late.length,'Action deadline has passed','red','workstream']];
  $('#management-metrics').innerHTML=metrics.map(([label,rs,n,sub,cls],i)=>'<button type="button" class="management-tile '+cls+'" data-metric="'+i+'"><span>'+label+'</span><strong>'+n+'</strong><small>'+sub+'</small><b aria-hidden="true">↗</b></button>').join('');
  $$('#management-metrics button').forEach((b,i)=>{let [label,rs,,, ,dim]=metrics[i];b.onclick=()=>open(label,rs,dim);});
  let order=['Completed','Not yet completed'];ring($('#home-overall .perf-pie'),'Completion status',rows,'status',order);legendBind($('#home-overall'),'Completion status',rows,'status',order);action($('#home-overall .due-note'),'Missed deadlines',late);exploreHint($('#home-overall'));
  let mods=Object.keys(M).map(k=>M[k].name);ring($('#home-mix .perf-pie'),'Types of work',rows,'workstream',mods);legendBind($('#home-mix'),'Types of work',rows,'workstream',mods);exploreHint($('#home-mix'));
  $$('#cluster-grid .cluster-card').forEach((el,i)=>{let k=Object.keys(M)[i],rs=rows.filter(x=>x.r.module===k);ring(el.querySelector('.perf-pie'),M[k].name,rs,'status',order);legendBind(el,M[k].name,rs,'status',order);action(el.querySelector('.cluster-foot>span'),M[k].name+' — missed deadlines',rs.filter(x=>x.m.deadline==='overdue'),'division');});
  let gs=groups(pending,'owner'),max=Math.max(1,...gs.map(g=>g.n));
  $('#management-wait').innerHTML='<div class="management-wait-head"><div><h2>Who are we waiting for?</h2><p>'+pending.length+' unfinished matters · select a bar to see the records</p></div><button class="secondary" id="all-wait">Explore all →</button></div><div class="wait-rows">'+(gs.length?gs.map((g,i)=>'<button class="wait-row" data-wait-group="'+i+'"><span>'+esc(g.label)+'</span><span class="wait-track"><i style="width:'+g.n/max*100+'%;background:'+g.color+'"></i></span><strong>'+g.n+'</strong></button>').join(''):'<p class="empty">No unfinished matters.</p>')+'</div><div class="management-insight"><strong>'+outside.length+' matter(s)</strong> currently need action outside BUU. <strong>'+late.length+' matter(s)</strong> have missed their recorded action deadline. These groups may overlap. Current responsibility does not establish the cause of delay.</div>';
  $('#all-wait').onclick=()=>open('Who are we waiting for?',pending,'owner','Current next action, not an automatic finding of fault.');
  $$('#management-wait [data-wait-group]').forEach(b=>{let g=gs[+b.dataset.waitGroup];b.onclick=()=>open('Who are we waiting for?',pending,'owner','Current next action, not an automatic finding of fault.',null,'records',g);});
 }
 function module(){
  let a=analysis(),rows=a.a,m=M[mod],order=['Completed','Not yet completed'];
  ring($('#module-summary .perf-pie'),m.name+' — completion status',rows,'status',order);legendBind($('#module-summary'),m.name,rows,'status',order);
  const extra=$$('#module-summary .module-summary-extra>div');action(extra[0],m.name+' — waiting for others',rows.filter(x=>!x.m.done&&x.m.owner!=='buu'),'owner');action(extra[1],m.name+' — missed deadlines',rows.filter(x=>x.m.deadline==='overdue'),'division');exploreHint($('#module-summary'));
  if(mod==='amendment'){
   let lawRows=data.filter(r=>r.module==='amendment'&&r.received<=asof()&&inPeriod(r)).map(r=>({r,m:E.measure(r,asof(),settings.mode,target('amendment'))}));
   let laws=E.laws.slice(0,-1).concat(lawRows.some(x=>x.r.type===E.laws.at(-1))?[E.laws.at(-1)]:[]);
   ring($('#case-selector .perf-pie'),'Legislation portfolio',lawRows,'type',laws);legendBind($('#case-selector'),'Legislation portfolio',lawRows,'type',laws);
  }
  // Time bars use elapsed days as weights, not record counts.
  let owners=Object.keys(E.OWNER).filter(k=>k!=='done').filter(k=>['buu','ops'].includes(k)||rows.some(x=>x.m[k]>0));
  const timeOpen=k=>{let rs=rows.filter(x=>x.m[k]>0);open('Time with '+E.OWNER[k],rs,'division','Sum of recorded days assigned to this party; not a finding of fault.',x=>x.m[k],'days');};
  $$('#timechart .stackbar>span').forEach((el,i)=>active(el,()=>timeOpen(owners[i]),'Explore days with '+E.OWNER[owners[i]]));
  $$('#timelegend>div').forEach((el,i)=>active(el,()=>timeOpen(owners[i]),'Explore days with '+E.OWNER[owners[i]]));
  $$('#statuschart .statusline').forEach((el,i)=>{let [key,v]=Object.entries(m.stages)[i];action(el,v.label,rows.filter(x=>x.m.stage===key),'division');});
  let months=[...new Set(rows.flatMap(({r,m})=>[month(r.received),...(m.done?[month(m.completed)]:[])]))].sort();
  $$('#trend .trendcol').forEach((col,i)=>{let mo=months[i],bars=col.querySelectorAll('.bars>div');action(bars[0],'Received in '+mo,rows.filter(x=>month(x.r.received)===mo),'type');action(bars[1],'Completed in '+mo,rows.filter(x=>x.m.done&&month(x.m.completed)===mo),'type');});
  let key=mod==='litigation'?'court':'type'; // Use displayed category text to match original sort/tie order.
  $$('#specific-chart .statusline').forEach(el=>{let name=el.firstElementChild?.textContent;let dim=dimensions[key][1];action(el,name,rows.filter(x=>dim(x)===name||(name==='Unknown'&&dim(x)==='Not recorded')),'division');});
  if(mod==='kpi'){
   $$('#specific-chart > div').forEach((el,i)=>{let x=rows[i];if(x)action(el,x.r.details.indicator||x.r.subject,[x],'stage','This is the reporting record behind the indicator; the displayed KPI percentage is not a record count.');});
  }
  if(mod==='agreement'){
   const controls=[rows.filter(x=>E.sspkComplete(x.r)),rows.filter(x=>x.r.quality==='passed'),rows.filter(x=>x.r.type==='SST / Letter of Award'&&x.r.referral==='yes')];
   $$('#specific-chart .gov').forEach((el,i)=>action(el,el.querySelector('small')?.textContent||'Agreement control',controls[i]||[],'division'));
  }
  if(mod==='agreement'){
   let items=rows.map(x=>({...x,t:agTiming(x.r)})),complete=items.filter(x=>x.m.done),pending=items.filter(x=>!x.m.done);
   let maps=[
    [complete.filter(x=>x.t.buuWithin),pending.filter(x=>!x.t.buuWithin),complete.filter(x=>x.t.buuWithin&&x.t.opsLate)],
    [items.filter(x=>x.t.opsCurrentlyLate),items.filter(x=>x.t.opsRecordedLate),pending.filter(x=>x.t.buuWithin&&x.t.opsLate)],
    [complete.filter(x=>!x.t.originalLate),pending.filter(x=>x.t.overallLate),items.filter(x=>!!x.t.extension)]
   ];
   let mains=[maps[0][0],items.filter(x=>x.t.opsLate),maps[2][0]];
   $$('#agreement-performance .timing-card').forEach((card,i)=>{action(card.querySelector('.timing-big'),card.querySelector('h3').textContent,mains[i],'division','Select any category to see matching agreement records.');card.querySelectorAll('.timing-lines>div').forEach((el,j)=>action(el,el.firstElementChild.textContent,maps[i][j],'division'));});
  }
 }
 function stats(){let rows=allRows(),yr=reportYear,completed=rows.filter(x=>x.m.completed.startsWith(yr)),received=rows.filter(x=>x.r.received.startsWith(yr)),pending=rows.filter(x=>!x.m.done),sets=[received,completed,pending,pending.filter(x=>x.m.deadline==='overdue')];$$('#stats-kpis .kpi').forEach((el,i)=>action(el,el.querySelector('.label').textContent,sets[i],'workstream'));
  $$('#annual-bars .pace-row').forEach((el,i)=>{let k=Object.keys(M).filter(k=>k!=='kpi'&&settings.annual[k])[i];if(k){let rs=completed.filter(x=>x.r.module===k),t=settings.annual[k],expected=E.expectedTarget(t,asof(),yr);action(el,M[k].name+' — annual target',rs,'division',rs.length+' completed this year · '+expected+' expected by reporting date · '+t+' annual target. The list shows completed records, not the target value.');}});
 }
 function refresh(){if(page==='home')home();else if(M[page])module();else if(page==='stats')stats();}
 window.BUUExplore={refresh};refresh();
})();
