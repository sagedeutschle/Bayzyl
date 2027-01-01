import engine,{botAction} from '../../prismet-site/pages/arcade/games/catan.js';
import assert from 'node:assert/strict';
let turns=0,complete=0;const sums=new Set,faces=new Set;
for(let i=1;i<=18;i++){
 let s=engine.initial(String(2893*i),{difficulty:['gentle','cozy','clever'][i%3]});
 const check=s=>assert.ok(engine.validate(s)&&s.players.every((p,i)=>p.isBot===(i>0))&&(s.phase==='gameOver'||s.currentPlayer===0));
 check(s);
 for(let j=0;j<1500&&s.phase!=='gameOver';j++){
  const m=botAction(s),before=s;s=engine.apply(s,m);assert.notEqual(s,before);check(s);
  const resumed=JSON.parse(JSON.stringify(s));check(resumed);s=resumed;turns++;if(s.lastRoll){sums.add(s.lastRoll[0]+s.lastRoll[1]);faces.add(s.lastRoll.join('-'))}
 }
 if(s.phase==='gameOver')complete++;
}
console.log({complete,turns,sums:sums.size,pairs:faces.size});
assert.equal(complete,18);
assert.equal(sums.size,11);
assert.equal(faces.size,36);
