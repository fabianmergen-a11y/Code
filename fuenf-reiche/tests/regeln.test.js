// Spielregeln ohne Browser: Sets, Ereignis, Saison-Pass, Verschmelzen
const path = require('path').join(__dirname, '../js/');
exports['Sets, Ereignis, Pass, Verschmelzen'] = async ({ ok, note }) => {
for (const f of ['data', 'battle', 'engine', 'community', 'nests', 'reroll', 'season', 'daily']) require(path + f + '.js');
const FR = globalThis.FR, real = FR.clock; let T = Date.UTC(2026, 11, 21, 10); FR.clock = () => T; T = FR.seasonEnd(T) + 3600e3;
const S = FR.newState(); FR.tick(S); S.stage = 40;
// Sets
const it=FR.makeItem(S); ok(FR.NATION_IDS.includes(it.set),'Teil hat Reich '+it.set);
const g={}; FR.SLOTS.slice(0,4).forEach(sl=>g[sl.id]={...FR.makeItem(S,null,sl.id,'S'),set:'glut'});
ok(JSON.stringify(FR.setBonus(g))==='{"atk":0.1}','4er Glut-Set '+JSON.stringify(FR.setBonus(g)));
S.gear=g; const p1=FR.teamPower(S); S.gear={}; S.gear=Object.fromEntries(Object.entries(g).map(([k,v],i)=>[k,{...v,set:FR.NATION_IDS[i]}])); const p2=FR.teamPower(S); ok(p1>p2,'Set erhöht Kampfkraft '+p1+' > '+p2);
// Ereignis
const ev=FR.eventOf(S); note(['Ereignis',ev.realm,ev.mod.id].join(' '));
let cnt=0; for(let i=0;i<5000;i++) if(FR.makeItem(S).set===ev.realm) cnt++; ok(Math.abs(cnt/5000-(0.3+0.7/5))<0.03,'Anteil Reich der Woche '+(cnt/5000));
for(let i=0;i<40;i++) FR.quest(S,'win'); ok(FR.eventDone(S,FR.EVENT_TASKS[0]),'40 Siege'); const k0=S.chests.kampf; FR.eventClaim(S,'siege'); ok(S.chests.kampf===k0+2,'Belohnung 2 Truhen'); ok(!FR.eventClaim(S,'siege'),'nicht doppelt');
// Pass
const ps=FR.pass(S); ok(ps.xp>0,'Pass-Punkte aus Siegen '+ps.xp);
for(let i=0;i<5000;i++) FR.quest(S,'forge'); ok(FR.pass(S).dayXp<=FR.passCap(S)+1e-9,'Tageslimit '+FR.pass(S).dayXp);
for(let d=0;d<25;d++){ T+=86400000; FR.tick(S); for(let i=0;i<40;i++) FR.quest(S,'win'); }
note(['Stufe nach 26 Tagen',FR.passLevel(S),'Saison',FR.pass(S).season].join(' '));
const kr=S.kronen; const rs=FR.passClaimAll(S); ok(rs.length===FR.passLevel(S),'nur Gratis abgeholt '+rs.length);
FR.buyPack(S,'pass'); const rs2=FR.passClaimAll(S); ok(rs2.length===FR.passLevel(S),'Königs-Spur rückwirkend '+rs2.length); ok(S.spentReal===500,'Preis gebucht');
note(['Helden aus Pass',rs2.filter(r=>r.heroRes).map(r=>FR.HERO[r.heroRes.heroId].tier)].join(' '));
// neue Saison
T+=40*86400000; FR.tick(S); ok(FR.passLevel(S)===0 && !FR.pass(S).premium,'neue Saison setzt zurück');
// Verschmelzen
S.pets=[]; S.petSeq=0; for(let i=0;i<3;i++) S.pets.push({id:++S.petSeq,species:'frost',tier:'A'}); S.pet=2;
ok(FR.canFuse(S,1),'3 gleiche verschmelzbar'); const r=FR.fusePet(S,1); ok(r.pet.tier==='S'&&S.pets.length===1&&S.pet===r.pet.id,'Ergebnis S, aktiv übernommen');
S.pets.push({id:++S.petSeq,species:'frost',tier:'S'}); ok(!FR.canFuse(S,r.pet.id),'2 reichen nicht');
for(let i=0;i<5;i++) S.pets.push({id:++S.petSeq,species:'glut',tier:'SS+'}); const r2=FR.fusePet(S,S.petSeq); ok(r2&&r2.pet.tier==='E','5 SS+ -> Elite');
S.pets.push({id:++S.petSeq,species:'glut',tier:'E'},{id:++S.petSeq,species:'glut',tier:'E'}); ok(!FR.canFuse(S,S.petSeq),'Elite nicht weiter');
// Umschmieden in Schmiedewoche
const it2=FR.makeItem(S,null,'waffe','SS'); note(['Umschmieden-Kosten', FR.rerollCost(it2,null,S).hammers, 'normal', FR.REROLL_HAMMERS[4]].join(' '));
FR.clock = real;
};
