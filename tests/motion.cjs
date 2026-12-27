// Same-device micro-benchmark. Includes synchronous handlers plus forced layout,
// excludes compositing and display timing. Only node identity is asserted.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
try{const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,locale:"th-TH"});
p.setDefaultTimeout(12000);
p.on('pageerror',e=>console.log(e.stack));
p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
const click=act=>p.locator('[data-act="'+act+'"]:visible').first().click();
await p.goto(pathToFileURL(path.resolve(process.argv[2]||'app/src/main/assets/index.html')).href);
await click('rpg-start');await p.waitForTimeout(500);await click('nav-player');await click('rpg-gear');
const result=await p.evaluate(async()=>{
const query=s=>document.querySelector(s), tap=(name,id)=>query('[data-act="'+name+'"]'+(id==null?'':'[data-id="'+id+'"]')).click(), frame=()=>new Promise(r=>requestAnimationFrame(r)),logs={};
tap('rpg-slot','companion');
async function run(type,fn,selector){
const times=[],same=[],anim=[],tops=[];
for(let i=0;i<12;i++){
await frame();await frame();
const before=query(selector),start=performance.now();
fn(i);const top=query('.sheet')?.getBoundingClientRect().top;document.body.offsetHeight;
times.push(+(performance.now()-start).toFixed(2));same.push(before===query(selector));
if(top!=null)tops.push(top);
anim.push(document.getAnimations().filter(x=>x.animationName==='sheet-in').length);
}
const sorted=times.slice().sort((a,b)=>a-b);
logs[type]={median:(sorted[5]+sorted[6])/2,same:same.filter(Boolean).length,starts:anim.filter(Boolean).length,shift:tops.length?Math.max(...tops)-Math.min(...tops):0,times};
}
await run('companion',i=>tap('rpg-sample',[1,0,3,2][i%4]),'.spirit-preview .rank-art');
tap('close');tap('nav-quests');
await run('library',()=>{if(query('.sheet'))tap('close');tap('rpg-add')},'.r-hero');
tap('close');
const id=query('.mission:not(.main-mission) [data-act="habit-plus"]').dataset.id;
await run('log',i=>{tap('habit-plus',id);query('#habit-amount').value='0.1';tap('save-amount')},'.r-hero');
return logs
});console.log(JSON.stringify(result));
if(!process.argv[2]){
  const assert=require('node:assert/strict');
  assert.equal(result.companion.same,12);
  assert.equal(result.companion.starts,0);
  assert.equal(result.log.same,12);
  assert.equal(result.library.starts,0);
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
