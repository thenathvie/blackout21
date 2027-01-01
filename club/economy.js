// Saison 1, heures civiles à Paris. Les gains sont entiers et indépendants de la mise.
export const START=Date.parse('2026-12-31T21:00:00+01:00'), END=Date.parse('2027-03-31T21:00:00+02:00')
export const names=['Classic Club','Blue Velvet','Red District','Golden Empire','Black Diamond','Blackout 00/00','✦']
export const rarities=['Commune','Rare','Épique','Légendaire','Mythique','Secrète','Numérotée']
export const packs=['Bronze','Argent','Or','Diamant','Blackout']
export const prices=[100,250,500,1000,2000], counts=[3,5,7,10,15], refunds=[5,15,40,100,250]
export const odds=[[70,22,6,1.8,.2],[50,35,11,3.5,.5],[30,40,22,7,1],[15,30,35,17,3],[5,20,35,30,10]]
export const guarantees=[[],[1],[2],[3],[4]]
export function packText(i){
 const fixed=guarantees[i],n=fixed.length,s=n>1?'s':''
 return counts[i]+' cartes'+(n?' · '+n+' '+rarities[fixed[0]].toLowerCase()+s+' garantie'+s:'')
}
export const chances=(i,r)=>guarantees[i].includes(r)?100:100*(1-(1-odds[i][r]/100)**(counts[i]-guarantees[i].length))
export const prestige=['Bronze','Argent','Or','Platine','Diamant','Émeraude','Rubis','Améthyste','Obsidienne','Holographique','Blackout']
export const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'], suits=['♠','♥','♦','♣']
export const cardId=c=>13*suits.indexOf(c.suit)+ranks.indexOf(c.value)
export const level=x=>1+Math.floor(x/250)
export const tier=n=>Math.min(10,Math.floor(n/120))
export const stars=n=>Math.min(5,Math.floor(n/20)-6*tier(n))
export const costs=[125,200,300,400,500]
export const rewards=[
 'B',100,'B',150,'A','B',150,'BB',200,'O',
 'A',200,'BB',250,'O',200,'AA',250,'O','D',
 'BB',250,'A','AA','OO','BBB',300,'AA','O','X',
 350,'AAA','O',400,'D','OO',400,'D',500,'XX',
 'OO',500,'D','OOO','DD',750,'X','DD',1000,'XXX'
]
export const pass=x=>{
 let n=0
 while(n<50 && x>=costs[Math.floor(n/10)]){x-=costs[Math.floor(n/10)];n++}
 return {n,step:n===50?500:costs[Math.floor(n/10)],progress:n===50?x%500:x,extra:n===50?Math.floor(x/500):0}
}
export const packId=r=>'BAODX'.indexOf(r[0])
export const label=r=>typeof r==='number'?r+' BC':(r.length>1?r.length+' packs ':'Pack ')+packs[packId(r)]
export const empty=()=>({xp:0,rounds:0,wins:0,bj:0,busts:0,run:0,best:0,seen:{}})
export const create=(style={icon:0,colour:0})=>({...empty(),style,coins:250,opened:0,claimed:0,extra:0,
 bag:[3,1,0,0,0],owned:Array(5).fill('0'.repeat(52)),dupes:[0,0,0,0,0],faces:'0'.repeat(52),back:0,chip:0,title:0,badge:0,foil:true})
