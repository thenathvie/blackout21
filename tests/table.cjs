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
 const el=()=>({dataset:{},children:[],textContent:'',value:'',classList:{add:nop,remove:nop,toggle:nop,contains:()=>false},style:{setProperty:nop,removeProperty:nop},setAttribute:nop,getContext:()=>({setTransform:nop}),addEventListener:nop,appendChild:nop,querySelector:()=>el(),querySelectorAll:()=>[],scrollIntoView:nop})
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
async function checkReveillon(){
 const resetTime=simTime
 pending=[]
 simTime=Date.parse('2026-12-30T22:59:59.999Z')
 const clock=device(393,852)
 assert.equal(clock.run('celebrating'),false)
 await advance(1)
 assert.equal(clock.run('celebrating'),true)
 assert(clock.nodes['table-inscription'].textContent.includes('2027'))
 assert(clock.run("isReveillon(Date.parse('2026-12-31T19:45:00Z'))"))
 assert(clock.run("isReveillon(Date.parse('2026-12-31T19:59:59.999Z'))"))
 simTime=Date.parse('2026-12-31T19:59:59.999Z')
 clock.run('syncEdition()')
 await advance(1)
 assert.equal(clock.run('celebrating'),false)
 assert(clock.nodes['table-inscription'].textContent.includes('BLACKOUT 21'))
 simTime=resetTime
 pending=[]
 console.log('PASS Paris time: New Year theme opens, stays on through maintenance and resets automatically')
}

