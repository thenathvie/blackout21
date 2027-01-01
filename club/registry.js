// Une série indépendante par valeur et couleur. Le premier tirage porte le numéro 1.
export const serial=n=>'#'+String(n).padStart(4,'0')
export const ticketId=()=>crypto.randomUUID().replaceAll('-','')
export function drawSeed(){
 const x=new Uint32Array(1)
 do crypto.getRandomValues(x);while(x[0]>=Math.floor(2**32/260000)*260000)
 return x[0]%260000
}
export function outcome(draw){
 if(!draw||!Number.isSafeInteger(draw.at)||!Number.isInteger(draw.seed))throw Error('Ticket incomplet')
 const slot=(draw.seed+draw.at)%260000
 return slot<52?slot:-1
}
export const prints=(world,j)=>Object.values(world?.['c'+j]?.prints||{}).sort((a,b)=>a.number-b.number)
export const mine=(world,j,name)=>prints(world,j).filter(t=>t.name===name)
export function nextEdition(data,name,draw){
 const key=name+'-'+draw.id
 const old=data?.prints?.[key]
 if(old)return {old}
 const number=(data?.n||0)+1
 const item={name,number,at:draw.at}
 return {item,updates:{n:number,['prints/'+key]:item}}
}
// Firebase refuse un compteur périmé, un écrasement ou un deuxième reçu pour le même ticket.
// Le compteur et le reçu sont écrits ensemble. Une reprise retrouve le numéro déjà attribué.
export async function register(rt,db,name,draw){
 const j=outcome(draw)
 if(j<0)return null
 const ref=rt.ref(db,'genesis11/c'+j)
 let lastError
 for(let retry=0;retry<16;retry++){
  const data=(await rt.get(ref)).val()
  const {item,updates,old}=nextEdition(data,name,draw)
  if(old)return {...old,j,r:6,coins:0}
  try{
   await rt.update(ref,updates)
   return {...item,j,r:6,coins:0}
  }catch(e){
   if(lastError?.number===item.number)throw e
   lastError={e,number:item.number}
   await new Promise(resolve=>setTimeout(resolve,35+Math.random()*90))
  }
 }
 throw lastError.e
}
export function validInk(s){
 return typeof s==='string'&&s.length>20&&s.length<1400&&/^[MCQL0-9 ,.-]+$/.test(s)
}
export const availableGifts=(p,inbox)=>Object.entries(inbox||{}).filter(([id])=>!p?.usedGifts?.[id])
 .sort((a,b)=>a[1].at-b[1].at)
export function isCreator(user,name,profile){
 return !!(profile&&user?.emailVerified&&name==='NATHAN')
}
export function recipients(data,verified){
 return [...new Set([...(data?.players||[]),...(data?.queue||[])])].filter(name=>
  name!=='NATHAN'&&verified?.[name]&&verified[name]===data.profiles?.[name]?.seat&&
  Object.values(data.links?.[name]||{}).includes('on'))
}
export function giftBatch(data,seats,room,tier,ink,at,id){
 if(!validInk(ink)||tier<0||tier>4||!Number.isInteger(tier)||!seats?.NATHAN||seats.NATHAN!==data.profiles?.NATHAN?.seat)throw Error('Cadeau non autorisé')
 return Object.fromEntries(recipients(data,seats).map(n=>['gifts11/'+n+'/'+id,{at,room,tier,ink,seat:seats[n]}]))
}