export const total=(p,i)=>i===6?Object.keys(p.genesis||{}).length:i===5?(size(p)===260?52:0):p.owned[i].split('1').length-1
// Le déblocage suit le compte, jamais les découvertes des autres joueurs.
export const hasPrint=p=>!!p&&total(p,6)>0
export const size=p=>p.owned.reduce((n,_,i)=>n+total(p,i),0)
export const has=(p,i,j)=>i===6?!!p.genesis?.[j]:i===5?size(p)===260:p.owned[i]?.[j]==='1'
export const at=(s,j,c)=>s.slice(0,j)+c+s.slice(j+1)
export function award(p,r){
 if(typeof r==='number')p.coins+=r
 else p.bag[packId(r)]+=r.length
}
// La progression du compte continue après la clôture du premier pass.
export const seasonXP=p=>p.closed?.xp??p.xp
export function ready(p){const {n,extra}=pass(seasonXP(p));return n>p.claimed||extra>p.extra}
export function claim(p){
 if(p.closed)return
 const {n,extra}=pass(seasonXP(p))
 while(p.claimed<n)award(p,rewards[p.claimed++])
 while(p.extra<extra){
  p.extra++;award(p,'O')
  if(!(p.extra%5))award(p,'D')
  if(!(p.extra%10))award(p,'X')
 }
}
export function credit(p,xp){
 const old=level(p.xp)
 p.xp+=xp
 if(!p.bag)return
 for(let l=old+1;l<=level(p.xp);l++){
  p.coins+=25
  if(p.closed)continue
  ;[5,10,20,60,120].forEach((d,i)=>{if(l%d===0)p.bag[i]++})
 }
}
// Une même manche peut être notifiée plusieurs fois, y compris au retour d'une coupure.
export function finish(p,e){
 if(!['bj','win','lose','push','bust'].includes(e.kind)||e.round<1||e.round<=(p.seen[e.id]||0))return 0
 if(Object.keys(p.seen).length>=256 && !p.seen[e.id])delete p.seen[Object.keys(p.seen)[0]]
 p.seen[e.id]=e.round
 const bj=e.kind==='bj',win=e.kind==='win'||bj
 p.rounds++;if(win)p.wins++;if(bj)p.bj++;if(e.kind==='bust')p.busts++
 p.run=win?p.run+1:0;p.best=Math.max(p.best,p.run)
 const xp=50+30*win+100*bj+(p.run && p.run%3===0?150:0)
 credit(p,xp)
 return xp
}
export function buy(p,i){
 if(!Number.isInteger(i)||!prices[i]||p.coins<prices[i]||p.closed)return false
 p.coins-=prices[i];p.bag[i]++;return true
}
export const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
export function open(p,i,random=roll){
 if(!Number.isInteger(i)||!p.bag[i]||p.closed)return null
 p.bag[i]--;p.opened++
 const out=[]
 for(let k=0;k<counts[i];k++){
  // Comme en V1, seule la première carte des packs supérieurs est garantie.
  let r=guarantees[i][k]
  if(r===undefined){
   let x=random()*100
   r=0
   while(r<4 && x>=odds[i][r])x-=odds[i][r++]
  }
  let j=Math.floor(random()*52)
  if(p.dupes[r]>=5 && total(p,r)<52){
   const rest=Array.from({length:52},(_,a)=>a).filter(a=>!has(p,r,a))
   j=rest[Math.floor(random()*rest.length)]
  }
  const coins=has(p,r,j)?refunds[r]:0
  if(coins){p.coins+=coins;p.dupes[r]=Math.min(5,p.dupes[r]+1)}
  else{p.owned[r]=at(p.owned[r],j,'1');p.dupes[r]=0}
  out.push({r,j,coins})
 }
 return out
}
export function expire(p,now){
 if(p.closed||now<END)return
 if(!p.bag){p.closed={xp:p.xp};return}
 claim(p)
 const coins=p.coins,last=size(p),n=p.opened
 for(let i=0;i<5;i++)while(p.bag[i])open(p,i)
 p.closed={xp:p.xp,packs:p.opened-n,cards:size(p)-last,coins:p.coins-coins}
 p.autoDraws=p.closed.packs
}
export function startPack(p,i,id,giftId='',gift=null){
 if(p.pendingPack||p.closed)return null
 if(giftId){
  if(!gift||gift.tier!==i||p.usedGifts?.[giftId]||!counts[i])return null
  p.bag[i]++
 }
 const cards=open(p,i)
 if(!cards)return null
 if(giftId){
  p.usedGifts??={};p.usedGifts[giftId]=true
  p.dedications??={};p.autograph=gift.ink
  for(const c of cards)p.dedications[c.r+'-'+c.j]=gift.at
 }
 return p.pendingPack={id,cards,tier:i,gift:giftId?gift.at:0}
}
export function settlePack(p,id,bonus){
 const current=p.pendingPack
 if(!current||current.id!==id)return null
 if(bonus){
  p.genesis??={};p.genesis[bonus.j]??=bonus.number
  if(current.gift){
   p.dedications['6-'+bonus.j]=current.gift
   p.signedPrints??={};p.signedPrints[bonus.j+'-'+bonus.number]=current.gift
  }
  current.cards.push(bonus)
 }
 delete p.pendingPack
 return current
}
// Un emplacement par valeur et par couleur. Les collections vont de
// commune à mythique, puis la collection secrète couvre tout le jeu.
export function rarestFaces(p){
 const secret=total(p,5)===52
 return Array.from({length:52},(_,j)=>{
  if(has(p,6,j))return '7'
  if(secret)return '6'
  for(let i=p.owned.length-1;i>=0;i--)if(has(p,i,j))return String(i+1)
  return '0'
 }).join('')
}
export function equip(p,key,i,j){
 if(key==='rarest'){p.faces=rarestFaces(p);return}
 if(key==='reset'){p.faces='0'.repeat(52);p.back=0;p.chip=0;return}
 if(key==='chip'&&i===7&&p.claimed===50){p.chip=7;return}
 if(key==='title'&&i===-1){p.title=0;return}
 if(!Number.isInteger(i)||i<0||i>6)return
 const n=total(p,i)
 if(key==='card'&&Number.isInteger(j)&&j>=0&&j<52&&has(p,i,j))p.faces=at(p.faces,j,String(i+1))
 if(key==='remove'&&Number.isInteger(j)&&j>=0&&j<52)p.faces=at(p.faces,j,'0')
 if(key==='set')p.faces=Array.from(p.faces,(v,k)=>has(p,i,k)?String(i+1):v).join('')
 if(i===6)return
 if(key==='badge'&&n>=13)p.badge=i+1
 if(key==='back'&&n>=26)p.back=i+1
 if(key==='chip'&&n>=39)p.chip=i+1
 if(key==='foil'&&n===52)p.foil=!p.foil
 if(key==='title'&&n===52)p.title=i+1
}
// L’avatar est activé par défaut pour le compte vérifié. Le choix précédent reste disponible.
export const wearsKing=(p,creator)=>creator===true&&!!p&&p.creatorFace!==false
export function cosmetics(p,creator=false){
 return {faces:p.faces,back:p.back,chip:p.chip,title:p.title,badge:p.badge,lvl:level(p.xp),
  ...(wearsKing(p,creator)?{king:true}:{}),
  serials:Array.from(p.faces,(v,k)=>v==='7'&&p.genesis?.[k]||0).join(','),
  foil:names.map((_,i)=>p.foil&&total(p,i)===52?'1':'0').join('')}
}
