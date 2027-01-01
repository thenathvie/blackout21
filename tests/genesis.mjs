import assert from 'node:assert/strict'
import * as E from '../club/economy.js'
import * as Art from '../club/art.js'
import * as R from '../club/registry.js'
import {blackjackLook} from '../club/genesis.js'

// Vérifier tous les centièmes de pourcentage au milieu de leur intervalle.
// La première carte de chaque pack supérieur suit la garantie historique.
assert.deepEqual(E.guarantees,[[],[1],[2],[3],[4]])
assert.deepEqual(E.odds,[[70,22,6,1.8,.2],[50,35,11,3.5,.5],[30,40,22,7,1],[15,30,35,17,3],[5,20,35,30,10]])
assert.equal(E.chances(3,3),100)
assert.equal(E.chances(4,4),100)
for(const [i,weights] of E.odds.entries()){
 const counts=[0,0,0,0,0],fixed=E.guarantees[i],p=E.create()
 p.bag[i]=10000
 for(let x=0;x<10000;x++){
  const cards=E.open(p,i,()=>(x+.5)/10000)
  assert.equal(cards.length,E.counts[i])
  for(const [k,r] of fixed.entries())assert.equal(cards[k].r,r)
  for(const c of cards.slice(fixed.length))counts[c.r]++
 }
 const slots=E.counts[i]-fixed.length
 assert.deepEqual(counts,weights.map(w=>Math.round(w*100)*slots))
 assert.equal(E.chances(i,4).toFixed(3),['0.599','1.985','5.852','23.977','100.000'][i])
 console.log('PASS',E.packs[i],slots,'random slots, at least one mythic',E.chances(i,4).toFixed(3)+'%')
}
const at=1798747800000
const winning=[]
for(let seed=0;seed<52000;seed++){
 const j=R.outcome({seed,at})
 if(j>=0)winning.push(j)
}
assert.equal(52000/winning.length,1000)
assert.deepEqual(winning.sort((a,b)=>a-b),Array.from({length:52},(_,j)=>j))
const first=R.nextEdition(null,'LOU',{id:'a',at})
assert.equal(first.item.number,1)
const row={n:1,prints:{'LOU-a':first.item}}
assert.deepEqual(R.nextEdition(row,'LOU',{id:'a',at}).old,first.item)
const second=R.nextEdition(row,'LUC',{id:'b',at:at+10})
assert.equal(second.item.number,2)
const world={c0:{n:2,prints:{'LUC-b':second.item,...row.prints}}}
assert.equal(R.prints(world,0)[0].name,'LOU')
assert.deepEqual(R.mine(world,0,'LUC'),[second.item])
console.log('PASS one winning slot per card, 1 in 1,000 per pack, serials and first discovery')

const p=E.create()
assert(!R.isCreator(null,'NATHAN',p))
assert(!R.isCreator({emailVerified:false},'NATHAN',p))
assert(!R.isCreator({emailVerified:true},'LOU',p))
assert(R.isCreator({emailVerified:true},'NATHAN',p))
const data={players:['NATHAN','LOU','TOM','EVA'],queue:['LUCA','LOU'],
 profiles:{NATHAN:{seat:'a'},LOU:{seat:'b'},TOM:{seat:'c'},EVA:{seat:'d'},LUCA:{seat:'e'}},
 links:{NATHAN:{a:'on'},LOU:{b:'on'},TOM:{c:'on'},LUCA:{e:'on'}}}
const seats={NATHAN:'a',LOU:'b',TOM:'wrong',EVA:'d',LUCA:'e'}
assert.deepEqual(R.recipients(data,seats),['LOU','LUCA'])
const ink='M0 0 L40 123 C0 1 2 3 4 5'
assert(!R.validInk(ink+'<img>'))
const batch=R.giftBatch(data,seats,'ABCD',3,ink,at,'gift')
assert.equal(Object.keys(batch).length,2)
const gift=batch['gifts11/LOU/gift']
const before=p.bag.slice()
assert.equal(E.startPack(p,3,'open','gift',gift).cards.length,E.counts[3])
assert.deepEqual(p.bag,before)
assert.equal(E.startPack(p,0,'x'),null)
const bonus={...first.item,j:0,r:6,coins:0}
assert.equal(E.settlePack(p,'x',bonus),null)
const pack=E.settlePack(p,'open',bonus)
assert(pack.cards.every(c=>p.dedications[c.r+'-'+c.j]===at))
assert.equal(p.signedPrints['0-1'],at)
assert.equal(E.settlePack(p,'open',bonus),null)
assert.equal(E.startPack(p,3,'again','gift',gift),null)
assert.equal(R.availableGifts(p,{gift}).length,0)
assert.equal(p.opened,1)
E.startPack(p,0,'regular')
E.settlePack(p,'regular',{...bonus,number:2})
assert(!p.signedPrints['0-2'])
assert.equal(E.total(p,6),1)
assert.equal(p.genesis[0],1)
console.log('PASS one signed gift per recipient, retry and duplicate protection')

