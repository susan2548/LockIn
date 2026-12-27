// Run against the actual offline UI. No external services or phone are needed.
'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href;
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try {
    const page=await browser.newPage({offline:true,locale:'th-TH',timezoneId:'Asia/Bangkok',
      viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const tap=(a,id)=>page.locator('[data-act="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]')+':visible').first().tap();
    const time=async(id,t)=>{
      await tap('pick-time',id);
      if(!t)return tap('clear-time');
      await tap('preset-time',t);await tap('apply-time');
    };
    await page.goto(url);
    await tap('rpg-preset',1);await tap('rpg-start');
    const seed=await read();
    await tap('nav-today');await tap('settings');
    await time('quiet-start','21:00');await time('quiet-end','21:00');await tap('save-settings');
    const invalid=await page.locator('#form-error').isVisible();
    console.log('Equal start/end blocked:', invalid, 'Stored quiet start:', (await read()).rules.quietStart);
    if(invalid){
      assert.match(await page.locator('#form-error').innerText(),/ต่างกัน/);
      assert.equal((await read()).rules.quietStart,'');
    }else await tap('settings');
    await time('quiet-end','07:00');await tap('save-settings');await page.reload();
    const {rules}=await read();
    assert.deepEqual([rules.quietStart,rules.quietEnd],['21:00','07:00']);
    await tap('nav-today');await tap('settings');
    await time('quiet-start','');await time('quiet-end','');await tap('save-settings');
    assert.equal((await read()).rules.quietEnd,'');
    const custom=seed.habits.find(x=>x.id===seed.realm.main);
    custom.unit='เซต';custom.goal=3;
    seed.habits=seed.habits.filter(h=>h.title!=='อ่านหนังสือ');
    seed.habits.push({id:'pages',title:'อ่านหนังสือ',period:'day',goal:12,unit:'หน้า',time:''});
    delete seed.realm;
    await page.evaluate(s=>localStorage.setItem('pordee-demo',JSON.stringify(s)),seed);
    await page.reload();await tap('rpg-preset',1);await tap('rpg-start');
    const s=await read(),main=s.habits.find(x=>x.id===s.realm.main);
    console.log('Preset push-up quest:',main.title,main.goal,main.unit);
    assert.deepEqual([main.title,main.goal,main.unit],['วิดพื้น',10,'ครั้ง']);
    assert.equal(s.habits.find(x=>x.id===custom.id).unit,'เซต');
    await tap('rpg-add');await tap('rpg-template',0);
    assert.equal(await page.inputValue('#new-target'),'15');
    await tap('rpg-create-template');
    await page.reload();
    const books=(await read()).habits.filter(x=>x.title==='อ่านหนังสือ');
    assert.deepEqual(books.map(x=>x.unit),['หน้า','นาที']);
    await tap('rpg-add');await tap('rpg-template',0);
    assert.equal(await page.locator('#new-target').count(),0);
    assert.match(await page.locator('.r-popup').innerText(),/15 นาที/);
    assert(invalid,'Equal quiet hours were silently disabled');
    assert.deepEqual(errors,[]);
    console.log('PASS quiet hours overnight / clearing / unit-safe onboarding and library / persistence');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
