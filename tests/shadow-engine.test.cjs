'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../app/src/main/assets/shadow-engine.js');
const monday='2026-12-21', all=[1,2,3,4,5,6,7],work=[1,2,3,4,5];
const date=i=>S.shift(monday,i);
function sample(days=all,rank=0) {
  const realm=S.create("เงา","read",days,monday);
  realm.rank=rank;
  return {realm,events:[],tasks:[],habits:[
    {id:'read',title:'อ่าน',period:'day',unit:'นาที',goal:15},
    {id:'glass',title:'ดื่มน้ำ',period:'day',unit:'แก้ว',goal:6},
    {id:'run',title:'วิ่ง',period:'week',unit:'กม.',goal:5}
  ]};
}
function at(x,n){return S.sync(x,date(n))}
function hit(x,n,value=15,id='read',type='habit'){
  x.events.push({type,day:date(n),at:Date.parse(date(n)+'T09:00:00'),value,id});
  return at(x,n);
}
function fight(rank=0,days=all,hp=S.bosses[rank].hp) {
  const x=sample(days,rank);
  x.realm.trial={stage:'fight',hp,used:0,id:'probe',start:monday};
  return x;
}
test('calendar crosses year, leap day, Monday and Sunday',()=>{
  assert.equal(S.shift('2024-02-28',1),'2024-02-29');
  assert.equal(S.shift('2026-12-31',1),'2027-01-01');
  assert.equal(S.week('2027-01-03'),'2026-12-28');
  assert.equal(S.weekday(date(6)),7);
  assert.equal(S.diff(monday,date(128)),128);
  assert.equal(S.nextQuest(sample([1]).realm,monday),date(7));
});
test('existing installations do not create a game before consent',()=>{
  assert.equal(S.sync({events:[]},monday),null);
  const x=sample();
  assert.deepEqual(at(x,0).now.items.map(q=>q.id),['read','glass']);
  x.habits=[];
  assert.equal(at(x,1).now.eligible,false);
});
test('fractions, units and corrections recompute one receipt',()=>{
  const x=sample();
  hit(x,0,14.5);
  x.events.push({day:monday,type:'habit',id:'read',unit:'หน้า',value:2});
  assert.equal(at(x,0).xp,0);
  hit(x,0,0.5);
  assert.equal(at(x,0).xp,20);
  x.events.at(-1).value=0.3;
  assert.equal(at(x,0).xp,0);
  hit(x,0,1);
  for(let i=0;i<40;i++)assert.equal(at(x,0).xp,20);
  assert.deepEqual(at(x,1).stats,[1,0,0,0,0,0]);
  assert.equal(at(x,2).xp,20);
});
test('focus adds minutes exactly once in the engine and the journal view',()=>{
  const x=sample();
  hit(x,0,300,'read','focus');
  hit(x,0,599.999,'read','focus');
  assert.equal(at(x,0).now.hit,false);
  hit(x,0,0.001,'read','focus');
  const events=S.withMinutes(x);
  assert.equal(x.events.length,3);
  assert.equal(at(events,0).now.primary.amount,15);
  assert.equal(at(x,0).xp,20);
  assert.equal(x.realm.gate,null);
  assert.equal(at(x,1).g.gate.minutes,15);
  assert.equal(hit(x,1,10).g.gate.minutes,5);
});
test('completed task earns only once even if reopened tomorrow',()=>{
  const x=sample();
  const t={id:'t',title:'งาน',date:date(1),done:false};
  x.tasks.push(t);
  assert.equal(at(x,0).now.total,2);
  assert.equal(at(x,1).now.total,3);
  t.done=true;
  assert.equal(hit(x,1,1,'t','task').xp,10);
  at(x,2);x.events=[];
  t.done=false;at(x,2);t.done=true;
  assert.equal(hit(x,2,1,'t','task').xp,10);
});
test('deleting a done habit keeps the receipt and never changes the completed main',()=>{
  const x=sample();
  hit(x,0);
  x.habits.shift();
  assert.equal(at(x,0).now.primary.id,'read');
  assert.equal(at(x,0).xp,20);
  assert.equal(at(x,1).now.primary.id,'glass');
});
test('today-only goal and optional hide expire on the next calendar day',()=>{
  const x=sample();at(x,0);x.realm.plan.goals.read=5;x.realm.plan.hidden.push('glass');
  const r=hit(x,0,5);
  assert.equal(r.now.total,1);assert.equal(r.now.hit,true);
  assert.equal(at(x,1).now.primary.goal,15);
  assert.equal(at(x,1).now.total,2);
});
test('quest awards XP once while damaging both bosses, week bonus closes once',()=>{
  const x=fight(4);
  for(let i=0;i<5;i++)hit(x,i);
  const r=at(x,4);
  assert.deepEqual([r.week.won,r.trial.stage,r.xp,r.streak],[true,'final',140,5]);
  for(let i=0;i<9;i++) assert.equal(at(x,4).xp,140);
  assert.equal(at(x,6).xp,140);
  assert.deepEqual(x.realm.wins,[monday]);
  assert.equal(at(x,7).week.won,false);
});
test('only remaining scheduled days count in a partial week',()=>{
  const x=sample();x.realm.date=date(6);
  assert.equal(at(x,6).week.max,1);
  assert.equal(hit(x,6).xp,60);
  assert.equal(at(x,7).week.max,5);
});
test('no boss can be entered before meeting both criteria, accepting does not reuse damage',()=>{
  const x=sample();
  assert.equal(S.newTrial(x.realm,at(x,0).now),false);
  x.realm.xp=200;hit(x,0);
  assert.equal(S.newTrial(x.realm,at(x,0).now),false);
  hit(x,1);
  assert.equal(S.newTrial(x.realm,at(x,1).now),true);
  assert.equal(at(x,1).trial.hp,180);
  assert.equal(S.newTrial(x.realm,at(x,1).now),false);
  assert.equal(hit(x,2).trial.hp,80);
  assert.equal(at(x,3).trial.hp,80);
  assert.equal(at(x,4).trial.hp,90);
});
test('weekend rest pauses streak, healing and the seven-day deadline',()=>{
  const x=fight(4,work);
  hit(x,4);
  const r=at(x,7);
  assert.equal(r.streak,1);
  assert.equal(r.trial.used,5);
  assert.equal(r.trial.hp,400);
  assert.equal(at(x,8).streak,0);
  assert.equal(at(x,9).trial.stage,'lost');
});
test('last-day damage wins before timeout, a miss allows immediate retry at full 500 HP',()=>{
  const x=fight(4);
  x.realm.trial.used=6;x.realm.trial.hp=100;
  const y=structuredClone(x);
  assert.equal(hit(x,0).trial.stage,'final');
  const lost=at(y,1);
  assert.equal(lost.trial.stage,'lost');
  assert.equal(S.newTrial(y.realm,lost.now),true);
  assert.equal(at(y,1).trial.hp,500);
  assert.equal(y.realm.rank,4);
});
test('Friday unlock persists 3 choices and can be claimed through Monday only',()=>{
  const x=fight(4,work);for(let d=0;d<5;d++)hit(x,d);
  const t=at(x,4).trial;
  assert.equal(t.due,date(7));assert.equal(t.choices.length,3);
  const y=JSON.parse(JSON.stringify(x));
  const r=at(y,7);
  assert.deepEqual(r.trial.choices,t.choices);
  assert.equal(S.finish(y.realm,r.index),false);
  y.realm.trial.pick=0;
  assert.equal(S.finish(y.realm,r.index,' '),false);
  assert.ok(S.finish(y.realm,r.index,'ได้ฝึกอ่าน'));
  assert.equal(S.finish(y.realm,r.index,'ซ้ำ'),false);
  assert.equal(y.realm.rank,5);
  assert.equal(S.newTrial(y.realm,r.now),false);
  assert.equal(at(x,8).trial.stage,'lost');
});
test('extra timer only accepts events linked to this specific trial',()=>{
  const x=fight(2,all,100);
  const t=hit(x,0).trial;t.pick=1;
  hit(x,0,580,'read','focus');hit(x,0,299,'probe','focus');
  assert.equal(S.finish(x.realm,at(x,0).index),false);
  assert.equal(S.finish(x.realm,hit(x,1,1,'probe','focus').index),true);
  assert.equal(x.realm.rank,3);
});

