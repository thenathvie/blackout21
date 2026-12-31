import assert from 'node:assert/strict'
import * as E from '../club/economy.js'
import * as A from '../club/art.js'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync('index.html','utf8')
const gate=html.split('<script id="release-clock">')[1].split('</script>')[0]
let time=1798746299999,stops=0,reloads=0
const tab={},timer={},doc={documentElement:{dataset:{}},getElementById:()=>timer,addEventListener(){}}
vm.runInNewContext(gate,{window:tab,document:doc,location:{reload(){reloads++}},Date:class extends Date{static now(){return time}},setTimeout(){},clearTimeout(){},addEventListener(){}})
tab.B21Gate.halt=()=>stops++
for(const [at,phase,label] of [[1798746299999,'eve'],[1798746300000,'pause','15:00'],[1798746300999,'pause','15:00'],[1798746360000,'pause','14:00'],[1798747199999,'pause','00:01'],[1798747200000,'v1']]){
 time=at;tab.B21Gate.sync(0)
 assert.equal(doc.documentElement.dataset.phase,phase)
 if(label)assert.equal(timer.textContent,label)
}
assert.equal(reloads,1);assert.equal(stops,1)
assert.equal(E.START,time)
const p=E.create()
for(const [i,x] of [0,1250,3250,6250,10250,15250].entries()){
 assert.equal(E.pass(x).n,i*10)
 if(i)assert.equal(E.pass(x-1).n,i*10-1)
}
assert.equal(E.rewards.length,50)
for(const r of E.odds)assert(Math.abs(r.reduce((a,b)=>a+b)-100)<1e-8)
assert.equal(E.level(0),1)
assert.equal(E.stars(80),4);assert.equal(E.stars(100),5)
assert.equal(E.tier(120),1);assert.equal(E.stars(120),0)
for(const [i,expected] of [80,80,330,50].entries()){
 const ev={kind:['win','win','bj','bust'][i],id:'abcd',round:i+1}
 assert.equal(E.finish(p,ev),expected)
 assert.equal(E.finish(p,ev),0)
}
assert.equal(p.best,3)
const grant=E.create()
E.credit(grant,15250);E.claim(grant)
const old=JSON.stringify(grant);E.claim(grant);assert.equal(JSON.stringify(grant),old)
const previous=grant.bag.slice()
grant.xp+=5000;E.claim(grant)
assert.deepEqual(grant.bag.map((n,i)=>n-previous[i]),[0,0,10,2,1])
const q=E.create()
assert(!E.buy(q,4));assert(E.buy(q,1));assert.equal(q.coins,0)
E.open(q,0,()=>0);E.open(q,0,()=>0)
assert.equal(q.dupes[0],5);assert.equal(q.coins,25)
assert.equal(E.open(q,0,()=>0)[0].j,1)
assert.equal(E.total(q,0),2)
E.equip(q,'card',1,0);assert.equal(q.faces[0],'0')
E.equip(q,'card',0,0);assert.equal(q.faces[0],'1')
const c={value:'A',suit:'♠'}
assert(!A.face(c));assert(A.face(c,E.cosmetics(q)).includes('Classic Club'))
const d={playerHands:{M:[c]},profiles:{M:{deck:E.cosmetics(q)}}}
assert(!A.mini(d,'M',false).includes('Classic Club'))
assert(A.mini(d,'M',true).includes('Classic Club'))
for(let i=0;i<5;i++){
 q.bag[i]=1;const list=E.open(q,i,()=>.99)
 assert.equal(list.length,E.counts[i])
 if(i>0)assert.equal(list[0].r,i)
 assert.equal(E.open(q,i),null)
}
q.owned.fill('1'.repeat(52));assert.equal(E.size(q),260);assert.equal(E.total(q,5),52)
E.equip(q,'set',5);assert.equal(q.faces,'6'.repeat(52))
E.equip(q,'reset');assert.equal(q.faces,'0'.repeat(52))
E.expire(grant,E.END);assert(grant.closed);assert(!grant.bag.some(Boolean));assert(!E.buy(grant,0))
const frozen=E.seasonXP(grant),before=E.level(grant.xp)
E.credit(grant,5000);E.claim(grant)
assert.equal(E.seasonXP(grant),frozen);assert.equal(E.level(grant.xp),before+20)
assert(!E.ready(grant));assert(!grant.bag.some(Boolean))
console.log('PASS maintenance, 50 levels, infinite rewards, streak, deduplication, guarantees, equipment, private hands, season close')
