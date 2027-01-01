import * as E from './economy.js?v=1.1-r4'
import * as Art from './art.js?v=1.1-r4'
import {accounts} from './account.js?v=1.1-r4'
import {genesis,cardTitle} from './genesis.js?v=1.1-r4'
import {prints,serial} from './registry.js?v=1.1-r4'

const fmt=n=>n.toLocaleString('fr-FR')
const act=(id,txt,cls='',off=false)=>`<button type="button" class="${cls}" data-club="${id}" ${off?'disabled':''}>${txt}</button>`
const bar=(n,max)=>`<progress value="${n}" max="${max}" aria-label="Progression"></progress>`
const cash=n=>`<span class="cash"><i>BC</i> ${fmt(n)}</span>`
const paths=['M3 11 12 3 21 11V21H15V14H9V21H3Z','M2 5H22V9A3 3 0 0 0 22 15V19H2V15A3 3 0 0 0 2 9ZM9 12H15M12 9V15','M3 6H14V21H3ZM7 3H21V18H18M6 13L9 10L11 13L9 16Z','M5 3H19V21H5ZM5 6H19M5 18H19M9 12L12 9 15 12 12 15Z']
const views=['home','pass','album','packs']
export function mount(ctx){
 const {$,esc,showScreen,icons,colours,style,toast,now,sound,buzz,burst}=ctx
 let view='home',set=0,suit=0,mode='signin',busy=false,track=0,result=[],seen=0,selection=0
 const a=accounts(ctx,update)
 const g=genesis(ctx,a,update)
 let giftId='',signedPack=false
 const root=$('screen-club'),profile=$('club-profile'),banner=$('club-banner')
 const nav=document.createElement('nav'),dlg=document.createElement('dialog')
 nav.id='club-nav';nav.setAttribute('aria-label','Menu principal')
 dlg.id='club-pop'
 document.body.append(nav,dlg)
 nav.innerHTML=views.map((v,i)=>act(v,`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>${['Accueil','Pass','Classeur','Packs'][i]}`)).join('')
 profile.hidden=banner.hidden=false
 const logo=document.querySelector('#screen-home .brand')
 logo.querySelector('.royal-crest').insertAdjacentHTML('beforebegin',Art.sprite('club',20,174,812,512,'v-crest'))
 const avatar=(s,size,name)=>Art.portrait(s,size,icons,colours,name?g.verify(name,s):g.admin())
 const myDeck=()=>E.cosmetics(a.p,g.admin())
 const wearsKing=()=>E.wearsKing(a.p,g.admin())
 const active=()=>a.p||a.guest
 const show=(html)=>{
  dlg.innerHTML=act('close','×','pop-x')+html
  dlg.querySelector('.pop-x').setAttribute('aria-label','Fermer')
  if(!dlg.open)dlg.showModal()
  dlg.scrollTop=0
 }
 const info=(text)=>{const b=$('v-note');if(b)b.textContent=text;else toast(text)}
 const accountCTA=()=>act('profile',a.user?'Mon compte':'Connexion ou inscription','gold-action')
 const guestNote=()=>a.p?'':`<div class="v-slab">En invité, ton XP reste sur cet appareil. Connecte-toi pour la récupérer et ouvrir tes packs.${accountCTA()}</div>`
 function header(){
  const p=active(),lvl=E.level(p.xp),q=E.pass(E.seasonXP(p))
  profile.innerHTML=act('profile',`${a.p?avatar({...p.style,deck:myDeck()},54):'<span class="guest-spade">♠︎</span>'}<span><b>${a.p?esc(a.name):'Invité'}</b>${a.p?bar(p.xp%250,250):'<small>Mon compte ›</small>'}</span>`,'profile-card')+(a.p?cash(p.coins):act('profile',a.user?'Mon compte':'Connexion','v-line'))
  banner.innerHTML=act('pass',`${Art.sprite('palace',0,95,852,372,'riviera')}<small>SAISON 01</small><strong>Monte Carlo</strong><span>Pass · Niveau ${q.n} ${E.ready(p)&&a.p?'✦':''}</span>${bar(q.progress,q.step)}`)
  for(const id of ['create','join']){
   const picker=$('royal-'+id)
   picker.hidden=!g.admin()
   picker.innerHTML=g.royalPicker()
   $('profile-'+id).hidden=wearsKing()
   const field=$('input-pseudo-'+id)
   if(a.p)field.value=a.name
   if(!a.p&&field.readOnly)field.value=''
   field.readOnly=!!a.p
  }
  nav.querySelector('[data-club="pass"]').classList.toggle('has-prize',!!a.p&&E.ready(p))
  nav.querySelector('[data-club="packs"]').classList.toggle('has-prize',!!a.p&&(p.bag.some(Boolean)||!!p.pendingPack||!!g.list().length))
 }
 function screen(id){
  nav.hidden=!['screen-home','screen-club'].includes(id)
  if(id==='screen-home'){view='home';header()}
  for(const el of nav.children)el.setAttribute('aria-current',el.dataset.club===view?'page':'false')
 }
 function visit(v){
  if(ctx.active())return
  view=v
  if(v==='pass')track=Math.max(1,E.pass(E.seasonXP(active())).n)
  showScreen(v==='home'?'screen-home':'screen-club')
  root.scrollTop=0;update()
 }
 const unlockText='Valide ton adresse, puis choisis ton pseudo. Tu peux aussi continuer en invité.'
 function profilePage(){
  const p=a.p
  if(a.pending)return '<p>Connexion en cours…</p>'+act('home','Retour à l’accueil','v-line')
  if(p){
   const lvl=E.level(p.xp),stat=(n,s)=>`<div><b>${n}</b><small>${s}</small></div>`
   return `<div class="identity">${avatar({...p.style,deck:myDeck()},wearsKing()?116:92)}
    <h2>${esc(a.name)}</h2><p>${g.admin()?'Le Créateur':Art.titles[p.title]} · ${E.prestige[E.tier(lvl)]}</p></div>
    <div class="duo">Niveau permanent ${lvl}<span>${p.xp%250} / 250 XP</span></div>${bar(p.xp%250,250)}
    <p>Une étoile tous les 20 niveaux et un nouveau cadre tous les 120 niveaux jusqu’au cadre Blackout.</p>
    <div class="v-stats">${stat(p.rounds,'Manches')}${stat(p.wins,'Victoires')}${stat(Math.round(100*p.wins/Math.max(1,p.rounds))+' %','Réussite')}${stat(p.bj,'Blackjacks')}${stat(p.best,'Série record')}${stat(p.busts,'Dépassements')}${stat(p.opened,'Packs ouverts')}${stat(E.size(p),'Cartes S1')}${stat(p.owned.filter((_,i)=>E.total(p,i)===52).length+'/5','Collections')}</div>
    ${g.creatorPanel()}<h3>Mon avatar</h3><div class="v-avatars">${icons.map((c,i)=>act('avatar-'+i,c,!wearsKing()&&!p.badge&&i===p.style.icon?'chosen':'')).join('')}</div>
    <p>Le niveau du compte reste acquis après la saison. À la table, les autres joueurs voient ton pseudo, ton prestige et tes cosmétiques équipés. Ton pseudo peut aussi figurer dans leurs classeurs.</p>
    ${act('prizes','Mes équipements','v-line')}${act('logout','Se déconnecter','v-line')}`
  }
  const pseudo=`<label>Pseudo unique<input name="nickname" value="${esc(a.draft||'')}" autocomplete="nickname" required maxlength="12" pattern="[a-zA-Z0-9_\\-]{1,12}" placeholder="A à Z, chiffres, _ ou -"></label>`
  if(a.user){
   return `<h2>${a.user.emailVerified?'Ton pseudo':'Vérifie tes e-mails'}</h2><p>${esc(a.user.email||'')}</p>
    ${a.network?act('check','Réessayer','gold-action'):a.user.emailVerified?`<form id="club-form">${pseudo}<button class="gold-action">Enregistrer mon profil</button></form>`:`<p>${unlockText}</p>${act('check','J’ai confirmé mon adresse','gold-action')}${act('resend','Renvoyer le lien','v-line')}`}
    ${act('logout','Se déconnecter','v-line')}${act('home','Continuer en invité','v-line')}`
  }
  const signup=mode==='signup',reset=mode==='reset'
  return `<h2>${reset?'Mot de passe oublié':signup?'Créer mon compte':'Mon compte'}</h2>
   <p>${a.guest.xp?fmt(a.guest.xp)+' XP sur cet appareil seront ajoutés à ton compte.':'Retrouve tes cartes et ton pass sur tous tes appareils.'}</p>
   <form id="club-form">
    ${signup?pseudo:''}<label>Adresse e-mail<input required type="email" name="email" autocomplete="email" placeholder="toi@exemple.fr"></label>
    ${reset?'':`<label>Mot de passe<input required type="password" minlength="6" name="password" autocomplete="${signup?'new':'current'}-password" placeholder="6 caractères minimum"></label>`}
    <button class="gold-action">${signup?'Créer mon compte':reset?'Envoyer le lien':'Se connecter'}</button>
   </form>
   ${act(signup||reset?'signin':'signup',signup||reset?'Se connecter':'Créer un compte','v-line')}
   ${!reset&&!signup?act('reset','Mot de passe oublié ?','text-link'):''}
   ${act('home','Jouer sans compte','text-link')}`
 }
 function passPage(){
  const p=active(),q=E.pass(E.seasonXP(p)),n=q.n
  const loot=E.rewards.map((r,j)=>{
   const count=typeof r==='number'?0:r.length,idx=E.packId(String(r)),l=j+1,done=l<=p.claimed
   return `<article class="loot ${l===n?'current':''} ${done?'claimed':''}">
     <b>${l}</b><div>${count?`<div class="prize-packs">${Art.artPack(idx).repeat(count)}</div>`:cash(r)}
     <strong>${E.label(r)}</strong>${l===50?'<small>+ Jeton S1</small>':''}
     <small>${done?'✓ Récupéré':l<=n?'Disponible':fmt(E.costs[Math.floor(j/10)])+' XP'}</small></div></article>`
  }).join('')
  return `<div class="v-hero">${Art.sprite('palace',0,95,852,372,'riviera')}<small>SAISON 01</small><h2>Monte Carlo</h2></div>
   <div class="duo">Niveau ${n} / 50 <span>${q.progress} / ${q.step} XP</span></div>
   ${bar(q.progress,q.step)}<p>${now()>=E.END?'Saison terminée':'Jusqu’au 31 mars 2027 · 21 h, Paris'} · ${fmt(E.seasonXP(p))} XP</p>
   <div class="loot-track" tabindex="0" aria-label="Récompenses par niveau">${loot}</div>
   <div class="v-pager">${act('prev','‹')}<span>Balaye pour parcourir les niveaux</span>${act('next','›')}</div>
   ${a.p?act('claim',E.ready(p)?'Tout récupérer':'Tout est récupéré','gold-action',!E.ready(p)):guestNote()}
   <details class="v-slab"><summary>∞　 Après le niveau 50</summary><p>À 15 250 XP, ton jeton Monte Carlo t’attend. Ensuite, gagne un pack Or tous les 500 XP, un Diamant tous les 2 500 XP et un Blackout tous les 5 000 XP. Ces récompenses se cumulent.</p><p>Bonus obtenus · ${q.extra}</p></details>
   <details class="v-slab"><summary>Comment gagner de l’XP ?</summary><p>+50 XP par manche terminée, +30 par victoire, +100 pour un blackjack et +150 toutes les trois victoires consécutives. La même XP fait progresser ton compte et ton pass. La mise ne change rien.</p>
   <p>À chaque niveau de compte, tu gagnes 25 BC. Les paliers de 5, 10, 20, 60 et 120 niveaux ajoutent respectivement un pack Bronze, Argent, Or, Diamant et Blackout.</p></details>`
 }

 function albumPage(){
  const p=a.p||E.create(),size=E.size(p),unlocked=E.hasPrint(p)
  if(set===6&&!unlocked)set=0
  const mine=E.total(p,set)
  const best=E.rarestFaces(p),alreadyEquipped=(size>0||unlocked)&&p.faces===best
  const covered=best.replaceAll('0','').length
  const autoLabel=alreadyEquipped?'✓ Les plus rares équipées':'Équiper les plus rares'
  const tabs=E.names.slice(0,size===260?6:5).map((name,i)=>act('set-'+i,Art.cardback(i)+`<span class="sr-only">${name}</span>`,set===i?'chosen':'')).join('')
  const orbitTab=unlocked?act('set-6','<span aria-hidden="true" class="orbit-tab">✦</span><span class="sr-only">Cartes numérotées</span>',set===6?'chosen':''):''
  const entries=E.ranks.map((rank,i)=>{
   const j=suit*13+i,got=E.has(p,set,j)
   if(set===6&&!got){
    const first=prints(g.world,j)[0]
    return `<button type="button" class="folio missing-gen" data-gen="discover-${j}"><span class="missing">${rank}<small>${E.suits[suit]}︎</small><span>${first?esc(first.name):'?'}</span></span></button>`
   }
   return act('preview-'+j,got?Art.faceArt(set,j,mine===52&&p.foil,p.genesis?.[j])+(p.dedications?.[set+'-'+j]?'<span class="autograph-dot">✎</span>':'')+(p.faces[j]==set+1?'<span class="equipped">✓</span>':''):`<span class="missing">${rank}<small>${E.suits[suit]}︎</small></span>`,'folio',!got)
  }).join('')
  return `<h2>Mon classeur</h2><div class="duo">Monte Carlo <span>${size} / 260</span></div>${bar(size,260)}
   ${a.p?act('rarest',autoLabel,'gold-action',!covered||alreadyEquipped)+'<p>'+(covered?covered+'/52 cartes · Toutes collections confondues':'Ouvre un pack pour obtenir tes premières cartes.')+'</p>':''}
   <div class="v-tabs">${tabs}${orbitTab}</div>
   <div class="duo"><em>${E.names[set]}</em><span>${mine} / 52</span></div>
   <div class="v-suits">${E.suits.map((s,i)=>act('suit-'+i,s+'︎',i===suit?'chosen':'')).join('')}</div>
   <div class="v-grid">${entries}</div>
   ${a.p?act('equip-set',mine===1?'Équiper la carte obtenue':'Équiper les '+mine+' cartes obtenues','gold-action',!mine)+(set===6?'':act('prizes','Dos de carte et autres équipements','v-line'))+act('classic','Revenir au jeu classique','text-link'):guestNote()}
   <p>Les cartes manquantes gardent leur apparence actuelle. Complète les cinq collections pour débloquer Blackout 00/00.</p>`
 }
 function prizes(){
  const p=a.p
  if(set===6)set=0
  show(`<h2>Équipements</h2><p>Choisis une collection pour voir ses récompenses. Touche un objet débloqué pour l’équiper.</p><div class="v-tabs">${E.names.slice(0,E.size(p)===260?6:5).map((n,i)=>act('prize-'+i,Art.cardback(i)+`<span class="sr-only">${n}</span>`,set===i?'chosen':'')).join('')}</div>
   <h3>${E.names[set]} · ${E.total(p,set)}/52</h3>
   ${['badge','back','chip','title','foil'].map((k,i)=>{
    const threshold=[13,26,39,52,52][i],ok=E.total(p,set)>=threshold,yes=k==='foil'?p.foil:p[k]===set+1&&!(k==='badge'&&wearsKing())
    return act('equip-'+k,['Avatar','Dos de carte','Jeton','Titre « '+Art.titles[set+1]+' »','Reflets animés'][i]+(ok?(yes?' ✓':''):' · '+threshold+' cartes'),'v-line',!ok)
   }).join('')}
   ${act('s1chip','Jeton Monte Carlo · Niv. 50'+(p.chip===7?' ✓':''),'v-line',p.claimed!==50)}
   ${act('rookie','Titre Rookie','text-link')}`)
 }
 function packPage(){
  const p=a.p,closed=now()>=E.END
  return `<h2>Mes packs</h2><p>${p?'Monte Carlo · '+p.bag.reduce((a,b)=>a+b,0)+' à ouvrir':'Saison 01 · Monte Carlo'}</p>
   ${p?.closed?`<div class="v-slab">Fin de saison · ${p.closed.packs} packs ouverts automatiquement, ${p.closed.cards} nouvelles cartes et ${p.closed.coins} BC en doublons.</div>`:''}
   ${g.gifts()}${guestNote()}
   <div class="store">${E.packs.map((name,i)=>`<article>
    ${Art.artPack(i)}<div><h3>${name} <small>× ${p?.bag[i]||0}</small></h3>
    <p>${E.packText(i)}</p>
    <div>${act('open-'+i,'Ouvrir','gold-action',!p?.bag[i]||closed||!!p?.pendingPack||g.waiting)}${act('buy-'+i,fmt(E.prices[i])+' BC','v-line',!p||p.coins<E.prices[i]||closed)}</div></div></article>`).join('')}</div>
    ${act('odds','Voir les probabilités et les doublons','v-line')}
    <p>Les BC se gagnent en jouant. Les packs restants seront ouverts automatiquement à la clôture. Les cartes obtenues et ton solde restent à toi.</p>`
 }
 function odds(){
  show(`<h2>Probabilités</h2><p>Par carte, hors cartes garanties. Les colonnes vont de commune (C) à mythique (M).</p>
  <table><tr><th>Pack</th><th>C</th><th>R</th><th>É</th><th>L</th><th>M</th></tr>${E.odds.map((r,i)=>`<tr><th>${E.packs[i]}</th>${r.map(n=>'<td>'+fmt(n)+'%</td>').join('')}</tr>`).join('')}</table>
  <p>Les doublons des cinq raretés du tableau sont convertis en BC. Après cinq doublons consécutifs de la même rareté, la prochaine carte de cette rareté est nouvelle s’il en reste à trouver.</p>
  ${E.rarities.slice(0,5).map((r,i)=>`<div class="duo">${r} <span>${E.refunds[i]} BC</span></div>`).join('')}`)
 }
 function reveal(){
  const best=Math.max(...result.map(c=>c.r))
  const done=seen===result.length
  show(`<h2>${done?'Pack ouvert':E.packs[selection]}</h2><p>${done?result.filter(c=>!c.coins).length+' nouvelles cartes · +'+result.reduce((n,c)=>n+c.coins,0)+' BC':'Touche une carte pour la retourner.'}</p>
   ${signedPack?g.signed(a.p?.autograph):''}
   <div class="opened" style="--shine:${['#f5eede','#6cc3ff','#ce8afa','#ffc554','#ff557a','#eed4ff','#c59bff'][best]}">
   ${result.map((c,i)=>act('flip-'+i,i<seen?Art.faceArt(c.r,c.j,c.r>=3,c.number)+`<small>${c.r===6?serial(c.number):c.coins?'+'+c.coins+' BC':E.names[c.r]}</small>`:Art.cardback(-1),'folio',i<seen)).join('')}</div>
   ${act(done?'close':'all',done?'Terminer':'Tout révéler','gold-action')}`)
 }
 function update(remote=false){
  g.sync();header()
  if(view==='home'||(remote&&view==='profile'&&root.querySelector('form')))return
  const old=root.querySelector('.loot-track')?.scrollLeft,scroll=root.scrollTop
  const title={album:'Saison 01',profile:'Blackout 21',packs:'Boutique',pass:'Blackout Pass'}[view]
  root.innerHTML=`<div class="v-inner"><div class="club-top">${act('home','‹','back-btn')}<b>${title}</b>${cash(a.p?.coins||0)}</div>
   <p id="v-note" role="status">${esc(a.network)}</p>
   ${({album:albumPage,profile:profilePage,packs:packPage,pass:passPage})[view]()}</div>`
  const lane=root.querySelector('.loot-track')
  if(lane){
   const el=lane.children[Math.max(0,track-1)]
   lane.scrollLeft=old??(el.offsetLeft-(lane.clientWidth-el.clientWidth)/2)
  }
  root.scrollTop=scroll
 }
 async function run(fn){
  if(busy)return
  busy=true
  try{await fn()}
  catch(e){const msg=a.error(e);if(dlg.open)dlg.close();info(msg);toast(msg)}
  finally{busy=false}
 }
 root.addEventListener('submit',e=>{
  e.preventDefault()
  const data=new FormData(e.target)
  run(async()=>{
   info('Un instant…')
   if(a.user?.emailVerified)await a.enroll(data.get('nickname'))
   else{
    const current=mode
    await a.submit(current,data.get('email'),data.get('password'),data.get('nickname'))
    if(current==='reset')info('Si ton compte existe, un lien va arriver par e-mail.')
   }
  })
 })

 let finger
 dlg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-club="tear"]'))finger=e.clientX})
 dlg.addEventListener('pointerup',e=>{if(finger!=null&&Math.abs(e.clientX-finger)>35)dlg.querySelector('[data-club="tear"]')?.click();finger=null})
 dlg.addEventListener('close',()=>{finger=null})
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-club]')
  if(!btn||ctx.active()||busy)return
  const [op,key]=btn.dataset.club.split('-'),i=Number(key)
  if(views.includes(op)||op==='profile'){visit(op);return}
  if(['signup','signin','reset'].includes(op)){mode=op;update();return}
  if(op==='set'||op==='suit'){
   if(op==='set'){
    if(i===6){
     if(!E.hasPrint(a.p))return
     const owned=Object.keys(a.p.genesis).map(Number)
     if(!owned.some(j=>Math.floor(j/13)===suit))suit=Math.floor(owned[0]/13)
    }
    set=i
   }else suit=i
   update();return
  }
  if(op==='close'){dlg.close();return}
  if(op==='odds'){odds();return}
  if(op==='prev'||op==='next'){
   const lane=root.querySelector('.loot-track')
   lane.scrollBy({left:(op==='prev'?-1:1)*(lane.children[0].offsetWidth+10)*2,behavior:ctx.quiet()?'instant':'smooth'});return
  }
  run(async()=>{
   if(op==='check')return a.check()
   if(op==='resend'){await a.resend();toast('Lien envoyé.');return}
   if(op==='logout'){mode='signin';set=0;await a.logout();return}
   if(!a.p)return
   if(op==='prizes'||op==='prize'){if(op==='prize')set=i;prizes();return}
   if(op==='preview'){
    if(!E.has(a.p,set,i))return
    const same=Number(a.p.faces[i])===set+1
    const heading=set===6?`<h2>${cardTitle(i)}</h2>`:`<h2>${E.names[set]}</h2><p>${E.rarities[set]}</p>`
    show(`${heading}<div class="big-card">${Art.faceArt(set,i,E.total(a.p,set)===52&&a.p.foil,a.p.genesis?.[i])}</div>${g.record(set,i)}
     ${act((same?'remove':'choose')+'-'+i,same?'Remettre la carte classique':'Équiper cette carte','gold-action')}`)
    return
   }
   if(op==='open'||op==='present'){
    giftId=op==='present'?key:''
    selection=giftId?g.inbox[key]?.tier:i
    if(!E.counts[selection]||a.p.pendingPack)return
    show(`<h2>Pack ${E.packs[selection]}</h2><p>Glisse le doigt ou touche le paquet pour le déchirer.</p>${act('tear',Art.artPack(selection)+'<strong>Ouvrir le pack</strong>','tear')}`)
    return
   }
   if(op==='tear'||op==='resume'){
    const k=selection
    btn.classList.add('tearing');sound.flip();buzz(45)
    let opened
    if(g.enabled||op==='resume'||giftId){
     try{opened=await a.unpack(k,giftId,g.inbox[giftId])}
     catch{throw {userMessage:'Ouverture interrompue. Retourne dans Packs pour réessayer.'}}
    }else{
     const cards=await a.edit(p=>E.open(p,k))
     if(cards)opened={cards,tier:k}
    }
    giftId=''
    if(!opened){dlg.close();update();return}
    result=opened.cards;selection=opened.tier;signedPack=!!opened.gift;seen=0
    if(!ctx.quiet())await new Promise(r=>setTimeout(r,430))
    const special=result.find(c=>c.r===6)
    if(special){await g.cinematic(special);seen=result.length}
    if(dlg.open||special||op==='resume')reveal()
    update();return
   }
   if(op==='flip'||op==='all'){
    if(op==='flip'&&i>=seen&&i<result.length)[result[seen],result[i]]=[result[i],result[seen]]
    seen=op==='all'?result.length:Math.min(result.length,seen+1)
    sound.flip();buzz(20);reveal()
    if(result.slice(op==='all'?0:seen-1,seen).some(x=>x.r>=3)){sound.win();buzz([60,60,90])}
    return
   }
   if(op==='buy'){
    show(`<h2>Pack ${E.packs[i]}</h2>${Art.artPack(i)}<p>${E.packText(i)}</p><p>Chances d’obtenir au moins une légendaire · ${fmt(E.chances(i,3))} %<br>Au moins une mythique · ${fmt(E.chances(i,4))} %</p><p>Solde après achat ${fmt(a.p.coins-E.prices[i])} BC</p>${act('pay-'+i,'Utiliser '+fmt(E.prices[i])+' BC','gold-action')}${act('close','Annuler','text-link')}`)
    return
   }
   if(op==='pay'){
    const ok=await a.edit(p=>E.buy(p,i));dlg.close();update()
    toast(ok?'Pack ajouté !':'Achat indisponible.');return
   }
   if(op==='claim'){
    await a.edit(E.claim);update();sound.win();burst(65);toast('Récompenses récupérées !');return
   }
   if(op==='king'&&g.admin()){
    const equip=!wearsKing()
    await a.edit(p=>{p.creatorFace=equip})
    update();sound.chip();toast(equip?'Roi de pique équipé.':'Avatar précédent rétabli.');return
   }
   if(op==='avatar'){
    if(!Number.isInteger(i)||!icons[i])return
    await a.edit(p=>{p.style.icon=i;p.badge=0;if(g.admin())p.creatorFace=false})
    ctx.changeStyle(a.p.style);update();return
   }
   const apply={rarest:['rarest'],classic:['reset',0],equip:[key,set],choose:['card',set,i],remove:['remove',set,i],s1chip:['chip',7],rookie:['title',-1]}[op]
   if(apply){
    await a.edit(p=>{
     E.equip(p,...apply)
     if(apply[0]==='badge'&&p.badge===apply[1]+1&&g.admin())p.creatorFace=false
    })
    update();sound.chip()
    if(['equip','s1chip','rookie'].includes(op)&&key!=='set')prizes()
    else{dlg.close();toast(op==='rarest'?'Cartes les plus rares équipées !':'Équipement enregistré.')}
   }
  })
 })
 let reported=''
 function finish(code,d,me,kind){
  const id=code+'-'+d.profiles[me]?.seat,mark=id+'-'+d.roundNo
  if(reported===mark)return
  reported=mark
  const xp=a.finish({id,round:d.roundNo,kind})
  const el=$('club-xp');el.hidden=!xp
  if(xp)el.textContent='+'+xp+' XP · '+(a.p?(now()<E.END?'Compte et pass':'Compte'):'Invité · sur cet appareil')
 }
 function publicStyle(){
  if(!a.p)return {}
  const v=style()
  if(a.p.style.icon!==v.icon||a.p.style.colour!==v.colour)a.edit(p=>{p.style={...v}}).catch(()=>{})
  return {deck:myDeck()}
 }
 function canEnter(name){
  if(g.admin()&&busy){toast('Enregistrement en cours…');return false}
  if(a.p&&a.name!==name){toast('Utilise ton pseudo de compte.');return false}
  return true
 }
 function table(d){
  if(d.status!=='finished')$('club-xp').hidden=true
 }
 screen(document.querySelector('.screen.active')?.id||'screen-home')
 update();g.start();a.init()
 return {join:g.join,creator:g.verify,fireworks:g.fireworks,avatar,publicStyle,finish,screen,canEnter,table,face:Art.face,mini:Art.mini,token:Art.token,
  title:(s,name)=>g.verify(name,s)?'Le Créateur':esc(Art.titleOf(s?.deck)),back:d=>d?.deck?.back?Art.cardback(d.deck.back-1):'',
  recards:(d,p)=>Art.mini(d,p,true)}
}
