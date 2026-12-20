'use strict';
(()=>{
  const categories={agreement:'Agreements',litigation:'Litigation',amendment:'Law Reform',opinion:'Legal Opinions',kpi:'MyIPO KPI'};
  const ids=Object.keys(categories);
  const $=id=>document.getElementById(id);
  const button=$('workflow-button'),dialog=$('workflow-dialog'),list=$('workflow-list'),module=$('workflow-module'),input=$('workflow-file'),message=$('workflow-message'),status=$('workflow-status');
  let page='home',catalog={},loaded=false,loadError=false,local=new Map();
  const eligible=()=>ids.includes(page)?[page]:ids;
  function element(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;}
  function safePath(path){return typeof path==='string'&&/^guidelines\/[a-zA-Z0-9][a-zA-Z0-9_-]*(?:\/[a-zA-Z0-9][a-zA-Z0-9_-]*)*\.pdf$/i.test(path);}
  function link(label,url,download){const a=element('a','workflow-link',label);a.href=url;if(download){a.download=download;}else{a.target='_blank';a.rel='noopener noreferrer';}return a;}
  function render(){
    list.replaceChildren();
    for(const key of eligible()){
      const section=element('section','workflow-group'),heading=element('h3','',categories[key]);section.append(heading);
      const docs=Array.isArray(catalog[key])?catalog[key].filter(x=>x&&typeof x.title==='string'&&safePath(x.file)):[];
      const demo=local.get(key);
      if(!docs.length)section.append(element('p','workflow-empty',loadError?'Shared guidelines unavailable. Try opening again.':loaded?'No guideline uploaded yet.':'Checking for guidelines…'));
      for(const doc of docs){
        const name=doc.file.split('/').pop(),row=element('div','workflow-document');
        row.append(element('span','workflow-file-icon','PDF'));
        const info=element('div','workflow-document-info');info.append(element('strong','',doc.title));
        if(typeof doc.version==='string'&&doc.version.trim())info.append(element('small','','Version: '+doc.version));
        row.append(info);
        const actions=element('div','workflow-links');actions.append(link('Open PDF ↗',doc.file),link('Download ↓',doc.file,name));row.append(actions);section.append(row);
      }
      if(demo){
        const row=element('div','workflow-document workflow-local'),info=element('div','workflow-document-info');
        info.append(element('strong','',demo.name),element('small','','Local demo • not shared'));
        row.append(element('span','workflow-file-icon','PDF'),info);
        const actions=element('div','workflow-links');actions.append(link('Open PDF ↗',demo.url),link('Download ↓',demo.url,demo.name));
        const remove=element('button','workflow-link','Remove');remove.type='button';remove.addEventListener('click',()=>{URL.revokeObjectURL(demo.url);local.delete(key);render();});actions.append(remove);row.append(actions);section.append(row);
      }
      list.append(section);
    }
  }
  async function open(){
    catalog={};loaded=false;loadError=false;message.textContent='';input.value='';
    const keys=eligible();module.replaceChildren(...keys.map(key=>{const o=element('option','',categories[key]);o.value=key;return o;}));$('workflow-upload-label').hidden=keys.length===1;
    $('workflow-title').textContent=keys.length===1?categories[keys[0]]+' · Workflow Guidelines':'Workflow Guidelines';
    status.textContent='Open or download the relevant PDF.';
    dialog.querySelector('details').open=false;render();
    if(!dialog.open)dialog.showModal();
    try{
      const response=await fetch('guidelines/catalog.json',{cache:'no-store'});
      if(!response.ok)throw Error('Catalog unavailable');
      const data=await response.json();
      if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid catalog');
      catalog=data;loaded=true;
    }catch{loadError=true;}render();
  }
  button.addEventListener('click',open);
  $('workflow-close').addEventListener('click',()=>dialog.close());
  input.addEventListener('change',async()=>{
    const file=input.files?.[0],key=module.value;input.value='';
    if(!file||!ids.includes(key))return;
    if(!/\.pdf$/i.test(file.name)||file.size>15*1024*1024||file.size<5){message.textContent='Choose a valid PDF no larger than 15 MB.';return;}
    try{
      const head=await file.slice(0,5).text();if(head!=='%PDF-')throw Error('Not a PDF');
      if(local.has(key))URL.revokeObjectURL(local.get(key).url);
      const pdf=new Blob([file],{type:'application/pdf'});
      local.set(key,{name:file.name,url:URL.createObjectURL(pdf)});
      message.textContent='Demo PDF ready to open or download.';render();
    }catch{message.textContent='This file is not a valid PDF.';}
  });
  window.BUUGuidelines={refresh(p){page=p;$('workflow-toolbar').hidden=!(ids.includes(p)||p==='home'||p==='stats');}};
})();
