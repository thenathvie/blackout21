import {names,ranks,suits,stars,tier,cardId} from './economy.js?v=1.1-r4'
const dim={court:[500,300],boosters:[1536,1024],decks:[1536,1024],frames:[1122,1402],club:[852,1846],palace:[852,1846]}
export function sprite(pic,x,y,w,h,cl=''){
 const [W,H]=dim[pic]
 const src=new URL('./'+pic+'.webp',import.meta.url).href
 return `<span aria-hidden="true" class="cut ${cl}" style="aspect-ratio:${w}/${h};background-image:url('${src}');background-size:${W/w*100}% ${H/h*100}%;background-position:${100*x/(W-w||1)}% ${100*y/(H-h||1)}%"></span>`
}
export const artPack=i=>sprite('boosters',[114,385,655,925,1198][i],123,225,373,'packart')
const art=(i,front=false)=>sprite('decks',[66,352,640,928,1217][i],front?161:585,253,365,'deckart')
export const cardback=i=>i>=0&&i<5?art(i):`<span class="neutral-back ${i===5?'prism':''}">21</span>`
export const decor=(p,i)=>p.foil?.[i]==='1'
const chipColors=['','#11634e','#274376','#b31c36','#bf8638','#221b3a','#543684','#121a20']
export function token(el,profile){
 const i=profile?.deck?.chip
 if(!Number.isInteger(i)||i<=0||i>=chipColors.length){
  el.classList.remove('token-skin','monte-token')
  el.style.removeProperty('--token-skin')
 }else{
  el.style.setProperty('--token-skin',chipColors[i]);el.classList.add('token-skin')
  el.classList.toggle('monte-token',i===7)
 }
}
export function faceArt(i,j,foil=false,number=0){
 const rank=ranks[j%13],s=suits[Math.floor(j/13)]
 if(i===6){
  const copy=Number.isSafeInteger(number)&&number>0?' · #'+String(number).padStart(4,'0'):''
  const group=Math.floor(j/13)
  return `<span role="img" aria-label="${rank} ${s}${copy}" class="card-print skin6 sky-${group}${rank==='10'?' sky-ten':''}">
   <span class="sky-value">${rank}</span><span class="sky-suit">${s}︎</span>
   <span class="sky-orbit" aria-hidden="true"></span>
  </span>`
 }
 const artCell= i>=0 && j%13>=10 ? sprite('court',Math.min(i,4)*100+1,(12-j%13)*100+1,98,98,'portrait-art') : ''
 const center=j===0 && i>=0 && i<5?art(i,true):`<span class="cindex">${rank}<em>${s}︎</em></span>
 ${artCell||'<span class="cglyph">'+s+'︎</span>'}<span class="cindex inv">${rank}<em>${s}︎</em></span>`
 return `<span role="img" aria-label="${rank} ${s} · ${names[i]||'Classique'}" class="card-print skin${i} ${foil?'prism':''} ${j>=13&&j<39?'red-suit':''}">${center}</span>`
}
export function face(card,deck){
 const j=cardId(card),i=Number(deck?.faces?.[j])-1
 if(!Number.isInteger(i)||i<0||i>6)return ''
 return faceArt(i,j,decor(deck,i),Number(String(deck?.serials||'').split(',')[j]))
}
export function portrait(s,size,icons,colours,creator=false){
 const d=s.deck,lv=Number.isSafeInteger(d?.lvl)&&d.lvl>0?d.lvl:1
 const t=tier(lv),n=stars(lv)
 const f=t===0?0:t+1
 const x=[207,562,918][f%3], y=[300,620,930,1240][Math.floor(f/3)]
 const fArt=sprite('frames',x-154,y-133,308,268,'ring-art')
 // Le choix publié à la table ne vaut pas preuve du rôle.
 const royal=creator===true&&d?.king===true
 const badge=Number(d?.badge)
 const sym=badge>0&&badge<=6&&Number.isInteger(badge)?['♣︎','⚓︎','♦︎','♛','◆','♠︎'][badge-1]:icons[s.icon]||'♠︎'
 const face=royal?'<span class="v-face royal-face"></span>':'<span class="v-face">'+sym+'</span>'
 return `<span class="av leveled${creator?' founder':''}" style="--s:${size}px;--h:${Number(colours[s.colour]||34)}" role="img" aria-label="${creator?'Le Créateur · ':''}${royal?'Roi de pique · ':''}Niveau ${lv}, ${n} étoiles">${fArt}${face}<span class="v-stars">${'★'.repeat(n)}<i>${'☆'.repeat(5-n)}</i></span><b class="v-level">${lv}</b>${creator?'<span class="seal">✓</span>':''}</span>`
}
export function mini(d,p,open){
 const deck=d.profiles?.[p]?.deck, hand=d.playerHands[p]
 if(!hand)return ''
 const backIndex=Number(deck?.back)-1
 const b=Number.isInteger(backIndex)&&backIndex>=0&&backIndex<=5?backIndex:-1
 if(!open)return `<span class="other-cards covered" aria-label="Cartes cachées"><i>${cardback(b)}</i><i>${cardback(b)}</i></span>`
 return `<span class="other-cards">${hand.map(c=>`<i>${face(c,deck)||faceArt(-1,cardId(c))}</i>`).join('')}</span>`
}
export const titles=['Rookie','Le Croupier','La Riviera','Nuit rouge','Sa Majesté','Le Diamant','Blackout']
export const titleOf=d=>Number.isInteger(d?.title)&&titles[d.title]?titles[d.title]:''

