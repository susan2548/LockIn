// Smoke test the actual self-contained deliverable, including saved sessions.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined});
  try {
    const p=await browser.newPage({viewport:{width:1170,height:925},offline:true,locale:'th-TH'});
    const errors=[];
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.stack));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    const out=path.resolve(__dirname,'../outputs');
    const dir=path.join(out,process.argv[3]||'Shadow');
    fs.mkdirSync(dir,{recursive:true});
    await p.goto(pathToFileURL(path.join(out,process.argv[2]||'LockIn-Preview.html')).href);
    // The viewer only navigates this frame. Skip serializing its large srcdoc per action.
    const f=p.mainFrame().childFrames()[0];
    const screen=async n=>p.screenshot({animations:"disabled",path:path.join(dir,n+'.png')});
    const change=async r=>{
      await p.locator('button[data-scene="'+r+'"]').click();
      await f.locator(r==='new'?'.setup':r==='final'?'.r-trial-bar':'.tier-'+r).waitFor();
    };
    await f.locator('.tier-B').waitFor();await screen('Desktop');
    for(const r of ['E','D','C','B','A','S','final','new']){
      await change(r);
      if(r==='final'){
        await f.locator('.r-trial-bar').click();
        assert.equal(await f.locator('.final-options label').count(),3);
        await f.locator('.final-options label').last().click();
        await f.locator('[data-act="rpg-pick"]').click();
        await f.locator('[data-act="rpg-claim"]').click();
        await f.locator('.rank-reveal').waitFor();
      }
    }
    await change('B');
    await p.setViewportSize({width:390,height:844});
    await screen('Quest-B');
    await p.locator('#menu').click();
    await change('S');
    await f.locator('.tabbar [data-tab=player]').click();
    await screen('Character-S');
    await p.locator('#menu').click();await p.locator('button[data-scene="final"]').click();
    await f.locator('.r-hero.tier-S').waitFor();
    p.once('dialog',dlg=>dlg.accept());
    await p.locator('#menu').click();await p.locator('#reset').click();
    await f.locator('.r-trial-bar').waitFor();
    assert.deepEqual(errors,[]);
    assert.equal(await p.evaluate(()=>localStorage.getItem('pordee-demo')),null);
    console.log('PASS offline viewer / 6 ranks / start / promotion / separate storage / reset');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
