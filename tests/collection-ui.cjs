// Covers the self-contained browser demo, including real archived combat from sample.js.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try{
    const errors=[];
    const p=await browser.newPage({viewport:{width:390,height:888},offline:true,locale:'th-TH'});
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>errors.push(e.stack));
    const out=path.resolve(__dirname,'../outputs'),dir=path.join(out,'Shadow-2.4');
    fs.mkdirSync(dir,{recursive:true});
    await p.goto(pathToFileURL(process.argv[2]||path.join(out,'LockIn-Preview-2.4.html')).href);
    // Avoid resolving the multi-megabyte srcdoc attribute on every action.
    // A full page reload replaces the frame, so resolve it on demand.
    const el=s=>p.mainFrame().childFrames()[0].locator(s);
    const act=(a,id)=>el('[data-act="rpg-'+a+'"]'+(id==null?'':'[data-id="'+id+'"]')+':visible').first().click();
    const nav=tab=>el('.tabbar [data-tab="'+tab+'"]').click();
    const close=()=>el('[data-act=close]:visible').click();
    const select=async (scene,target=scene)=>{
      await p.locator('#menu').click();
      await p.locator('button[data-scene="'+scene+'"]').click();
      await el('.tier-'+target).waitFor();
    };
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(document.getElementById('phone').contentWindow.previewKey)));
    const fits=async()=>{
      const overflow=await el('body').evaluate(body=>Array.from(body.querySelectorAll('#page,.r-popup,.sheet,.spirit-grid,.spirit-shortcuts,.battle-entry,.spirit-tag,.battle-log,.battle-stats'))
        .filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className));
      assert.deepEqual(overflow,[]);
    };
    const shot=async name=>{
      await fits();
      await p.locator('#phone').screenshot({animations:'disabled',path:path.join(dir,name+'.png')});
    };
    await el('.tier-B').waitFor();
    await act('partner');assert.match(await el('.r-popup').innerText(),/อีก 5 นาที/);await close();
    await nav('player');await shot('Player');
    const initial=(await read()).realm;
    await act('gear');await act('sample',5);
    assert.equal(await el('[data-act=rpg-equip]').isDisabled(),true);
    await close();assert.deepEqual((await read()).realm.outfit,initial.outfit);
    await act('gear');await act('sample',2);await act('slot','frame');await act('sample',1);
    await act('slot','companion');await act('sample',3);await shot('Companions');await act('equip');
    assert.deepEqual((await read()).realm.outfit,{aura:2,frame:1,companion:3});
    await p.reload();await el('.tier-B').waitFor();
    assert.deepEqual((await read()).realm.outfit,{aura:2,frame:1,companion:3});
    assert.equal((await read()).realm.xp,initial.xp);

    await nav('player');await act('reports');await shot('History');
    await act('report','won-0');
    assert.match(await el('.battle-log').innerText(),/−80 HP/);
    await shot('Report');
    await act('try-set');await act('equip');
    assert.deepEqual((await read()).realm.outfit,{aura:1,frame:1,companion:1});
    await act('reports');await el('[data-id^="week-"]').first().click();await shot('Weekly');
    await close();
    await p.setViewportSize({width:320,height:650});
    await act('gear');await fits();await act('slot','frame');await fits();await close();
    await act('reports');await act('report','won-1');await fits();await close();
    await p.setViewportSize({width:390,height:888});
    await select('final','A');await act('trial');await act('report','active');
    assert.equal(await el('.battle-log li').count(),5);await close();await act('trial');
    await el('.final-options label').last().click();await act('pick');await act('claim');
    await act('report','won-4');assert.equal(await el('.battle-log li').count(),5);
    assert.match(await el('.battle-stats').innerText(),/−500/);
    await shot('King');await act('try-set');await act('slot','aura');await shot('Aura');await act('equip');
    assert.deepEqual((await read()).realm.outfit,{aura:5,frame:5,companion:5});
    await select('E');await nav('player');await act('gear');
    for(const k of ['aura','frame','companion']){await act('slot',k);await act('sample',-1)}
    await act('equip');await nav('quests');assert.equal(await el('.spirit-friend,.spirit-border,.spirit-light').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS companion / lock / mix / persist / archive / weekly / last HP / victory / equip set / hide / mobile');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