test('normal 66 calendar days exclude rest from percentage, permanent progress is preserved',()=>{
  const x=sample(work,3);
  S.beginChallenge(x.realm,'normal',at(x,0).now);
  assert.equal(S.beginChallenge(x.realm,'hard',at(x,0).now),false);
  for(let n=0;n<66;n++)if(n%7<4)hit(x,n);
  const r=at(x,66),c=x.realm.history[0];
  assert.equal(c.planned,48);
  assert.equal(c.hits,39);
  assert.equal(c.percent,81);
  assert.equal(c.badge,'ขนนกคราม');
  assert.equal(r.g.challenge,null);
  assert.equal(r.g.rank,3);
  assert.equal(r.xp,39*20+9*40);
  assert.ok(S.beginChallenge(x.realm,'hard',r.now));
});
test('Hardcore pauses on rest and only resets the challenge on missing a scheduled day',()=>{
  const x=sample([1],4);
  S.beginChallenge(x.realm,'hard',at(x,0).now);
  hit(x,0);
  assert.equal(at(x,7).g.challenge.age,1);
  const r=at(x,8);
  assert.deepEqual([r.g.challenge.age,r.g.challenge.attempt,r.g.rank,r.xp],[0,2,4,60]);
  for(let n=14;n<=469;n+=7)hit(x,n);
  at(x,470);
  assert.equal(x.realm.history[0].hits,66);
  assert.equal(x.realm.history[0].badge,'มงกุฎนิรันดร์');
});
test('whole campaign from E to S, real XP gates, no admin shortcuts',()=>{
  let x=sample();
  for(let n=0;n<180 && x.realm.rank<5;n++){
    const r=at(x,n);
    if(!r.trial) S.newTrial(x.realm,r.now);
    hit(x,n,6,'glass');
    const v=hit(x,n);
    if(v.trial?.stage==='final'){
      x.realm.trial.pick=2;
      assert.equal(S.finish(x.realm,v.index),true);
    }
    x=structuredClone(x);
  }
  assert.equal(x.realm.rank,5);
  assert.deepEqual(x.realm.levels.map(x=>x.boss),S.bosses.map(x=>x.name));
});
test('catch-up is identical to foreground visits including rest and the end of a challenge',()=>{
  const x=fight(3,work);S.beginChallenge(x.realm,'normal',at(x,0).now);
  const y=structuredClone(x);
  for(let i=0;i<90;i++){
    if((i%4)===0)hit(x,i);
    at(x,i);
  }
  y.events=structuredClone(x.events);
  at(y,89);
  assert.deepEqual(x.realm,y.realm);
});
test('last usable attack that leaves HP allows a same-day full reset without double damage',()=>{
  const x=fight(4);
  x.realm.trial.used=6;x.realm.trial.hp=200;
  const lost=hit(x,0);
  assert.equal(lost.trial.stage,'lost');
  assert.equal(S.newTrial(x.realm,lost.now),true);
  assert.deepEqual([at(x,0).trial.hp,x.realm.trial.start],[500,date(1)]);
  assert.equal(hit(x,1).trial.hp,400);
});
test('all completed daily quests produce exactly one permanent collectible and no rest-day rewards',()=>{
  const x=sample([1,3]);
  for(const d of [0,1]){hit(x,d);hit(x,d,6,'glass');for(let i=0;i<3;i++)at(x,d)}
  hit(x,2);
  at(x,3);
  assert.deepEqual(x.realm.medals,[{d:monday,art:0,rank:0}]);
});
test('A final quest can carry over New Year across a week of scheduled rest',()=>{
  const x=fight(0,[4],100);x.realm.trial.start=date(10);
  const v=hit(x,10);
  assert.equal(v.trial.due,'2027-01-07');
  assert.equal(at(x,17).trial.stage,'final');
  assert.equal(at(x,18).trial.stage,'lost');
});
test('the same activity genus supplies distinct final options for all six goals',()=>{
  for(const [i,title] of ['อ่าน','วิดพื้น','ดื่มน้ำ','โฟกัส','สมาธิ','วิ่ง'].entries()){
    const x=fight(0,all,100);
    x.habits[0].title=title;
    const r=hit(x,0);
    assert.equal(r.now.primary.art,i);
    assert.equal(new Set(r.trial.choices.map(o=>o.type)).size,3);
    assert.ok(r.trial.choices.every(o=>o.text.length>4));
  }
});
test('large offline gap keeps ranks, ends the normal challenge and resolves a timed boss',()=>{
  const x=fight(4);
  S.beginChallenge(x.realm,'normal',at(x,0).now);
  hit(x,0);const y=at(x,1095);
  assert.equal(y.trial.stage,'lost');
  assert.equal(y.g.history.length,1);
  assert.equal(y.g.rank,4);
  assert.equal(y.streak,0);
  assert.equal(y.xp,20);
});
test('a running timer that crosses midnight counts yesterday before it is sealed',()=>{
  const x=sample();
  const start=new Date(monday+'T23:45:00').getTime();
  x.focus={taskId:'read',start,end:start+20*60000};
  at(x,0);
  assert.equal(at(x,1).xp,20);
  x.focus.recorded=true;
  hit(x,0,900,'read','focus');
  const today=hit(x,1,300,'read','focus');
  assert.equal(today.now.primary.amount,5);
  assert.deepEqual([today.xp,today.streak],[20,1]);
  assert.equal(x.realm.logs.length,1);
});
test('a correction retracts an unclaimed unlock, and finishing again keeps the selected quest',()=>{
  const x=fight(2,all,70);
  const t=hit(x,0).trial;t.pick=2;
  x.events[0].value=10;
  assert.equal(at(x,0).trial.hp,70);
  assert.equal(S.finish(x.realm,at(x,0).index),false);
  const next=hit(x,0,5);
  assert.deepEqual(next.trial.choices,t.choices);
  assert.equal(next.trial.pick,2);
  assert.equal(S.finish(x.realm,next.index),true);
});
test('identical receipts across 4,000 randomized training days, variable schedules and rest',()=>{
  let seed=12;
  const roll=n=>{seed=(seed*48271)%2147483647;return seed%n};
  for(let trial=0;trial<40;trial++){
    const x=sample(all.filter(()=>roll(3)>0));
    if(!x.realm.schedule.length)x.realm.schedule=[2];
    let earned=0;
    for(let n=0;n<100;n++){
      const q=roll(24), w=roll(12);
      hit(x,n,q);hit(x,n,w,'glass');
      earned+=(q>=15?20:0)+(w>=6?10:0);
      const r=at(x,n), replay=at(x,n);
      assert.equal(r.xp,replay.xp);
      assert.equal(r.xp,earned+x.realm.wins.length*40+r.week.bonus);
      assert.ok(r.streak>=0 && r.success>=0 && r.success<=7);
      assert.equal(new Set(x.realm.wins).size,x.realm.wins.length);
    }
  }
});

