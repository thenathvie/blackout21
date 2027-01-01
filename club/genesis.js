import * as E from './economy.js?v=1.1-r4'
import * as Art from './art.js?v=1.1-r4'
import {serial,mine,prints,isCreator,validInk,recipients,giftBatch,ticketId,availableGifts} from './registry.js?v=1.1-r4'
const pretty=at=>new Date(at).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric'})
export const cardTitle=j=>['As','2','3','4','5','6','7','8','9','10','Valet','Dame','Roi'][j%13]+' de '+['pique','cœur','carreau','trèfle'][Math.floor(j/13)]
const signed=ink=>validInk(ink)?`<div class="ink"><svg viewBox="90 685 1040 1410" role="img" aria-label="Signature du Créateur"><path pathLength="1" d="${ink}"/></svg><span>Offerte par Le Créateur</span></div>`:''
const button=(key,label,cl='gold-action',disabled=false)=>`<button type="button" class="${cl}" data-gen="${key}" ${disabled?'disabled':''}>${label}</button>`

export function genesis(ctx,a,update){
 const {rt,rdb,esc,toast,$,quiet,sound,buzz}=ctx
 const ref=path=>rt.ref(rdb,path)
 const g={enabled:false,world:{},inbox:{},seats:{},room:'',seat:'',waiting:true}
 const box=document.createElement('dialog')
 box.id='gen-box';document.body.append(box)
 const show=html=>{
  box.innerHTML=button('close','×','gen-x')+html
  box.querySelector('.gen-x').setAttribute('aria-label','Fermer')
  if(!box.open)box.showModal()
  box.scrollTop=0
 }
 const admin=()=>isCreator(a.user,a.name,a.p)
 const verify=(name,s)=>name==='NATHAN'&&!!s?.seat&&g.seats.NATHAN===s.seat
 let detach,account='',registered='',sending=false,guests=[],giftKey='',giftTier=3,running=false
 const prepared=()=>validInk(a.p?.creatorInk)
 // Le lien de configuration ne transmet jamais le tracé au serveur du site.
 let incoming=''
 try{
  if(location.hash.startsWith('#signature=')){
   const code=location.hash.slice(11)
   history.replaceState(null,'',location.pathname+location.search)
   incoming=atob(code)
   if(validInk(incoming))sessionStorage.setItem('b21-autographe',incoming)
  }
  incoming=sessionStorage.getItem('b21-autographe')||''
 }catch{}
 const list=()=>availableGifts(a.p,g.inbox)
 function start(){
  rt.onValue(ref('genesis11'),s=>{
   g.enabled=true;g.waiting=false;g.world=s.val()||{};update(true)
  },()=>{g.waiting=false;g.enabled=false;update(true)})
 }
 function sync(){
  const id=a.p&&a.user?.uid||''
  if(account!==id){
   account=id;detach?.();g.inbox={};registered=''
   if(id){
    let initial=true
    detach=rt.onValue(ref('gifts11/'+a.name),s=>{
     if(id!==account)return
     const prev=g.inbox
     g.inbox=s.val()||{}
     const fresh=list().filter(([key])=>!prev[key])
     if(fresh.length&&!initial){
      sound.win();buzz(35)
      toast('Cadeau de la Maison · Pack '+E.packs[fresh[0][1].tier]+' dans Mes packs !')
     }
     initial=false;update(true)
    },()=>{})
   }
  }
  if(g.enabled&&id&&g.room&&a.name===ctx.room().me&&g.seat&&registered!==g.seat){
   const seat=registered=g.seat
   rt.set(ref('seats11/'+g.room+'/'+a.name),seat).catch(()=>{if(registered===seat)registered=''})
  }
  const b=$('creator-gift')
  if(b)b.hidden=!(admin()&&ctx.room().me===a.name&&g.room)
  if(admin()&&validInk(incoming)&&!prepared()&&!box.open&&!ctx.active()&&!a.pending){
   show('<small>LE CRÉATEUR</small><h2>Ta signature</h2>'+signed(incoming)+'<p>Seuls les destinataires de tes cadeaux recevront ce tracé. Il sera enregistré sur ton compte.</p>'+button('save','Enregistrer ma signature'))
   incoming=''
  }
  if(g.enabled&&a.p?.closed&&!running&&(a.p.autoDraws||a.p.pendingPack?.auto))closeSeason()
 }
 async function closeSeason(){
  running=true
  try{
   while(g.enabled&&a.p?.closed&&(a.p.autoDraws||a.p.pendingPack?.auto)){
    if(a.p.pendingPack&&!a.p.pendingPack.auto)break
    const receipt=await a.unpack(0,'',null,true)
    if(!receipt)break
    if(receipt.cards.length)toast('Une nouvelle carte dans ton classeur !')
   }
  }catch{toast('Fin de saison en attente de synchronisation.')}
  finally{running=false}
 }
 function join(code,seat){
  if(g.room===code&&g.seat===seat)return
  g.room=code;g.seat=seat
  rt.onValue(ref('seats11/'+code),s=>{
   g.seats=s.val()||{}
   if(ctx.room().data)ctx.refresh()
  },()=>{})
  sync()
 }
 function royalPicker(){
  if(!admin())return ''
  const active=E.wearsKing(a.p,true)
  return `<button type="button" class="royal-picker" data-club="king" aria-pressed="${active}">
   <span class="royal-face" aria-hidden="true"></span>
   <span><small>AVATAR EXCLUSIF</small><strong>Roi de pique</strong></span>
   <span class="royal-action">${active?'Retirer':'Équiper'}</span>
  </button>`
 }
 function creatorPanel(){
  if(!admin())return ''
  return `<section class="creator-zone">${royalPicker()}
   <p>Ton titre et ton badge restent actifs avec tous tes avatars. Tu peux offrir un pack signé depuis le salon.</p>
   ${prepared()?signed(a.p.creatorInk):'<p>Active ta signature avec ton lien personnel ou colle ton code ci-dessous.</p><input id="ink-code" aria-label="Code de signature" placeholder="Code de signature" autocomplete="off">'+button('save','Enregistrer ma signature','v-line')}</section>`
 }
 function give(){
  const {data,me}=ctx.room()
  if(!admin()||me!=='NATHAN'||!data||data.status!=='waiting')return
  if(!g.enabled)return toast('Cadeaux en attente de l’activation Firebase.')
  if(!prepared())return toast('Active ta signature dans Mon compte avant de créer une table.')
  if(!verify(me,data.profiles[me]))return toast('Connexion à la table en cours…')
  guests=recipients(data,g.seats)
  giftKey=ticketId()
  show(`<small>LE CRÉATEUR</small><h2>Cadeau de la Maison</h2><p>Un pack signé pour chaque compte connecté à la table. Les invités doivent d’abord se connecter.</p>
    <div class="gift-options">${E.packs.map((n,i)=>button('tier-'+i,Art.artPack(i)+n,'tier')).join('')}</div>
    <p>${guests.map(esc).join(' · ')||'Aucun autre compte connecté.'}</p>
    ${button('confirm','','gold-action',!guests.length)}`)
  chooseTier(giftTier)
 }
 function chooseTier(i){
  giftTier=i
  box.querySelectorAll('.tier').forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)))
  box.querySelector('[data-gen=confirm]').textContent='Offrir '+guests.length+' pack'+(guests.length===1?'':'s')+' '+E.packs[i]
 }
 async function send(){
  if(!admin()||!giftKey||!guests.length)return
  const {data,me}=ctx.room()
  if(me!=='NATHAN'||data?.status!=='waiting'||data.launchAt||!verify(me,data.profiles[me])){box.close();return toast('La table a changé.')}
  const batch=giftBatch(data,g.seats,g.room,giftTier,a.p.creatorInk,rt.serverTimestamp(),giftKey)
  if(guests.length!==Object.keys(batch).length||!guests.every(n=>batch['gifts11/'+n+'/'+giftKey])){
   give();toast('Participants modifiés. Vérifie la liste.');return
  }
  await rt.update(ref('/'),batch)
  giftKey='';box.close();sound.win();toast('Cadeau envoyé à '+guests.length+' joueur'+(guests.length>1?'s':'')+' !')
 }
 document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-gen]')
  if(!btn||sending)return
  const [op,key]=btn.dataset.gen.split('-')
  if(op==='close'){box.close();return}
  if(op==='give'){give();return}
  if(op==='tier'){chooseTier(Number(key));return}
  if(op==='discover'){discover(Number(key));return}
  if(!admin())return
  sending=true
  try{
   if(op==='save'){
    const input=$('ink-code')?.value.trim()||sessionStorage.getItem('b21-autographe')||''
    let ink=input
    if(!validInk(ink)){try{ink=atob(input.split('#signature=').pop())}catch{}}
    if(!validInk(ink))return toast('Vérifie ton code de signature.')
    await a.edit(p=>{p.creatorInk=ink})
    sessionStorage.removeItem('b21-autographe');box.close();update();toast('Signature activée.')
   }
   if(op==='confirm')await send()
  }catch{box.close();toast('Enregistrement impossible. Vérifie ta connexion.')}
  finally{sending=false}
 })
 function discover(j){
  if(!E.hasPrint(a.p))return
  const first=prints(g.world,j)[0]
  show(`<small>✦　${j+1} / 52</small><h2>${cardTitle(j)}</h2><div class="big-card">${Art.faceArt(6,j)}</div>${firstLine(first)}${button('close','Retour au classeur','v-line')}`)
 }
 const firstLine=f=>f?`<div class="discovery"><small>PREMIÈRE DÉCOUVERTE MONDIALE</small><strong>${esc(f.name)}</strong>${pretty(f.at)} · #0001</div>`:'<p>Personne n’a encore découvert cette carte.</p>'
 function record(i,j){
  const p=a.p
  const autograph=p?.dedications?.[i+'-'+j]?signed(p.autograph):''
  if(i!==6)return autograph
  return `<div class="records">${mine(g.world,j,a.name).map(t=>`<div class="copy-record">Exemplaire <b>${serial(t.number)}</b> · ${pretty(t.at)}${p?.signedPrints?.[j+'-'+t.number]?signed(p.autograph):''}</div>`).join('')}${firstLine(prints(g.world,j)[0])}</div>`
 }
 function gifts(){
  const p=a.p
  if(!p)return ''
  if(p.pendingPack)return `<div class="v-slab">Un pack reste à révéler. <button data-club="resume" class="gold-action">Reprendre l’ouverture</button></div>`
  if(p.closed)return ''
  return list().map(([id,t])=>`<section class="gift-in"><div>${Art.artPack(t.tier)}</div><div><small>CADEAU DE LA MAISON</small><h3>Pack ${E.packs[t.tier]}</h3><span>Offert par Le Créateur</span><button class="gold-action" data-club="present-${id}">Ouvrir mon cadeau</button></div></section>`).join('')
 }
 return Object.assign(g,{start,sync,admin,verify,join,royalPicker,creatorPanel,list,gifts,record,signed,firstLine,
  fireworks:data=>fireworks(ctx,data),cinematic:card=>cinematic(ctx,card)})
}