// Seize téléphones sur la même table, dont un rejoignant depuis son lien.
async function checkSixteen(equipped=false){
 const art=await import('../club/art.js'), economy=await import('../club/economy.js')
 function equip(d,i){
  if(!equipped)return
  const p=economy.create(),k=i===15?6:i%5
  if(k===6)p.genesis=Object.fromEntries(Array.from({length:52},(_,j)=>[j,42]))
  else p.owned[k]='1'.repeat(52)
  for(const key of ['set','back','chip','badge','title'])economy.equip(p,key,k)
  d.run('fn=>club=fn')( {
   screen:nop,table:nop,finish:nop,canEnter:()=>true,publicStyle:()=>({deck:economy.cosmetics(p)}),
   avatar:(s,size)=>art.portrait(s,size,['♠'],[40]),mini:art.mini,face:art.face,token:art.token,
   title:s=>art.titleOf(s?.deck),recards:(r,name)=>art.mini(r,name,true)
  })
 }
 room=null;subs=[];pending=[];errors=[]
 const names=Array.from({length:16},(_,i)=>'PARTICIPANT'+String.fromCharCode(65+i))
 const sizes=[[320,568],[360,740],[393,852],[402,874]]
 const host=device(402,874);equip(host,0)
 host.nodes['input-pseudo-create'].value=names[0]
 await host.run('createRoom()');await wait(0)
 const code=host.run('currentRoomCode')
 const all=[host,...names.slice(1).map((name,i)=>{
  const d=device(...sizes[i%4],null,i===0?'?room='+code:'')
  equip(d,i+1)
  if(i) d.nodes['input-room'].value=code
  d.nodes['input-pseudo-join'].value=name
  return d
 })]
 // Le dernier invité épuise les tentatives de transaction à sa première arrivée.
 all[15].run(`
  const joinTransaction=rt.runTransaction
  rt.runTransaction=async(...args)=>{
   rt.runTransaction=joinTransaction
   throw new Error('maxretry')
  }
 `)
 const joins=Promise.all(all.slice(1).map(d=>d.run('joinRoom()')))
 await wait(0)
 assert.equal(room.players.length,15)
 await advance(501)
 await joins
 await wait(0)
 assert.equal(room.players.length,16)
 assert.equal(new Set(room.players).size,16)
 assert.equal(Object.keys(room.links).length,16)
 assert.equal(host.nodes['lobby-count'].textContent,'1/16 prêt')
 assert(host.nodes['btn-start-game'].disabled)
 await Promise.all(all.slice(1).map(d=>d.run("$('btn-ready').onclick()")))
 await wait(0)
 all[15].drop();await wait(0)
 assert(host.nodes['btn-start-game'].disabled)
 all[15].back();await wait(0)
 assert.equal(host.nodes['lobby-count'].textContent,'16/16 prêts')
 assert(!host.nodes['btn-start-game'].disabled)
 host.run("$('btn-manage').onclick()")
 assert.equal((host.nodes.roster.innerHTML.match(/class="roster"/g)||[]).length,16)
 await host.run('startGame()')
 await advance(3000)
 assert.equal(room.status,'betting')
 assert.equal(all[15].nodes['bet-progress'].textContent,'0/16 mises validées')
 await Promise.all(all.slice(0,15).map(d=>d.run('mySelectedBet=1;confirmBet()')))
 await wait(0)
 assert.equal(room.status,'betting')
 assert.equal(host.nodes['bet-progress'].textContent,'15/16 mises validées')
 assert(host.nodes['bet-waiting'].innerHTML.indexOf(names[15])<host.nodes['bet-waiting'].innerHTML.indexOf(names[0]))
 await all[15].run('mySelectedBet=1;confirmBet()');await wait(0)
 assert.equal(room.status,'playing')
 assert.equal(room.deckPos,34)
 assert.equal(room.shoe.length,312)
 assert(names.every(p=>room.playerHands[p].length===2))
 if(equipped)for(const d of all){
  assert.equal((d.nodes['mobile-my-cards'].innerHTML.match(/card-front dressed/g)||[]).length,2)
  assert(!d.nodes['mobile-bank-cards'].innerHTML.includes('dressed'))
  assert.equal((d.nodes['table-strip'].innerHTML.match(/other-cards covered/g)||[]).length,16)
 }
 // Des résultats déterministes permettent de tester les quinze destinataires et le bilan.
 const pair=(a,b)=>[a,b].map(value=>({value,suit:'♣'}))
 // Un nouveau départ de chrono remplace aussi celui d'un éventuel 21 initial.
 await advance(1)
 const firstTurn=simTime
 update('rooms/CODE',r=>({...r,turnStart:firstTurn,activeEvent:null,dealerHand:pair('10','8'),
  playerHands:Object.fromEntries(names.map((p,i)=>[p,pair('10',i===15?'7':'9')]))}))
 await wait(0)
 const rows=[]
 host.nodes['distrib-buttons-container'].appendChild=row=>rows.push(row.innerHTML)
 for (let i=0;i<16;i++){
  const p=room.players[i], client=all[names.indexOf(p)]
  assert.equal(room.currentTurnIndex,i)
  assert.equal(client.nodes['turn-position'].textContent,(i+1)+'/16')
  assert.equal(client.nodes['mobile-controls'].style.display,'grid')
  assert.equal((client.nodes['table-strip'].innerHTML.match(/class="seat[ "]/g)||[]).length,16)
  assert.equal(room.turnStart,firstTurn+i*12000)
  assert.equal(client.nodes['turn-indicator'].textContent,'À toi · 12 s')
  assert(host.nodes['table-strip'].innerHTML.includes('--dur:12000ms'))
  await advance(11999)
  assert.equal(room.currentTurnIndex,i)
  assert.equal(client.nodes['turn-indicator'].textContent,'À toi · 1 s')
  await advance(1)
  assert.equal(room.playerStates[p],'stand')
 }
 assert.equal(simTime-firstTurn,192000)
 assert.equal(room.status,'distributing')
 await advance(3400)
 assert.equal(rows.length,15)
 assert(rows.some(s=>s.includes('data-target="'+names[15]+'"')))
 await Promise.all(all.slice(0,15).map(d=>d.run("$('skip-mine').onclick()")))
 await wait(0)
 assert.equal(room.status,'finished')
 assert.equal(Object.keys(room.totals).length,16)
 assert(names.every(p=>room.totals[p].rounds===1))
 assert.equal((all[15].nodes['drink-recap'].innerHTML.match(/class="rrow/g)||[]).length,16)
 if(equipped)for(const d of all){
  assert.equal((d.nodes['drink-recap'].innerHTML.match(/card-print skin/g)||[]).length,32)
  assert(!d.nodes['drink-recap'].innerHTML.includes('other-cards covered'))
  assert.match(d.nodes['drink-recap'].innerHTML,/#0042/)
 }
 // Enregistre les textes du canevas sans déclencher le partage.
 await host.run(`
  const printed=[]
  const context=new Proxy({fillText:(name,x,y)=>printed.push({name,x,y})},{get:(obj,key)=>obj[key]||(()=>({addColorStop(){}}))})
  const canvas={getContext:()=>context,toBlob(){}}
  const createElement=document.createElement
  document.createElement=()=>canvas
  document.fonts={load:()=>Promise.resolve()}
  shareRecap().finally(()=>document.createElement=createElement)
 `)
 assert(names.every(p=>host.run('printed.some(t=>t.name==="'+p+'" && t.y<canvas.height-200)')))
 await host.run('startGame()');await wait(0)
 assert.equal(room.roundNo,2)
 assert.equal(room.players.length,16)
 assert.equal(room.status,'betting')
 assert.equal(errors.length,0)
 console.log(equipped?'PASS 16 clients with Genesis, custom backs and reveals':'PASS 16 clients: simultaneous joins, conflict retry, reconnect, ready, launch, bets, 34 dealt cards, 16 timeouts at 12s, distribution, recap with all names and restart')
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
const started=room.turnStart
await advance(4000)
await a.run("Promise.all([hit(),hit()])");assert.equal(room.deckPos,9)
assert.equal(room.turnStart,started)
assert.equal(a.nodes['turn-indicator'].textContent,'À toi · 8 s')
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
const judge=a.run('judge')
const score=(bet,hand,bank,activeEvent=null)=>judge({bets:{NATH:bet},playerHands:{NATH:hand},activeEvent},'NATH',bank)
const natural=pair('A','K'), twentyOne=pair('10','4','7'), nineteen=pair('10','9')
for(let bet=1;bet<=10;bet++){
 const result=score(bet,natural,nineteen)
 assert.equal(result.kind,'bj')
 assert.equal(result.give,2*bet)
 assert.equal(result.take,0)
 assert.equal(score(bet,natural,twentyOne).give,2*bet)
 assert.equal(score(bet,twentyOne,nineteen).give,bet)
}
const tie=score(3,natural,pair('Q','A'))
assert.equal(tie.kind,'push')
assert.equal(tie.give+tie.take,0)
assert.equal(score(3,twentyOne,natural).take,6)
assert.equal(score(2,natural,pair('10','10','5'),'bank_bust').give,8)
console.log('PASS natural blackjack ×2, bets 1–10, three-card 21, dealer blackjack and tie')
// Nombre à distribuer par NATH, puis valeurs reçues par NATH, MIA et KIM.
// NATH a un blackjack, MIA est à égalité et KIM a doublé sa mise.
const scenarios={
 happy_hour:[40,0,0,40],
 bank_bust:[20,0,0,20],
 miroir:[20,10,0,20],
 sans_pitie:[20,0,10,20],
 tournee:[20,1,1,21],
 roulette:[0,0,0,40],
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
  assert.equal(room.eventResult.rouletteSum,20)
  assert.equal(room.bonusSips.KIM,20)
 }
 if(ev==='miroir')assert.equal(room.eventResult.mirror,10)
 await advance(3200)
 if(ev==='happy_hour'){
  assert(rendered.some(row=>row.includes('data-target="KIM"') && row.includes('reçu · 40') && row.includes('+40 TOUT')))
  await a.run("giveSipTo('NATH',1)")
  await advance(301)
  assert.equal(room.poolToGive.NATH,40)
  await a.run("giveSipTo('KIM',1)")
  await advance(301)
  assert.equal(room.receivedSips.KIM,41)
  assert.equal(room.poolToGive.NATH,39)
  // Même en cas de requête périmée, le solde de l’expéditeur reste la seule limite.
  await a.run("giveSipTo('KIM',40)")
 }else if(ev==='miroir'){
  await a.run("$('skip-mine').onclick()")
 }else if(room.status==='distributing')await a.run('hostForce()')
 await wait(0);assert.equal(room.status,'finished')
 assert.equal(room.totals.NATH.given,ev==='happy_hour'?40:0)
 assert.equal(room.totals.KIM.drank,ev==='happy_hour'?80:kim)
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
await checkReveillon()
await checkSixteen()
await checkSixteen(true)
})().catch(e=>{console.error(e);process.exitCode=1})
