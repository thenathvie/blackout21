const vm=require('node:vm'),fs=require('fs'),assert=require('node:assert/strict')
// Depuis la racine du dépôt, exécuter node tests/table.cjs (Node 22+).
// MOTION=full node tests/table.cjs active les délais complets.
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
 const context=vm.createContext({document,window:{},addEventListener:nop,console:{warn:e=>{errors.push(e);console.log(e)}},navigator:{},crypto,rt,initializeApp:nop,requestAnimationFrame:nop,matchMedia:()=>({matches:process.env.MOTION!=='full'}),innerWidth:width,innerHeight:height,location:{search,reload:nop},sessionStorage:{getItem:nop,setItem:nop},localStorage:{getItem:k=>k==='blackout21-session'?saved:null,setItem:nop,removeItem:nop},setTimeout:schedule,clearTimeout:id=>pending=pending.filter(m=>m.id!==id),Date:class extends Date{static now(){return simTime}},URLSearchParams})
 const run=s=>vm.runInContext(s,context)
 run('Math.random=()=>.79;'+src)
 return {run,nodes,drop:()=>{active=false;net(snap(false));update(link,()=>null)},back:()=>{active=true;net(snap(true))}}
}
function checkRoyale(){
 const probe=device(393,852)
 const {nodes,run}=probe
 const faces=run("suits.flatMap(suit=>values.map(value=>cardHTML({value,suit})))")
 assert.equal(faces.length,52)
 assert.equal(new Set(faces).size,52)
 for(let n=2;n<=10;n++){
  const pips=run("cardArt('"+n+"','♦')")
  assert.equal((pips.match(/<span/g)||[]).length,n)
 }
 run("resetBetUI(5);selectBet(3,document.createElement('button'))")
 assert.equal(nodes['bet-preview-num'].textContent,3)
 assert.equal(nodes['bet-prompt'].hidden,true)
 assert.equal(nodes['btn-confirm-bet'].style.display,'block')
 run('resetBetUI(5)')
 assert.equal(nodes['bet-prompt'].hidden,false)
 const bank=nodes['mobile-bank-cards']
 run("const bankCards=[{value:'2',suit:'♣'},{value:'K',suit:'♥'}];renderHand($('mobile-bank-cards'),bankCards,1)")
 assert.match(bank.innerHTML,/Carte cachée/)
 assert.doesNotMatch(bank.innerHTML,/♥|>K</)
 run("renderHand($('mobile-bank-cards'),bankCards)")
 assert.match(bank.innerHTML,/card red flip/)
 assert.match(bank.innerHTML,/K ♥/)
 run("localRoomData={roundNo:2};renderHand($('mobile-bank-cards'),bankCards)")
 assert.doesNotMatch(bank.innerHTML,/card red flip/)

 run(`
  motion.matches=false;refreshAmbience()
  const flights=[]
  $('shoe-top').getBoundingClientRect=()=>({x:260,y:20,width:40,height:60})
  const cardElement={
   animate:(frames,options)=>flights.push({frames,options}),
   style:{getPropertyValue:k=>k==='--r'?'2deg':'0px'},
   getBoundingClientRect:()=>({x:100,y:300,width:80,height:120})
  }
  fromShoe(cardElement,false,110)
  fromShoe(cardElement,true,330)
 `)
 assert.match(run('flights[0].frames[0].transform'),/translate\(140px,-310px\).*rotateY\(180deg\)/)
 assert.equal(run('flights[0].options.delay'),110)
 assert.match(run('flights[1].frames[0].transform'),/rotateY\(0deg\)/)
 nodes.lite.onclick()
 assert.equal(run('reduced'),true)
 run('fromShoe(cardElement,false,0)')
 assert.equal(run('flights.length'),2)
 nodes.lite.onclick()
 assert.equal(run('reduced'),false)
 run('motion.matches=true;refreshAmbience()')
 assert.equal(run('reduced'),true)
 assert.equal(nodes.lite.disabled,true)

 // La musique reste indépendante des bruitages et s'arrête hors de la table.
 assert.equal(run('musicOn'),false)
 run(`
  let notes=0,stops=0
  window.AudioContext=class {
   currentTime=0
   state='running'
   createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){stops++}}}
   createOscillator(){return {frequency:{},connect(){},start(){notes++},stop(){}}}
  }
 `)
 nodes['sound-fx'].onclick()
 nodes.music.onclick()
 assert.equal(run('musicOn && sfx.muted'),true)
 assert.equal(run('notes'),0)
 run('watching=true;music.sync()')
 assert(run('notes')>0)
 run('document.hidden=true;music.sync()')
 assert.equal(run('stops'),1)
 run('document.hidden=false;music.sync();leaving=true;music.sync()')
 assert.equal(run('stops'),2)
 console.log('PASS 52 cards, hidden card, flip, shoe, reduced motion, audio')
}
function checkWager(){
 const {nodes,run}=device(402,874)
 const target=nodes['bet-chip']
 const moves=[]
 const chosen=new Set()
 target.classList.toggle=(name,on)=>on?chosen.add(name):chosen.delete(name)
 target.getBoundingClientRect=()=>({left:151,top:150,width:100,height:100})
 target.animate=(frames,options)=>{
  const move={frames,options,cancelled:false}
  moves.push(move)
  return {cancel(){move.cancelled=true}}
 }
 run(`motion.matches=false;refreshAmbience()
      const pressed=document.createElement('button')
      pressed.getBoundingClientRect=()=>({left:64,top:380,width:54,height:54})
      resetBetUI(10)`)
 assert(!chosen.has('loaded'))
 for(const n of [1,2,3,4,5,6,7,8,9,10,1,10]){
  run('selectBet('+n+',pressed)')
  assert.equal(nodes['bet-preview-num'].textContent,n)
  assert(chosen.has('loaded'))
  assert.equal(moves.filter(x=>!x.cancelled).length,1)
  assert.match(moves.at(-1).frames[0].transform,/translate\(-110px,207px\) scale\(0.54\)/)
  assert.match(moves.at(-1).frames.at(-1).transform,/scale\(1\) rotate\(0\)/)
 }
 run('lockBetUI(10)')
 assert(moves.every(x=>x.cancelled))
 assert.equal(nodes['bet-preview-num'].textContent,10)
 assert.equal(nodes['bet-accepted-msg'].style.display,'block')
 const count=moves.length
 run('motion.matches=true;refreshAmbience();resetBetUI(5);selectBet(3,pressed)')
 assert.equal(moves.length,count)
 assert.equal(nodes['bet-preview-num'].textContent,3)
 run('resetBetUI(5)')
 assert(!chosen.has('loaded'))
 assert.equal(nodes['bet-preview-num'].textContent,'–')
 assert.equal(nodes['bet-prompt'].hidden,false)
 console.log('PASS wager 1–10, rapid selections, confirmation, reduced motion, reset')
}
;(async()=>{
checkRoyale()
checkWager()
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
for (const user of [a,b,c]) {
 const letters=user.nodes['display-room-code'].innerHTML
 assert.equal((letters.match(/data-pip=/g)||[]).length,4)
 assert.equal(letters.replace(/<[^>]*>/g,''),code)
 assert.equal(user.nodes['player-total'].textContent,3)
 assert.equal(user.nodes['btn-players'].dataset.host,String(user===a))
 assert.equal(user.nodes['lobby-count'].textContent,'1/3 prêt')
 assert.equal(user.nodes['btn-ready'].hidden,user===a)
 assert.equal(user.nodes['btn-start-game'].hidden,user!==a)
}
console.log('PASS invitation code and lobby roles on three clients')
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
assert.equal(room.receivedSips.NATH,6)
assert.equal(Object.values(room.given).reduce((a,b)=>a+b),4)
assert.equal(room.status,'finished')
assert.equal(room.totals.NATH.drank,6)
assert.equal(a.nodes['drink-big'].textContent,6)
assert.equal(room.totals.LEO.given+room.totals.LOU.given,4)
await a.run('startGame()');assert.equal(room.roundNo,2)
await b.run('leaveRoom()');await c.run('leaveRoom()');await wait(0);assert.equal(room.status,'waiting')
assert.equal(room.players.length,1)
assert.equal(a.run("judge({bets:{NATH:2},playerHands:{NATH:[{value:'A'},{value:'K'}]},activeEvent:'bank_bust'},'NATH',[{value:'10'},{value:'10'},{value:'5'}]).give"),6)
// Nombre à distribuer par NATH, puis valeurs reçues par NATH, MIA et KIM.
// NATH a un blackjack, MIA est à égalité et KIM a doublé sa mise.
const scenarios={
 happy_hour:[30,0,0,40],
 bank_bust:[15,0,0,20],
 miroir:[15,10,0,20],
 sans_pitie:[15,0,10,20],
 tournee:[15,1,1,21],
 roulette:[0,0,0,35],
 duel:[6,0,0,20]
}
const rendered=[]
a.nodes['distrib-buttons-container'].appendChild=row=>rendered.push(row.innerHTML)
for(const [i,ev] of Object.keys(scenarios).entries()){
 const rn=i+10
 const r={status:'playing',roundNo:rn,players:['NATH','MIA','KIM'],host:'NATH',links:room.links,profiles:room.profiles,
 activeEvent:ev,eventTarget:'KIM',currentTurnIndex:3,deckPos:8,shoe:'A'.repeat(312),
 playerStates:{NATH:'stand',MIA:'stand',KIM:'stand'},playerHands:{NATH:pair('A','K'),MIA:pair('10','9'),KIM:pair('10','7','A')},
 dealerHand:pair('10','9'),bets:{NATH:10,MIA:10,KIM:10},doubled:{KIM:true}}
 rendered.length=0
 update('rooms/CODE',()=>r);await wait(0)
 assert.equal(room.status,'distributing')
 const [give,nath,mia,kim]=scenarios[ev]
 assert.deepEqual(clone(room.receivedSips),{NATH:nath,MIA:mia,KIM:kim},ev)
 assert.deepEqual(clone(room.poolToGive),{NATH:give,MIA:0,KIM:0},ev)
 if(ev==='roulette'){
  assert.equal(room.eventResult.rouletteSum,15)
  assert.equal(room.bonusSips.KIM,15)
 }
 if(ev==='miroir')assert.equal(room.eventResult.mirror,10)
 await advance(3200)
 if(ev==='happy_hour'){
  assert(rendered.some(row=>row.includes('data-target="KIM"') && row.includes('reçu · 40') && row.includes('+30 TOUT')))
  await a.run("giveSipTo('NATH',1)")
  await advance(301)
  assert.equal(room.poolToGive.NATH,30)
  await a.run("giveSipTo('KIM',1)")
  await advance(301)
  assert.equal(room.receivedSips.KIM,41)
  assert.equal(room.poolToGive.NATH,29)
  // Même en cas de requête périmée, le solde de l’expéditeur reste la seule limite.
  await a.run("giveSipTo('KIM',30)")
 }else if(ev==='miroir'){
  await a.run("$('skip-mine').onclick()")
 }else if(room.status==='distributing')await a.run('hostForce()')
 await wait(0);assert.equal(room.status,'finished')
 assert.equal(room.totals.NATH.given,ev==='happy_hour'?30:0)
 assert.equal(room.totals.KIM.drank,ev==='happy_hour'?70:kim)
 assert.equal(room.totals.NATH.rounds,1)
 const totals=clone(room.totals)
 await a.run('finishRound('+rn+')')
 assert.deepEqual(clone(room.totals),totals)
}
// Un blackjack de la banque double les pertes et Banqueroute ajoute ensuite son bonus.
update('rooms/CODE',r=>({...r,status:'playing',roundNo:30,activeEvent:'bank_bust',
 dealerPlayed:false,dealerHand:pair('A','K'),shoe:'A'.repeat(312),totals:null,given:null}))
await wait(0)
assert.deepEqual(clone(room.receivedSips),{NATH:3,MIA:23,KIM:43})
assert.deepEqual(clone(room.bonusSips),{NATH:3,MIA:3,KIM:3})
await advance(3200)
assert.equal(room.status,'finished')
assert.equal(room.totals.KIM.drank,43)
assert.equal(a.run("removePlayers(normalize({players:['A','B','C'],host:'A',status:'distributing',poolToGive:{A:9,B:3},receivedSips:{C:12}}),['B']).poolToGive.A"),9)
assert.equal(a.run("Object.keys(removePlayers(normalize({players:['A','B'],host:'A',status:'distributing',poolToGive:{A:9}}),['B']).poolToGive).length"),0)
console.log('PASS 7 events, full totals, repeated distributions, skip, departures and round idempotency')
assert.equal(errors.length,0)
console.log('PASS 3 clients: create/join/host transfer, simultaneous betting, 312 cards, rapid taps, election (15s), timeout, reconnect, simultaneous giving, cumulative totals, round restart, last player, blackjack bonus')
})().catch(e=>{console.error(e);process.exitCode=1})