test('mix equipment from previously unlocked ranks and reject hidden or forged unlocks',()=>{
  const x=sample(all,2),game=at(x,0);
  assert.deepEqual(S.outfit(game),{aura:0,frame:0,companion:0});
  const set={aura:1,frame:-1,companion:2};
  assert.ok(S.equip(game,set));
  for(const id of [3,6,7,-2,1.1,'1',null]){
    assert.equal(S.equip(game,{...set,companion:id}),false);
  }
  const reload=at(JSON.parse(JSON.stringify(x)),0);
  assert.deepEqual(S.outfit(reload),set);
  assert.equal(reload.xp,0);
  assert.equal(reload.g.rank,2);
  assert.equal(reload.trial,null);
});
test('weekly win, equipment, undo and the sealed archive share one reward',()=>{
  const x=sample([1]);const first=hit(x,0);
  assert.equal(S.equip(first,{aura:6,frame:6,companion:6}),true);
  assert.equal(S.weekReport(first,monday).won,true);
  x.events[0].value=1;
  const undone=at(x,0);
  assert.equal(S.hasShadow(undone,6),false);
  assert.equal(S.outfit(undone).aura,0);
  assert.equal(S.weekReport(undone,monday).turns.length,0);
  x.events[0].value=15;
  const next=at(x,7),archive=S.weekReport(next,monday);
  assert.equal(archive.target,1);
  assert.equal(archive.won,true);
  assert.equal(archive.turns.length,1);
  assert.equal(archive.turns[0].title,'อ่าน');
  assert.equal(S.outfit(next).companion,6);
  assert.equal(next.xp,60);
  assert.equal(S.weekReport(next,date(7)).previous.hits,1);
  assert.equal(S.weekReport(next,date(-7)),null);
});
test('actual rank HP includes capped healing, overkill, undo, and exactly one final blow',()=>{
  const x=fight();
  assert.equal(at(x,0).trial.turns?.length||0,0);
  const first=hit(x,1);
  assert.deepEqual(first.trial.turns.map(t=>t.delta),[0,-100]);
  for(let i=0;i<8;i++)assert.equal(at(x,1).trial.turns.length,2);
  const done=hit(x,3);
  assert.deepEqual(done.trial.turns.map(t=>t.delta),[0,-100,10,-90]);
  x.events.at(-1).value=0;
  assert.deepEqual(at(x,3).trial.turns.map(t=>t.hp),[180,80,90]);
  x.events.at(-1).value=15;
  const replay=at(x,3);
  x.realm.trial.pick=2;
  assert.equal(S.finish(x.realm,replay.index),true);
  assert.equal(S.finish(x.realm,replay.index),false);
  x.habits[0].title='เปลี่ยนชื่อภายหลัง';
  const past=at(x,5).g.levels[0].battle;
  assert.deepEqual(past.turns.map(t=>t.delta),[0,-100,10,-90]);
  assert.equal(past.turns[1].title,'อ่าน');
  assert.equal(past.hp,0);
  assert.equal(S.hasShadow(at(x,5),1),true);
});
test('weekly target stops at the victory while training can continue',()=>{
  const x=sample();
  for(let d=0;d<7;d++)hit(x,d);
  const w=S.weekReport(at(x,7),monday);
  assert.deepEqual([w.turns.length,w.hits,w.trained,w.target],[5,7,7,5]);
  delete x.realm.logs[4].victoryTarget;
  assert.equal(S.weekReport(at(x,7),monday).target,null);
});
test('a failed attempt is kept on retry without reusing its attacks or unlocking the king',()=>{
  const x=fight(4);
  hit(x,0);
  const lost=at(x,7);
  assert.equal(lost.trial.stage,'lost');
  assert.equal(S.newTrial(x.realm,lost.now),true);
  const game=at(x,7);
  assert.equal(game.trial.hp,500);
  assert.equal(game.trial.turns.length,0);
  assert.equal(game.g.defeats.length,1);
  assert.equal(game.g.defeats[0].battle.turns.length,7);
  assert.equal(S.hasShadow(game,5),false);
});

