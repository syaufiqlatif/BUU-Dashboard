const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
const server=http.createServer((req,res)=>{
  const file=path.join(__dirname,new URL(req.url,'http://localhost').pathname==='/'?'index.html':new URL(req.url,'http://localhost').pathname);
  const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
  if(!file.startsWith(__dirname+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':type});res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:'+server.address().port);
for(const [key,name] of Object.entries({agreement:'Agreements',litigation:'Litigation',amendment:'Law Reform',opinion:'Legal Opinions',kpi:'MyIPO KPI'})){
await p.locator('nav [data-page="'+key+'"]').click();
await p.locator('#workflow-button').click();
await p.locator('#workflow-list .workflow-empty').filter({hasText:'No guideline uploaded yet.'}).waitFor();
assert.equal(await p.locator('#workflow-list h3').allTextContents().then(x=>x.join()),name);
await p.locator('#workflow-close').click();
}
await p.locator('nav [data-page="home"]').click();
await p.locator('#workflow-button').click();
assert.equal(await p.locator('#workflow-list h3').count(),5);
await p.locator('#workflow-dialog details summary').click();
await p.locator('#workflow-module').selectOption('agreement');
await p.locator('#workflow-file').setInputFiles({name:'demo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
await p.locator('.workflow-local').waitFor();
assert.equal(await p.locator('.workflow-local a').count(),2);
assert.match(await p.locator('.workflow-local a').first().getAttribute('href'),/^blob:/);
await p.locator('.workflow-local button').click();
assert.equal(await p.locator('.workflow-local').count(),0);
await p.locator('#workflow-close').click();
await p.route('**/guidelines/catalog.json',route=>route.fulfill({json:{agreement:[{title:'Published example',file:'guidelines/agreement.pdf'},{title:'Unsafe path',file:'javascript:alert(1)'}]}}));
await p.locator('nav [data-page="agreement"]').click();
await p.locator('#workflow-button').click();
await p.getByText('Published example',{exact:true}).waitFor();
assert.equal(await p.locator('.workflow-document').count(),1);
assert.equal(await p.getByRole('link',{name:'Open PDF ↗'}).getAttribute('href'),'guidelines/agreement.pdf');
assert.equal(await p.getByRole('link',{name:'Download ↓'}).getAttribute('download'),'agreement.pdf');
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
assert.deepEqual(errors,[]);
console.log('Workflow guideline tests passed.');
}finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