const ace={value:'A',suit:'♠'},king={value:'K',suit:'♣'},hand=[ace,king]
assert.equal(blackjackLook([...hand,king]),null)
assert.equal(blackjackLook([king,king]),null)
assert.deepEqual(blackjackLook(hand),{theme:0,double:false})
p.owned.fill('1'.repeat(52))
E.equip(p,'rarest')
assert.equal(p.faces,'7'+'6'.repeat(51))
assert.deepEqual(blackjackLook(hand,p),{theme:7,double:false})
p.genesis[51]=42
E.equip(p,'rarest')
const deck=E.cosmetics(p)
assert.deepEqual(blackjackLook(hand,deck),{theme:7,double:true})
assert(!JSON.stringify(deck).includes(ink))
assert.equal(Art.face(ace),'')
const room={profiles:{LOU:{deck}},playerHands:{LOU:hand}}
assert.doesNotMatch(Art.mini(room,'LOU',false),/Genesis|#0001|#0042/)
assert.match(Art.mini(room,'LOU',true),/#0001.*#0042/s)
console.log('PASS Genesis equipment, hidden hands, bank, single and double eclipse')

// Seul un tirage personnel ouvre le nouvel onglet. Un classeur ordinaire complet
// et une découverte enregistrée par un autre joueur ne doivent pas le révéler.
assert(!E.hasPrint(null))
assert(!E.hasPrint({...E.create(),owned:Array(5).fill('1'.repeat(52))}))
assert(!E.hasPrint({...E.create(),genesis:{}}))
assert(E.hasPrint(JSON.parse(JSON.stringify(p))))
assert.equal(E.hasPrint({...E.create(),genesis:{51:1}}),true)
assert.doesNotMatch([...E.names,...E.rarities].join(' '),/genesis/i)
const unique=new Set()
for(let j=0;j<52;j++){
 const print=Art.faceArt(6,j,false,1)
 assert.doesNotMatch(print,/genesis|cindex|edition-no/i)
 assert.equal(print.match(/sky-value/g)?.length,1)
 assert(print.includes('class="sky-value">'+E.ranks[j%13]+'</span>'))
 assert(print.includes('class="sky-suit">'+E.suits[Math.floor(j/13)]))
 assert.match(print,/aria-label="[^"]*#0001"/)
 unique.add(print)
}
assert.equal(unique.size,52)
assert.doesNotMatch(Art.mini(room,'LOU',true),/genesis/i)
console.log('PASS personal unlock and 52 distinct, unnamed faces')

// L’avatar est personnel. Une préférence envoyée par la table ne prouve pas l’identité.
const creator=E.create({icon:0,colour:0})
creator.creatorInk=ink
creator.xp=250*41
const ordinary=E.cosmetics(creator)
const royal=E.cosmetics(creator,true)
const render=(deck,verified)=>Art.portrait({deck,icon:0,colour:0},38,['🦊'],[38],verified)
assert(!E.wearsKing(null,true))
assert(!E.wearsKing(creator,false))
assert(E.wearsKing(creator,true))
assert.equal(ordinary.king,undefined)
assert.equal(royal.king,true)
assert(!JSON.stringify(royal).includes(ink))
assert.doesNotMatch(render(royal,false),/royal-face|Le Créateur|founder|seal/)
assert.match(render(royal,true),/Le Créateur · Roi de pique · Niveau 42, 2 étoiles/)
assert.match(render(royal,true),/v-face royal-face/)
assert.doesNotMatch(render(royal,true),/🦊/)
assert.equal(render(royal,true).match(/<span aria-hidden="true" class="cut ring-art"[^>]+>/)[0],
 render(ordinary,false).match(/<span aria-hidden="true" class="cut ring-art"[^>]+>/)[0])
creator.creatorFace=false
const previous=render(E.cosmetics(creator,true),true)
assert.match(previous,/Le Créateur/)
assert.match(previous,/🦊/)
assert.doesNotMatch(previous,/royal-face/)
console.log('PASS exclusive portrait, verified role, normal level frame, stars and previous avatar')