// L'éclipse se joue après la validation du tirage. La fermeture ne relance aucun tirage.
export function cinematic(ctx,card){
 const scene=$('dialog','gen-scene')
 function $(tag,id){const el=document.createElement(tag);el.id=id;document.body.appendChild(el);return el}
 const reduced=ctx.quiet()
 const particles=Array.from({length:44},(_,k)=>{
  const t=k*2.4,r=22+Math.random()*65
  return `<i style="--dx:${Math.cos(t)*r}vmax;--dy:${Math.sin(t)*r}vmax;--delay:${Math.random()*.32}s;--angle:${k*137}deg"></i>`
 }).join('')
 const paths=Array.from({length:11},(_,n)=>{
  let d='M0 0'
  for(let i=1;i<17;i++){
   const x=i*7,y=Math.sin(n*15+i)*i*.33
   d+='L'+x+' '+y
   if(i%4===0)d+='l10 -6 3 2 7 -9 M'+x+' '+y
  }
  return `<path pathLength="1" transform="rotate(${n*32.72})" d="${d}"/>`
 }).join('')
 scene.classList.toggle('still',reduced)
 scene.innerHTML=`<div class="gen-halo"></div><div class="gen-debris">${particles}</div>
  <div class="gen-orbit">${[0,1,2,3,4].map((n)=>`<i style="--k:${n-2}">${Art.cardback(n)}</i>`).join('')}</div>
  <svg class="gen-cracks" aria-hidden="true" viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid slice">${paths}</svg>
  <div class="gen-flare"></div><section><div class="orbit-crown" aria-hidden="true">✦</div>
  <div class="gen-hero">${Art.faceArt(6,card.j,true,card.number)}</div>
  <h2>${cardTitle(card.j)}</h2><span>Exemplaire ${serial(card.number)}</span>
  <em>${card.number===1?'Première découverte mondiale':pretty(card.at)}</em></section>
  <button type="button">${reduced?'Continuer':'Passer'}</button>`
 scene.showModal()
 const btn=scene.querySelector('button')
 scene.setAttribute('aria-label',cardTitle(card.j)+' · '+serial(card.number))
 ctx.silence(true)
 const timers=[]
 const finish=()=>{scene.classList.add('still');btn.textContent='Continuer'}
 if(!reduced){
  ctx.sound.fracture?.()
  timers.push(setTimeout(()=>{ctx.sound.eclipse?.();ctx.buzz([40,65,120])},2020))
  timers.push(setTimeout(finish,4200))
 }
 return new Promise(resolve=>{
  scene.addEventListener('close',()=>{
   timers.forEach(clearTimeout);scene.remove();ctx.silence(false);resolve()
  },{once:true})
  btn.onclick=()=>{if(scene.classList.contains('still'))scene.close();else{timers.forEach(clearTimeout);finish()}}
 })
}
export function blackjackLook(hand,deck){
 if(hand?.length!==2||!hand.some(c=>c.value==='A')||!hand.some(c=>['10','J','Q','K'].includes(c.value)))return null
 const ids=hand.map(c=>Number(deck?.faces?.[E.cardId(c)])||0).map(i=>i>=1&&i<=7&&Number.isInteger(i)?i:0)
 const theme=Math.max(...ids)
 return {theme,double:ids.every(i=>i===7)}
}
function fireworks(ctx,d){
 if(!d||blackjackLook(d.dealerHand))return
 const wins=d.players.map(name=>({name,look:blackjackLook(d.playerHands[name],d.profiles?.[name]?.deck)})).filter(w=>w.look)
 if(!wins.length)return
 wins.sort((a,b)=>Number(b.look.double)-Number(a.look.double)||b.look.theme-a.look.theme)
 const star=wins[0].look
 const el=document.createElement('div')
 el.id='bj-display';el.setAttribute('role','status')
 el.className='bj-theme-'+star.theme+(star.double?' double-gen':'')+(ctx.quiet()?' still':'')
 const glyphs=['♠︎','♣︎','✧','♦︎','♛','◆','✦','✴']
 const colors=['#ffc86a','#5effbd','#74cdff','#ff3c62','#ffce46','#bfeaff','#f8b5ff','#b68bff']
 el.style.setProperty('--beam',colors[star.theme])
 el.innerHTML=`<div class="bj-sun"></div><div class="bj-stars">${Array.from({length:24},(_,n)=>{
  const theme=wins[n%wins.length].look.theme
  return `<b style="--dir:${n*15}deg;--x:${n*4-46}vw;--delay:${(n%4)*.06}s;color:${colors[theme]}">${glyphs[theme]}</b>`
 }).join('')}</div><section><strong>${star.double?'ÉCLIPSE DOUBLE':'BLACKJACK'}</strong>
 ${wins.map(({name,look})=>`<span style="--tone:${colors[look.theme]}">${ctx.esc(name)} · ${look.double?'✦ ✦':E.names[look.theme-1]||'Classique'}</span>`).join('')}</section>`
 document.getElementById('bj-display')?.remove()
 document.body.append(el)
 if(star.double&&!ctx.quiet())ctx.sound.eclipse?.()
 setTimeout(()=>el.remove(),ctx.quiet()?860:1280)
}
