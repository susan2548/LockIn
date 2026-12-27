'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs');
const S=require('../app/src/main/assets/shadow-engine.js');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{
    const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,locale:'th-TH',
      timezoneId:'Asia/Bangkok',viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    p.setDefaultTimeout(12000);
    p.on('pageerror',e=>errors.push(e.message));
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const tap=a=>p.locator('[data-act="'+a+'"]:visible').first().tap();
    const go=a=>tap('rpg-plus-'+a);
    const shot=async name=>{
      await p.evaluate(()=>document.fonts.ready);
      const bad=await p.evaluate(()=>[...document.querySelectorAll('.sheet,.r-popup,.sx-draws,.sx-loot,.sx-loot button,.sx-victory,.sx-totals')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className));
      assert.deepEqual(bad,[]);
      if(process.env.CARD_SHOTS){
        fs.mkdirSync(process.env.CARD_SHOTS,{recursive:true});
        await p.screenshot({path:path.join(process.env.CARD_SHOTS,name+'.png'),animations:'disabled'});
      }
    };
    await p.goto(pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href);
    await tap('rpg-preset');await tap('rpg-start');
    await go('cards');
    assert.equal(await p.locator('[data-act*="plus-draw"]').count(),0);
    const s=await read();
    const pending=Array.from({length:13},(_,i)=>({type:'main',date:S.shift(s.realm.date,i-16)}));
    pending[3]={type:'boss',id:11,date:pending[3].date};
    pending[9]={type:'boss',id:11,date:pending[9].date};
    pending.push({type:'boss',id:10,date:S.shift(s.realm.date,-1)});
    s.realm.deck={pending,owned:{},dust:0,frames:[],rank:0};
    await p.evaluate(data=>localStorage.setItem('pordee-demo',JSON.stringify(data)),s);
    await p.reload();await go('cards');await shot('card-queue');
    assert.match(await p.locator('.sx-victory').innerText(),/ราชาสุริยคราส/);
    await go('draw-boss');await shot('king-prize');
    const afterBoss=(await read()).realm.deck;
    assert.equal(afterBoss.owned[10],1);
    assert.deepEqual(afterBoss.pending,pending.slice(0,-1));
    await p.setViewportSize({width:320,height:640});
    await p.reload();await go('cards');await shot('card-small');
    assert.match(await p.locator('.sx-victory').innerText(),/มังกรเหมันต์/);
    await go('draw-batch');await shot('draw-small');
    const d=(await read()).realm.deck;
    const fresh=Object.keys(d.owned).length-1;
    assert.equal(d.pending.length,3);
    assert.equal(d.owned[11],2);
    assert.equal(d.dust,10-fresh+2);
    const totals=await p.locator('.sx-totals').textContent();
    assert(totals.includes('ใหม่ '+fresh+' ใบ')&&totals.includes('ซ้ำ '+(10-fresh)+' ใบ')&&totals.includes('+'+d.dust+' ผลึกการ์ด'));
    assert.equal(await p.locator('.sx-loot button').count(),fresh);
    await go('pack-detail');await go('pack');
    assert.deepEqual((await read()).realm.deck,d);
    assert.equal(await p.locator('.sx-totals').textContent(),totals);
    assert.match(await p.locator('[data-act=rpg-plus-draw-batch]').innerText(),/3 ใบ/);
    await go('draw-batch');await p.locator('#modal [data-act=rpg-plus-cards]').tap();
    assert.equal(await p.locator('[data-act*="plus-draw"]').count(),0);
    await go('shop');await shot('shop-small');
    assert.match(await p.locator('.r-popup').innerText(),/ไม่ใช้ผลึกเงา/);
    await p.reload();
    const saved=await read();
    assert.equal(saved.realm.deck.pending.length,0);
    assert.equal(Object.values(saved.realm.deck.owned).reduce((a,n)=>a+n,0),14);
    assert.equal(saved.realm.xp,s.realm.xp);
    assert.equal(saved.realm.rank,s.realm.rank);
    assert.deepEqual(errors,[]);
    console.log('PASS empty deck / rank boss first / 10+3 / duplicate dust / summary navigation / persistence / 320px');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
