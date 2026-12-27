const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const S=require('../app/src/main/assets/shadow-engine.js');
const out=path.resolve(__dirname,'../outputs/Shadow-2.4');
fs.mkdirSync(out,{recursive:true});
const old={id:'exercise',title:'ออกกำลังกาย',period:'week',time:'',unit:'ครั้ง',goal:2};
const data={habits:[old],tasks:[],events:[],focus:null,rules:{apps:{}}};
const url=pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href;
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},locale:'th-TH'});
    p.setDefaultTimeout(12000);
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('requestfailed',r=>errors.push(r.url()));
    const el=s=>p.locator(s), read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pordee-demo')));
    const load=async s=>{await p.evaluate(s=>localStorage.setItem('pordee-demo',JSON.stringify(s)),s);await p.reload()};
    const tap=(a,id)=>el('[data-act="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]')+':visible').first().click();
    const shot=async name=>{await p.evaluate(()=>document.fonts.ready);
      await p.screenshot({animations:'disabled',path:path.join(out,name+'.png')})};
    await p.goto(url);
    await load(data);assert.equal((await read()).habits[0].title,'ดึงข้อ');
    const edited={...old,goal:4};
    await load({...data,habits:[edited]});assert.deepEqual((await read()).habits,[edited]);
    const logged={...data,events:[{id:'exercise',type:'habit',value:2,at:Date.now(),title:old.title}]};
    await load(logged);assert.deepEqual((await read()),logged);
    await p.evaluate(()=>localStorage.removeItem('pordee-demo'));await p.reload();
    await tap('rpg-start');
    const initial=await read();
    assert.equal(initial.habits.find(h=>h.period==='week').title,'ดึงข้อ');
    console.log('PASS starter / personalized weekly / recorded history');
    await tap('nav-player');await tap('rpg-gear');await tap('rpg-slot','companion');
    const motion=await p.evaluate(()=>{
      const sheet=document.querySelector('.sheet'),preview=sheet.querySelector('.spirit-preview .rank-art'),
        grid=sheet.querySelector('.spirit-grid'),halo=sheet.querySelector('.spirit-light'),top=grid.getBoundingClientRect().top;
      for(let i=0;i<28;i++){
        grid.querySelector('[data-id="'+(i%8-1)+'"]').click();
        if(![preview,sheet,grid,halo].every(n=>n?.isConnected)||Math.abs(top-grid.getBoundingClientRect().top)>0.5)return false;
      }
      return true;
    });
    assert.ok(motion);await tap('rpg-sample',2);await shot('CompanionPreview');await tap('close');
    await tap('nav-quests');await tap('rpg-add');
    await shot('QuestLibrary');
    for(const [width,height] of [[320,650],[360,760],[412,900],[540,820],[844,390],[390,844]]){
      await p.setViewportSize({width,height});
      assert.equal(await el('.quick-list button').count(),18);
      const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('.quick-list button,.quest-categories button,.quest-library,.sheet'))
        .filter(e=>e.clientHeight<40||e.scrollWidth>e.clientWidth+1).map(e=>e.className+' '+e.clientHeight));
      assert.deepEqual(bad,[],'layout at '+width+': '+bad);
    }
    for(const [key,count] of [['strength',8],['cardio',6],['daily',4],['all',18]]){
      await tap('rpg-category',key);
      assert.equal(await el('.quick-list button:visible').count(),count);
      if(key==='cardio')await shot('Cardio');
      if(key==='strength')await shot('Strength');
    }
    await tap('rpg-template',15);await tap('rpg-target',10);
    assert.equal(await el('#new-target').inputValue(),'10');await shot('RunningGoal');
    await tap('rpg-back-library');await tap('rpg-category','strength');
    await tap('rpg-template',17);await tap('rpg-back-library');
    assert.equal(await el('.quick-list button:visible').count(),8);
    assert.ok(await el('.quick-list').evaluate(e=>e.scrollTop>0));
    await tap('close');
    console.log('PASS stable companion / 18 visible cards / 6 layouts / filters / scroll and story goals');
    assert.equal(new Set(S.catalog.map(t=>t.tile)).size,18);
    for(const [i,t] of S.catalog.entries()){
      assert.equal(S.genre({title:t.title}),t.stat,t.title);
      assert.equal(S.picture({title:t.title}),t.tile,t.title);
      await tap('rpg-add');await tap('rpg-template',i);
      if(initial.habits.some(x=>x.title===t.title&&x.period==='day')){
        await tap('close');continue;
      }
      if(i===6){await p.check('#as-main');await shot('PullupGoal')}
      await tap('rpg-create-template');
      const x=(await read()).habits.at(-1);
      assert.deepEqual([x.title,x.goal,x.unit],[t.title,t.target,t.unit]);
    }
    await p.reload();await shot('DailyTraining');
    const habits=(await read()).habits.filter(x=>x.period==='day');
    assert.equal(habits.length,18);
    const pull=habits.find(x=>x.title==='ดึงข้อ'),run=habits.find(x=>x.title==='วิ่ง');
    await tap('rpg-add');await tap('rpg-template',6);await tap('close');
    assert.equal((await read()).habits.length,19);
    const hero=await el('.r-hero').elementHandle();
    await tap('habit-plus',pull.id);await tap('preset-amount',1);await tap('save-amount');
    assert.equal(await hero.evaluate(e=>e.isConnected),true);
    await tap('habit-plus',run.id);await el('#amount-unit').evaluate(e=>{e.value='1';e.dispatchEvent(new Event('change',{bubbles:true}))});
    await tap('preset-amount',500);await tap('save-amount');
    assert.equal((await read()).events.at(-1).value,0.5);
    await tap('rpg-item',run.id);await tap('rpg-adjust');await tap('rpg-target',10);await tap('rpg-apply-goal');
    assert.equal((await read()).realm.plan.goals[run.id],10);
    await tap('nav-today');await tap('nav-journal');await tap('nav-rules');await tap('nav-quests');
    assert.deepEqual(errors,[]);
    console.log('PASS all poses / stats / daily vs weekly / no duplicate / manual amount / m to km / today target / navigation');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
