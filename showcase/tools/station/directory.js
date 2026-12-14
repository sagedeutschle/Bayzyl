import {catalog} from '../../prismet-site/pages/arcade/catalog.js';
import {addresses,globalXZ} from './scene/street-map.js';
import {art} from './images.js';
import {webCabinets} from './stadium.js';

export const games=catalog.filter(g=>g.category!=='Lenses').map(g=>({...g,image:art[g.id]})).concat(webCabinets);
const gameByID=new Map(games.map(g=>[g.id,g]));
// The eleven smaller bays run south to north on the port and starboard sides.
const tenants=[
  ['disc','reversi'],['isles','catan'],['glyph','nonogram'],['weave','wordle'],
  ['shift','sliding-15'],['cube','rubiks-cube'],['deck','solitaire'],['suit','spider'],
  ['coil','snake'],['spark','lights-out'],['sum','2048']
];
export const bays=tenants.map(([id,key])=>{
  const {title,accent}=gameByID.get(key);
  return {id,name:title,accent:parseInt(accent.slice(1),16)};
});
const rooms={
  projects:['brick-bench'],products:['sudoku'],marketing:['connect-four','gomoku'],
  money:['minesweeper'],agents:['chess','checkers'],machines:['sea-battle','crazy-8'],
  ...Object.fromEntries(tenants.map(([id,g])=>[id,[g]]))
};
export const bayFor=game=>Object.keys(rooms).find(id=>rooms[id].includes(game));
for(const game of webCabinets)rooms[bayFor(game.beside)].push(game.id);
export const gamesAt=id=>rooms[id].map(g=>gameByID.get(g));
const wings=[
  ['projects','Creation','shift','cube'],['marketing','Words & lines','weave','glyph'],
  ['agents','Strategy','disc','isles'],['products','Numbers','sum'],
  ['money','Logic & speed','coil','spark'],['machines','Cards & sea','deck','suit']
];
const places=addresses(bays);
export const sectors=wings.map(([id,kind,...shops])=>{
  const {name,accent}=places.find(b=>b.id===id);
  return {id,name,kind,color:'#'+accent.toString(16).padStart(6,'0'),games:[id,...shops].flatMap(gamesAt)};
});
export const resumeKey='prismet.arcade.station.resume.v1';
export function arrival(key,starts,entry){
  if(key==='resume'){
    try {
      const s=JSON.parse(sessionStorage.getItem(resumeKey));
      if(Array.isArray(s)&&s.length===6&&s.every(Number.isFinite)&&s[1]===1.67&&Math.abs(s[0])<66&&s[2]>-137&&s[2]<90&&s[5]>=24&&s[5]<=90)return s;
    } catch{}
  }
  const b=places.find(b=>b.id===key);
  if(!b)return starts[key]||entry;
  const [x,z]=globalXZ(b,0,b.shop?3.8:5.2);
  return [x,1.67,z,-.074,b.yaw,72];
}
