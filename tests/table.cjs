const vm=require('node:vm'),fs=require('fs'),assert=require('node:assert/strict')
// Depuis la racine du dépôt, exécuter node tests/table.cjs (Node 22+).
// Simule plusieurs navigateurs, les transactions et l’horloge sans accès à Firebase.
const html=fs.readFileSync('index.html','utf8')
const src=html.split('<script type="module">')[1].split('</script>')[0].replace(/^ +import .*$/gm,'')
const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(i=>i[1])
for(const [,id] of src.matchAll(/\$\('([^']+)'\)/g))assert(ids.includes(id)||id==='toast',id)
const clone=structuredClone, nop=()=>{}, wait=ms=>new Promise(r=>setTimeout(r,ms))
let room, subs=[], errors=[], count=0, simTime=Date.now(), pending=[], ticket=0
function schedule(f,ms=0){const id=++ticket;pending.push({t:simTime+Math.max(0,ms),id,f});return id}
async function advance(ms){const end=simTime+ms;while(1){pending.sort((a,b)=>a.t-b.t);if(!pending.length||pending[0].t>end)break;const {t,f}=pending.shift();simTime=t;await f();await wait(0)}simTime=end}
const snap=v=>({val:()=>clone(v),exists:()=>v!=null})
function update(p,fn){
 let r={rooms:{CODE:clone(room)}},obj=r,path=p.replace(/^rooms\/[^/]+/,'rooms/CODE').split('/'),k=path.pop()
 for(const s of path)obj=obj[s]??={}
 let v=fn(obj[k]??null)
 if(v===undefined)return {committed:false}
 obj[k]=v
 function clean(x){if(typeof x==='object'&&x)for(let [k,v] of Object.entries(x)){
 assert.notEqual(v,undefined,'undefined '+k)
 clean(v)
 if(v===null||typeof v==='object'&&!Object.keys(v).length)delete x[k]
 }}
 clean(r);room=r.rooms.CODE
 const next=snap(room)
 for(const cb of subs)queueMicrotask(()=>cb(next))
 return {committed:true,snapshot:next}
}
function device(width,height,saved=null,search=''){
 let link,net,active=true
 const rt={
 getDatabase:nop,ref:(_,p)=>p,child:(p,q)=>p+'/'+q,push:p=>p+'/'+(++count),onDisconnect:p=>({remove:()=>link=p}),
 get:async()=>snap(room),set:async(p,v)=>update(p,()=>v),runTransaction:async(p,fn)=>update(p,fn),
 serverTimestamp:()=>simTime,onValue:(p,f)=>{
 if(p.includes('connected')){net=f;net(snap(true))}
 else if(p.includes('Offset')) f(snap(0))
 else {subs.push(s=>active&&f(s));f(snap(room))}
 }}
 const el=()=>({dataset:{},children:[],textContent:'',value:'',classList:{add:nop,remove:nop,toggle:nop,contains:()=>false},style:{setProperty:nop},setAttribute:nop,getContext:()=>({setTransform:nop}),addEventListener:nop,appendChild:nop,querySelector:()=>el(),querySelectorAll:()=>[],scrollIntoView:nop})
 const nodes=Object.fromEntries(ids.map(i=>[i,el()]))
 const document={hidden:false,body:el(),getElementById:id=>nodes[id],createElement:el,addEventListener:nop,querySelectorAll:()=>[],querySelector:()=>el()}
 const context=vm.createContext({document,window:{},addEventListener:nop,console:{warn:e=>{errors.push(e);console.log(e)}},navigator:{},crypto,rt,initializeApp:nop,requestAnimationFrame:nop,matchMedia:()=>({matches:true}),innerWidth:width,innerHeight:height,location:{search,reload:nop},sessionStorage:{getItem:nop,setItem:nop},localStorage:{getItem:k=>k==='blackout21-session'?saved:null,setItem:nop,removeItem:nop},setTimeout:schedule,clearTimeout:id=>pending=pending.filter(m=>m.id!==id),Date:class extends Date{static now(){return simTime}},URLSearchParams})
 const run=s=>vm.runInContext(s,context)
 run('Math.random=()=>.79;'+src)
 return {run,nodes,drop:()=>{active=false;net(snap(false));update(link,()=>null)},back:()=>{active=true;net(snap(true))}}
}
async function checkMyTable(){
 const host=device(402,874)
 host.nodes['input-pseudo-create'].value='H'
 await host.run('createRoom()');await wait(0)
 const code=host.run('currentRoomCode')
 async function join(name,observe=false){
  const d=device(320,568)
  d.nodes['input-room'].value=code
  d.nodes['input-pseudo-join'].value=name
  d.nodes['watch-only'].checked=observe
  await d.run('joinRoom()');await wait(0)
  return d
 }
 const set=(key,v)=>host.run('setting('+JSON.stringify(key)+','+JSON.stringify(v)+')')
 const ready=d=>d.run("$('btn-ready').onclick()")
 const launch=()=>host.run('startGame()')
 const bet=(d,n)=>d.run('mySelectedBet='+n+';confirmBet()')
 const pair=(...vals)=>vals.map(value=>({value,suit:'♦'}))
 const patch=data=>update('rooms/CODE',r=>({...r,...data}))
 assert.equal(await set('capacity',1),false)
 assert.equal(await set('capacity',13),false)
 await set('capacity',2)
 const guest=await join('G')
 assert.equal(await guest.run("setting('seconds',60)"),false)
 assert.equal((await join('EXTRA')).run('watching'),false)
 await set('allowWatch',false)
 assert.equal((await join('V',true)).run('watching'),false)
 await set('allowWatch',true)
 const obs=await join('V',true)
 assert.deepEqual([...room.observers],['V'])
 assert.equal(await set('allowWatch',false),false)
 await obs.run("$('switch-role').onclick()")
 assert.equal(room.players.length,2)
 await guest.run("$('switch-role').onclick()")
 assert.equal(room.players.length,1)
 await guest.run("$('switch-role').onclick()")
 assert.deepEqual([...room.players],['H','G'])
 await ready(guest)
 await set('preset','relax')
 assert(!room.ready)
 assert.equal(room.settings.seconds,45)
 await set('mode','points')
 await set('preset','fast')
 assert.equal(room.settings.mode,'points')
 assert.equal(room.settings.seconds,10)
 assert.equal(room.settings.eventMask,0)
 assert.equal(room.settings.allowDouble,false)
 assert.equal(room.settings.capacity,2)
 await set('event','duel')
 assert.equal(host.run('Math.random=()=>0;beginRound(localRoomData).activeEvent'),'duel')
 await set('event','duel')
 assert.equal(host.run('beginRound(localRoomData).activeEvent'),null)
 host.run('Math.random=()=>.79;openRules()')
 assert.equal(host.nodes['rules-list'].innerHTML,'')
 assert.match(host.nodes['play-rule'].textContent,/désactivé.*10 secondes/)
 await ready(guest)
 await launch()
 assert(room.launchAt)
 assert.equal(await set('mode','sips'),false)
 await advance(3000)
 assert.equal(room.status,'betting')
 await bet(obs,2);assert(!room.bets?.V)
 await bet(guest,6);assert(!room.bets?.G)
 await bet(host,5);await bet(guest,5);await wait(0)
 assert.equal(room.status,'playing')
 assert(!room.playerHands.V)
 patch({playerHands:{H:pair('6','4'),G:pair('10','9')},dealerHand:pair('10','7'),shoe:'A'.repeat(312),turnStart:simTime})
 await wait(0)
 assert.match(obs.nodes['spec-hands'].innerHTML,/spec-hand active/)
 assert.equal(host.nodes['btn-action-double'].style.display,'none')
 await host.run('double()')
 assert.equal(room.deckPos,6)
 await advance(3000);assert.match(host.nodes['turn-indicator'].textContent,/7 s/);await advance(6999);assert.equal(room.currentTurnIndex,0)
 await advance(1);assert.equal(room.currentTurnIndex,1)
 await guest.run('stand()');await wait(0)
 assert.equal(room.status,'distributing')
 assert.equal(room.receivedSips.H,5)
 assert.equal(room.poolToGive.G,5)
 await advance(3800)
 await guest.run("giveSipTo('H',5)");await wait(0)
 assert.equal(room.status,'finished')
 assert.equal(room.pointTotals.H.drank,10)
 assert(!room.pointTotals.V && !room.totals)
 assert.equal(host.run('ardoiseData(localRoomData).rows[0].p'),'G')
 assert.match(host.nodes['drink-modal-text'].textContent,/POINTS/)
 await launch()
 assert.deepEqual([...room.players],['H','G'])
 assert.deepEqual([...room.observers],['V'])
 await guest.run('leaveRoom()');await wait(0)
 assert.equal(room.status,'waiting')
 await set('mode','sips')
 assert.equal(host.run('ardoiseData(localRoomData).rounds'),0)
 await set('preset','classic')
 await set('capacity',12)
 await set('seconds',0)
 const others=[]
 for(let i=1;i<12;i++){
  const d=await join('P'+i)
  others.push(d)
  await ready(d)
 }
 assert.equal(room.players.length,12)
 assert.equal(await set('capacity',11),false)
 assert.equal((await join('OVER')).run('watching'),false)
 await launch();await advance(3000)
 await Promise.all([host,...others].map(d=>bet(d,2)));await wait(0)
 assert.equal(room.deckPos,26)
 patch({playerHands:{...room.playerHands,H:pair('5','4')},turnStart:simTime,shoe:'A'.repeat(312)})
 await wait(0)
 await advance(61000)
 assert.equal(room.currentTurnIndex,0)
 await host.run('double()')
 assert.equal(room.currentTurnIndex,1)
 assert.equal(room.doubled.H,true)
 await others.pop().run('leaveRoom()');await wait(0)
 const late=await join('LATE')
 assert.deepEqual([...room.queue],['LATE'])
 assert.equal((await join('LAST')).run('watching'),false)
 assert.equal(late.run('beginRound(localRoomData).players.length'),12)
 assert.equal(late.run("beginRound(localRoomData).players.includes('V')"),false)
 assert(!errors.length)
 console.log('PASS My Table: host settings, ready reset, presets, events, 2–12 seats, observers, queue, 10s/free timers, double, points, separate totals')
 room=undefined;subs=[];pending=[]
}
;(async()=>{
await checkMyTable()
let a=device(320,568),b=device(390,844),c=device(360,740)
a.nodes['input-pseudo-create'].value='NATH'
await a.run('createRoom()');await wait(0);assert(room.links.NATH);assert(a.nodes['btn-start-game'].disabled)
for(const [d,name] of [[b,'LOU'],[c,'LEO']]){
 d.nodes['input-room'].value=a.run('currentRoomCode');d.nodes['input-pseudo-join'].value=name
 await d.run('joinRoom()');await wait(0);assert(room.links[name])
}
assert.equal(room.players.length,3)
assert(a.run("avatar('NATH')").includes('custom'))
assert.equal(a.run("validStyle({icon:10,colour:2})"),false)
const code=a.run('currentRoomCode')
const saved=JSON.stringify({room:code,pseudo:'LOU',seat:room.profiles.LOU.seat})
const invite=device(390,844,saved,'?room=ABCD')
assert.equal(invite.nodes['input-room'].value,'ABCD')
assert.equal(invite.run('watching'),false)
const resumed=device(390,844,saved)
await resumed.run("$('nav-resume').onclick()")
await wait(0)
assert.equal(resumed.run('myPseudo'),'LOU')
assert.equal(resumed.run('watching'),true)
resumed.drop();await wait(0)
const guest=device(375,812)
guest.nodes['input-room'].value=code
guest.nodes['input-pseudo-join'].value='SAM'
await guest.run('joinRoom()');await wait(0)
await guest.run("$('btn-ready').onclick()")
const old=JSON.stringify({room:code,pseudo:'SAM',seat:room.profiles.SAM.seat})
const remove="$('roster').onclick({target:{closest:()=>({dataset:{remove:'SAM'}})}})"
await b.run(remove);assert(room.players.includes('SAM'))
await a.run(remove);assert(room.players.includes('SAM'))
await a.run(remove);await wait(0)
assert(!room.players.includes('SAM') && !room.ready?.SAM && !room.profiles.SAM)
const again=device(375,812)
again.nodes['input-room'].value=code
again.nodes['input-pseudo-join'].value='SAM'
await again.run('joinRoom()');await wait(0)
const stale=device(375,812,old)
await stale.run("$('nav-resume').onclick()")
assert.equal(stale.run('watching'),false)
await again.run('leaveRoom()');await wait(0)
console.log('PASS avatars, invite priority, resume, host-only removal, stale seat')

for(let i=0;i<2;i++)await a.run("$('roster').onclick({target:{closest:()=>({dataset:{crown:'LOU'}})}})")
assert.equal(room.host,'LOU')
await b.run('startGame()');assert(!room.launchAt)
await a.run("$('btn-ready').onclick()")
await c.run("$('btn-ready').onclick()")
await b.run('startGame()')
assert(room.launchAt)
await advance(600);c.drop();await wait(0)
assert(!room.launchAt);assert.equal(room.status,'waiting')
c.back();await wait(0)
await b.run('startGame()')
assert(room.launchAt)
await advance(1300)
await b.run("$('cancel-launch').onclick()")
await advance(2000)
assert(!room.launchAt)
assert.equal(room.status,'waiting')
await b.run("startGame()")
await advance(2999);assert.equal(room.status,'waiting')
await advance(1);assert.equal(room.status,'betting')
console.log('PASS ready, cancel, countdown')
await Promise.all([a,b,c].map(d=>d.run('mySelectedBet=2;confirmBet()')))
await wait(0)
assert.equal(room.status,'playing');assert.equal(room.shoe.length,312)
const pair=(...vals)=>vals.map(value=>({value,suit:'♦'}))
update('rooms/CODE',r=>({...r,playerHands:{NATH:pair('2','3'),LOU:pair('10','9'),LEO:pair('10','10')},dealerHand:pair('10','7'),shoe:'A'.repeat(312)}))
await wait(0)
await a.run("Promise.all([hit(),hit()])");assert.equal(room.deckPos,9)
await advance(550);await a.run('stand()');assert.equal(room.currentTurnIndex,1)
b.drop();await wait(0);await advance(14999);assert.equal(room.host,'LOU')
await advance(1);assert.equal(room.host,'NATH');await advance(10500);assert.equal(room.currentTurnIndex,2)
b.back();await wait(0);assert.equal(room.host,'NATH');assert(room.links.LOU)
await c.run('stand()');await wait(0);assert.equal(room.status,'distributing')
await advance(4300)
await Promise.all([b.run("giveSipTo('NATH',2)"),c.run("giveSipTo('NATH',2)")]);await wait(0)
assert.equal(room.receivedSips.NATH,3);assert.equal(Object.values(room.given).reduce((a,b)=>a+b),1)
await a.run('hostForce()');await wait(0)
assert.equal(room.status,'finished');assert.equal(room.totals.NATH.drank,3)
assert.equal(room.totals.LEO.given+room.totals.LOU.given,1)
await a.run('startGame()');assert.equal(room.roundNo,2)
await b.run('leaveRoom()');await c.run('leaveRoom()');await wait(0);assert.equal(room.status,'waiting')
assert.equal(room.players.length,1)
assert.equal(a.run("judge({bets:{NATH:2},playerHands:{NATH:[{value:'A'},{value:'K'}]},activeEvent:'bank_bust'},'NATH',[{value:'10'},{value:'10'},{value:'5'}]).give"),6)
for(const [i,ev] of ['happy_hour','bank_bust','miroir','sans_pitie','tournee','roulette','duel'].entries()){
 const rn=i+10
 const r={status:'playing',roundNo:rn,players:['NATH','MIA','KIM'],host:'NATH',links:room.links,profiles:room.profiles,
 activeEvent:ev,eventTarget:'KIM',currentTurnIndex:3,deckPos:8,shoe:'A'.repeat(312),
 playerStates:{NATH:'stand',MIA:'stand',KIM:'stand'},playerHands:{NATH:pair('A','K'),MIA:pair('10','9'),KIM:pair('10','7')},
 dealerHand:pair('10','9'),bets:{NATH:10,MIA:10,KIM:10},doubled:{KIM:true}}
 update('rooms/CODE',()=>r);await wait(0)
 assert.equal(room.status,'distributing')
 assert(Object.values(room.receivedSips).every(n=>n>=0&&n<=3))
 assert(Object.values(room.poolToGive).every(n=>n>=0&&n<=6))
 if(ev==='roulette')assert.equal(room.eventResult.rouletteSum,0)
 if(ev==='sans_pitie')assert.equal(room.receivedSips.MIA,3)
 if(ev==='miroir')assert.equal(room.receivedSips.NATH,2)
 await advance(3200)
 if(room.status==='distributing')await a.run('hostForce()')
 await wait(0);assert.equal(room.status,'finished')
 assert.equal(room.totals.NATH.rounds,1)
 await a.run('finishRound('+rn+')')
 assert.equal(room.totals.NATH.rounds,1)
}
console.log('PASS 7 events and round idempotency')
assert.equal(errors.length,0)
console.log('PASS 3 clients: create/join/host transfer, simultaneous betting, 312 cards, rapid taps, election (15s), timeout, reconnect, simultaneous giving, cap, skipped totals, round restart, last player, blackjack bonus')
})().catch(e=>{console.error(e);process.exitCode=1})
