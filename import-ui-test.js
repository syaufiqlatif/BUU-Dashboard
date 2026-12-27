// Exercises the actual import event handlers with a simulated browser storage and
// DOM. Does not replace a real browser smoke test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),E=require('./engine');
const source=fs.readFileSync(require.resolve('./app.js'),'utf8');
const save=source.slice(source.indexOf('function save('),source.indexOf('function target('));
const handlers=source.slice(source.indexOf('let importCheck=0;'),source.indexOf("for(let id of ['clear-demo'"));
const original=E.demo();const nodes=new Map();
for(const id of ['#files','#paste','#preview','#import-review','#period','#asof']){
 const node={value:'',files:[],textContent:'',innerHTML:'',handlers:{},addEventListener(type,cb){this.handlers[type]=cb;}};
 nodes.set(id,node);
}
let stored=null,fail=false;
const context={E,M:E.modules,key:'test',data:original,settings:{},reportYear:'2027',dateMode:'preview',importRows:null,
 $:id=>nodes.get(id),localStorage:{getItem:()=>stored,setItem:(k,v)=>{if(fail)throw Error('Storage quota');stored=v;}},
 esc:v=>String(v),toast:()=>{},refreshOpts:()=>{},render:()=>{}};
vm.createContext(context);vm.runInContext(save+'\n'+handlers,context);
const paste=nodes.get('#paste'),preview=nodes.get('#preview'),output=nodes.get('#import-review');
const confirm=()=>output.onclick({target:{id:'confirm-import'}});
const newRecord=E.normalize({...original[0],reference:'DEMO-UI-IMPORT'});
(async()=>{
 paste.value=JSON.stringify([newRecord]);await preview.onclick();
 assert.match(output.innerHTML,/1 new/);
 paste.value=JSON.stringify([original[0]]);paste.handlers.input();confirm();
 assert.equal(context.data.length,original.length);
 assert.match(output.textContent,/Input changed/);
 paste.value=JSON.stringify([newRecord]);await preview.onclick();
 fail=true;confirm();assert.match(output.innerHTML,/Import not saved/);assert.equal(context.data.length,original.length);
 fail=false;await preview.onclick();stored='changed elsewhere';confirm();assert.match(output.innerHTML,/changed after the preview/);assert.equal(context.data.length,original.length);
 await preview.onclick();confirm();assert.equal(context.data.length,original.length+1);assert.match(output.textContent,/1 records saved locally/);
 assert.equal(JSON.parse(stored).data.length,original.length+1);
 console.log('10 import handler checks passed (stale preview, failed storage, concurrent changes, successful save).');
})().catch(e=>{console.error(e);process.exitCode=1;});