test('weekly profile honors rest days, capacity, time and available equipment',()=>{
  for(const goal of ['strength','study','mix','endurance']){
    for(const minutes of [5,10,20,30,45,60]){
      const {week,goals}=S.recommend({goal,minutes,days:work,bar:false,dumbbell:false,push:0,pull:0,social:true});
      assert.equal(week.length,7);
      assert.deepEqual(week.slice(5),[[],[]]);
      assert(!week.flat().some(i=>[1,6,11,12,13,14].includes(i)));
      for(const row of week.slice(0,5)){
        assert.ok(row.length>0&&row.length<=3);
        assert.equal(new Set(row).size,row.length);
        assert.ok(row.reduce((m,i)=>m+(S.catalog[i].unit==='นาที'?goals[i]:0),0)<=minutes);
      }
    }
  }
  const full=S.recommend({goal:'strength',minutes:30,days:all,bar:true,dumbbell:true,push:10,pull:5});
  assert(full.week.flat().includes(6)&&full.week.flat().includes(12));
  assert.equal(full.goals[1],7);
  assert.equal(full.goals[6],4);
});
test('rotating program preserves the settled primary, rest days and unrelated habits',()=>{
  const x=sample();
  hit(x,0);
  const g=x.realm;
  const program={week:[['glass'],['glass'],[],['read'],[],[],[]],managed:['glass','read']};
  assert(S.applyProgram(g,x,program));
  assert.equal(at(x,0).now.primary.id,'read');
  assert.ok(at(x,0).now.hit);
  x.habits.push({id:'squat',period:'day',goal:3,title:'สควอต',unit:'ครั้ง'});
  assert.equal(at(x,1).now.primary.id,'glass');
  assert.deepEqual(at(x,1).now.items.map(i=>i.id),['glass','squat']);
  assert.ok(!at(x,2).now.eligible);
  assert.deepEqual(at(x,2).now.items.map(i=>i.id),['squat']);
  assert.equal(at(x,3).now.primary.id,'read');
  assert.equal(at(x,7).now.primary.id,'glass');
  assert.deepEqual(g.schedule,[1,2,4]);
  assert(!S.applyProgram(g,x,{week:Array(7).fill(['unknown'])}));
});
test('adaptive suggestions require five successful attempts at the same target',()=>{
  const x=sample();
  for(let i=0;i<4;i++)assert.equal(S.adjustment(hit(x,i)),null);
  const game=hit(x,4);
  assert.equal(S.adjustment(game),20);
  x.realm.logs[0].target=10;
  assert.equal(S.adjustment(game),null);
  x.realm.logs[0].target=15;
  x.realm.refusals.read=15;
  assert.equal(S.adjustment(game),null);
});
test('card tickets survive reload and award each daily result and each boss once',()=>{
  const x=sample([1],2);
  hit(x,0);hit(x,0,6,'glass');
  const g=x.realm,deck=g.deck;
  assert.deepEqual(deck.pending.map(t=>t.type).sort(),['boss','boss','boss','clear','main']);
  for(let i=0;i<7;i++)at(x,0);
  assert.equal(deck.pending.length,5);
  const drawn=[];
  while(deck.pending.length)drawn.push(S.drawCard(g,()=>0).id);
  assert.deepEqual(drawn.sort((a,b)=>a-b),[0,0,6,7,11]);
  assert.equal(deck.dust,1);
  assert.equal(S.drawCard(g),null);
  assert.equal(S.buyFrame(g,0),false);
  const y=JSON.parse(JSON.stringify(x));
  at(y,1);assert.equal(y.realm.deck.pending.length,0);
  hit(y,7);hit(y,7,6,'glass');
  assert.equal(y.realm.deck.pending.length,3);
  while(y.realm.deck.pending.length)S.drawCard(y.realm,()=>0);
  assert.equal(y.realm.deck.dust,6);
  assert(S.buyFrame(y.realm,1));
  assert.equal(y.realm.deck.dust,0);
  assert(S.buyFrame(y.realm,1));assert.equal(y.realm.deck.frame,null);
  assert(S.buyFrame(y.realm,1));assert.equal(y.realm.deck.frame,1);
});
test('a same-day correction retracts only unearned tickets, never rank boss tickets',()=>{
  const x=sample([1],2);
  hit(x,0);hit(x,0,6,'glass');
  const d=x.realm.deck, types=()=>d.pending.map(t=>t.id??t.type);
  assert.deepEqual(types(),['main',11,6,7,'clear']);
  x.events[1].value=1;at(x,0);
  assert.deepEqual(types(),['main',11,6,7]);
  x.events[1].value=6;at(x,0);
  x.events[0].value=1;at(x,0);
  assert.deepEqual(types(),[6,7]);
  assert.equal(d.week,undefined);
  x.events[0].value=15;at(x,0);at(x,0);
  assert.deepEqual(types(),[6,7,'main','clear',11]);
});
test('partially or fully opened rewards cannot be rolled again after an edit and reload',()=>{
  for(let opened=0;opened<=3;opened++){
    const x=sample([1]);
    x.habits.splice(1,1);
    hit(x,0);
    const deck=x.realm.deck;
    const remaining=structuredClone(deck.pending.slice(opened));
    for(let i=0;i<opened;i++)S.drawCard(x.realm,()=>0);
    const before=structuredClone(deck);
    x.events[0].value=1;
    assert.equal(at(x,0).xp,0);
    assert.deepEqual(deck.pending,[]);
    assert.equal(S.drawCard(x.realm),null);
    const y=JSON.parse(JSON.stringify(x));
    at(y,0);hit(y,0,14);at(y,0);
    assert.deepEqual(y.realm.deck.pending,remaining);
    assert.deepEqual(y.realm.deck.owned,before.owned);
    assert.equal(y.realm.deck.dust,before.dust);
  }
});
test('editing today keeps unopened rewards from sealed days and earlier weekly victories',()=>{
  const x=sample([1,2,3,4,5,6,7]);
  for(let i=0;i<5;i++)hit(x,i);
  const d=x.realm.deck,closed=structuredClone(d.pending);
  assert.equal(closed.filter(t=>t.id===11).length,1);
  hit(x,5);x.events.at(-1).value=1;
  assert.equal(at(x,5).week.won,true);
  assert.deepEqual(d.pending,closed);
  for(let i=7;i<12;i++)hit(x,i);
  assert.equal(d.pending.filter(t=>t.id===11).length,2);
  x.events.at(-1).value=1;
  assert.equal(at(x,11).week.won,false);
  assert.deepEqual(d.pending.slice(0,closed.length),closed);
  assert.equal(d.pending.filter(t=>t.id===11).length,1);
  hit(x,11,14);at(x,12);
  assert.equal(d.pending.filter(t=>t.id===11).length,2);
});
test('latest rank boss jumps 117 tickets, weekly fallback and replay protection',()=>{
  const pending=Array.from({length:117},(_,i)=>({type:'main',date:date(i)}));
  pending[55]={type:'boss',id:6,date:date(55)};
  pending[90]={type:'boss',id:11,date:date(90)};
  const original=structuredClone(pending);
  const g={deck:{pending,owned:{},dust:0}};
  pending.push({type:'boss',id:10,date:date(117)});
  const offer=S.cardOffer(g,'boss');
  assert.equal(offer.index,117);
  assert.equal(offer.first.id,10);
  assert.equal(S.drawCards(g,'boss',offer.key)[0].id,10);
  assert.deepEqual(S.drawCards(g,'boss',offer.key),[]);
  assert.deepEqual(g.deck.pending,original);
  for(const id of [6,11]){
    const choice=S.cardOffer(g,'boss');
    assert.equal(S.drawCards(g,'boss',choice.key)[0].id,id);
  }
  assert.equal(S.cardOffer(g,'boss'),null);
  assert.deepEqual(g.deck.pending,original.filter(t=>t.type!=='boss'));
  assert.equal(g.deck.dust,0);
});
test('batch uses single-draw odds, handles a short tail, counts duplicate boss dust and refuses stale requests',()=>{
  const pending=Array.from({length:13},(_,i)=>({type:i%2?'clear':'main',date:date(i)}));
  pending[4]={type:'boss',date:date(4),id:11};
  pending[9]={type:'boss',date:date(9),id:11};
  const g={deck:{pending,owned:{},dust:0}},single=structuredClone(g);
  const full=S.cardOffer(g,'batch');
  assert.equal(full.count,10);
  assert.deepEqual(S.drawCards(g,'one',full.key),[]);
  const draws=S.drawCards(g,'batch',full.key,()=>.21);
  assert.deepEqual(draws,Array.from({length:10},()=>S.drawCard(single,()=>.21)));
  assert.deepEqual(g,single);
  assert.equal(g.deck.dust,9);
  assert.deepEqual(S.drawCards(g,'batch',full.key),[]);
  const tail=S.cardOffer(g,'batch');
  assert.equal(tail.count,3);
  g.deck.pending.pop();
  assert.deepEqual(S.drawCards(g,'batch',tail.key),[]);
  assert.equal(S.drawCards(g,'batch',S.cardOffer(g,'batch').key).length,2);
  assert.equal(S.cardOffer(g,'one'),null);
  assert.equal(S.cardOffer({},'batch'),null);
  assert.deepEqual(S.drawCards({},'boss',''),[]);
});
test('set amounts, two rolling weeks, focus conversions and stale training',()=>{
  assert.deepEqual(S.splitSets(10,3),[4,3,3]);
  assert.deepEqual(S.splitSets(1,3,true),[.333334,.333333,.333333]);
  assert.deepEqual(S.splitSets(1.5,2),[.75,.75]);
  assert.deepEqual(S.splitSets(0,1),[]);
  const x=sample();
  hit(x,0,70);hit(x,2,35);hit(x,8,15);hit(x,14,300,'read','focus');
  assert.deepEqual(S.trainingRecord(x,x.habits[0],date(14)),{best:70,last:35,week:20});
  x.realm.training={date:date(14)};
  assert.ok(at(x,14).g.training);
  assert(!at(x,15).g.training);
  assert.deepEqual([0,1,4,5,11,12,99].map(S.skillTier),[0,1,1,2,2,3,3]);
});
