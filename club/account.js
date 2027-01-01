import * as E from './economy.js?v=1.1-r4'
import {ticketId,drawSeed,register,validInk} from './registry.js?v=1.1-r4'
const read=(key,d)=>{try{return JSON.parse(localStorage.getItem(key))??d}catch{return d}}
const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
const guestKey='b21-guest-1'
const norm=s=>s.trim().toUpperCase()
export const valid=s=>/^[A-Z0-9_-]{1,12}$/.test(s)
export function accounts({app,rdb,rt,now,style,changeStyle,toast},refresh){
 let auth,F,session=null,detach,ref,live=false
 const db=path=>rt.ref(rdb,path)
 const a={user:null,name:'',p:null,pending:true,network:'',draft:read('b21-name',''),guest:read(guestKey,E.empty())}
 const guest=()=>read(guestKey,E.empty())
 const apply=snap=>{
  if(!snap?.exists())return
  const obj=snap.val()
  a.p=JSON.parse(obj.state);a.name=obj.name
 }
 function showError(err){
  if(err.userMessage)return err.userMessage
  return ({
   'auth/email-already-in-use':'Cette adresse a déjà un compte. Connecte-toi.',
   'auth/weak-password':'Utilise au moins six caractères.',
   'auth/invalid-email':'Adresse e-mail invalide.',
   'auth/invalid-credential':'Adresse ou mot de passe incorrect.',
   'auth/invalid-login-credentials':'Adresse ou mot de passe incorrect.',
   'auth/wrong-password':'Adresse ou mot de passe incorrect.',
   'auth/user-not-found':'Adresse ou mot de passe incorrect.',
   'auth/network-request-failed':'Vérifie ta connexion.',
   'auth/too-many-requests':'Trop de tentatives. Réessaie plus tard.',
   'auth/operation-not-allowed':'La connexion par e-mail est désactivée.',
   'auth/unauthorized-domain':'Domaine non autorisé par Firebase.'
  })[err.code]||'Connexion au compte indisponible. Le mode invité reste accessible.'
 }
 a.error=showError
 function syncGuest(){
  a.guest=guest()
  if(!a.p)refresh()
 }
 addEventListener('storage',e=>{if(e.key===guestKey)syncGuest()})
 const lockError=()=>{throw {userMessage:'Le coffre privé est indisponible. Tu peux toujours jouer en invité.'}}
 // Ce chemin réservé ne contient aucune donnée. Refuser toute sauvegarde si les règles publiques sont toujours actives.
 async function checkPrivacy(){
  try{await rt.get(db('b21PrivateGuard'));lockError()}
  catch(e){if(!/permission[_ ]denied/i.test(e.message||e.code||''))throw e}
 }
 async function mutate(fn,first='',ticket=null){
  const dest=ref
  if(!dest||!a.user?.emailVerified||!live||(!first&&!a.p))lockError()
  let out
  const result=await rt.runTransaction(dest,row=>{
   if(!row&&!first)return
   if(row&&first&&row.name!==first)return
   const p=row?JSON.parse(row.state):E.create(style())
   E.expire(p,now())
   out=fn(p)
   const next={...row,name:row?.name||first,state:JSON.stringify(p)}
   if(ticket&&out?.id===ticket.id)next.draw={...ticket,at:rt.serverTimestamp()}
   return next
  },{applyLocally:false})
  if(!result.committed||dest!==ref)lockError()
  apply(result.snapshot)
  return out
 }
 a.edit=mutate
 // Réserver le contenu avant la révélation. Après une coupure, reprendre
 // le même tirage et ne jamais consommer une seconde fois le pack.
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 let nextDraw=0
 a.unpack=async(tier,giftId='',gift=null,auto=false)=>{
  const dest=ref,owner=a.name
  if(!a.p||!live||!dest||(giftId&&!validInk(gift?.ink)))lockError()
  if(!a.p.pendingPack){
   if(nextDraw>Date.now())await delay(nextDraw-Date.now())
   if(ref!==dest)lockError()
   const t={id:ticketId(),seed:drawSeed()}
   const pending=await mutate(p=>{
    if(p.pendingPack)return p.pendingPack
    if(!auto)return E.startPack(p,tier,t.id,giftId,gift)
    if(!p.autoDraws)return null
    p.autoDraws--
    return p.pendingPack={id:t.id,tier:0,gift:0,cards:[],auto:true}
   },'',t)
   if(!pending)return null
   nextDraw=Date.now()+500
  }
  // Relire la date validée par Firebase, jamais l'estimation locale de serverTimestamp.
  const row=(await rt.get(dest)).val()
  if(ref!==dest||!row?.draw)lockError()
  const draw=row.draw,pending=JSON.parse(row.state).pendingPack
  if(!pending||pending.id!==draw.id)return null
  const bonus=await register(rt,rdb,owner,draw)
  if(ref!==dest)lockError()
  return mutate(p=>E.settlePack(p,draw.id,bonus))
 }
 // Garder le profil en cache dès la première lecture, y compris pendant
 // la réservation du pseudo et la reprise immédiate de l’XP invité.
 function watch(dest){
  return new Promise((resolve,reject)=>{
   let first=true
   detach=rt.onValue(dest,s=>{
    if(first){first=false;resolve(s);return}
    if(dest!==ref||!s.exists())return
    apply(s);refresh(true)
   },err=>{
    if(first){reject(err);return}
    if(dest!==ref)return
    live=false;a.network='Synchronisation interrompue.';refresh()
   })
  })
 }
 async function mergeGuest(){
  const g=guest()
  if(!g.xp||!a.p)return
  await mutate(p=>{
   p.imports??={}
   if(p.imports[g.key])return
   p.imports[g.key]=true
   E.credit(p,g.xp)
   for(const k of ['wins','rounds','bj','busts'])p[k]+=g[k]
   p.best=Math.max(p.best,g.best);p.seen={...g.seen,...p.seen}
  })
  if(guest().key===g.key)write(guestKey,E.empty())
  a.guest=guest()
 }
 a.enroll=async raw=>{
  const name=norm(raw)
  if(!valid(name))throw {userMessage:'Pseudo de 1 à 12 caractères, lettres A à Z, chiffres, tiret ou _.'}
  if(!a.user?.emailVerified||!live||!ref)lockError()
  try{await rt.set(db('namesV1/'+name),a.user.uid)}
  catch(e){if(/permission/i.test(e.message))throw {userMessage:'Ce pseudo est indisponible. Choisis-en un autre.'};throw e}
  await mutate(()=>{},name)
  write('b21-name','');a.draft=''
  await mergeGuest()
  refresh()
 }
 const queueKey=uid=>'b21-rounds-'+uid
 let saving=false
 async function flush(){
  if(saving||!a.p||!live)return
  const key=queueKey(a.user.uid)
  saving=true
  try{
   while(read(key,[]).length){
    const events=read(key,[])
    await mutate(p=>{
     for(const e of events)E.finish(p,e)
    })
    write(key,read(key,[]).filter(e=>!events.some(item=>item.id===e.id&&item.round===e.round)))
    if(read(key,[])[0]?.id===events[0].id&&read(key,[])[0]?.round===events[0].round)break
   }
  }catch{toast('XP en attente de synchronisation.')}
  finally{saving=false}
 }
 addEventListener('online',flush)
 a.finish=e=>{
  if(!a.p){
   const g=guest()
   E.expire(g,now())
   g.key??=crypto.randomUUID()
   const xp=E.finish(g,e)
   if(xp){a.guest=g;if(!write(guestKey,g))toast('Stockage local indisponible.')}
   return xp
  }
  const key=queueKey(a.user.uid),events=read(key,[])
  const projected=JSON.parse(JSON.stringify(a.p))
  events.forEach(x=>E.finish(projected,x))
  const xp=E.finish(projected,e)
  if(!xp)return 0
  if(!write(key,[...events,e]))mutate(p=>E.finish(p,e)).catch(()=>toast('XP non enregistrée.'))
  else flush()
  return xp
 }
 async function load(user){
  const token=session={}
  detach?.();ref=null;live=false
  Object.assign(a,{pending:true,user,name:'',p:null,network:''})
  try{
   if(!user?.emailVerified)return
   await user.getIdToken(true)
   await checkPrivacy()
   if(token!==session)return
   const dest=ref=db('accountsV1/'+user.uid)
   const s=await watch(dest)
   if(token!==session)return
   live=true
   if(s.exists()){
    apply(s);changeStyle(a.p.style)
    if(!a.p.closed&&now()>=E.END)await mutate(()=>{})
    await mergeGuest();await flush()
   }
  }catch(e){if(token===session)a.network=showError(e)}
  finally{if(token===session){a.pending=false;refresh()}}
 }
 a.check=async()=>{
  if(!auth?.currentUser)return
  await F.reload(auth.currentUser)
  await load(auth.currentUser)
  if(!a.user.emailVerified)toast('Adresse non confirmée. Ouvre le lien reçu par e-mail.')
 }
 a.submit=async(mode,email,password,name)=>{
  if(!auth)lockError()
  if(mode==='reset'){await F.sendPasswordResetEmail(auth,email);return}
  if(mode==='signup'){
   a.draft=norm(name)
   if(!valid(a.draft))throw {userMessage:'Pseudo invalide. Utilise A-Z, 0-9, _ ou -.'}
   write('b21-name',a.draft)
   const {user}=await F.createUserWithEmailAndPassword(auth,email,password)
   await F.sendEmailVerification(user)
  }else await F.signInWithEmailAndPassword(auth,email,password)
 }
 a.resend=()=>F.sendEmailVerification(auth.currentUser)
 a.logout=()=>F.signOut(auth)
 let endTimer,closing=false
 async function checkEnd(){
  clearTimeout(endTimer)
  const left=E.END-now()
  if(left>0){endTimer=setTimeout(checkEnd,Math.min(left,86400000));return}
  if(closing||!a.p||a.p.closed||!live)return
  closing=true
  try{await mutate(()=>{});refresh()}
  catch{endTimer=setTimeout(checkEnd,60000)}
  finally{closing=false}
 }
 a.init=async()=>{
  checkEnd()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkEnd()})
  try{
   F=await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js')
   auth=F.getAuth(app)
   F.onAuthStateChanged(auth,load)
  }catch(e){a.pending=false;a.network=showError(e);refresh()}
 }
 return a
}
