import test from 'node:test';
import assert from 'node:assert/strict';
import go, {area} from './go.js';
const place=(s,index)=>go.apply(s,{type:'place',index});
const pass=s=>go.apply(s,{type:'pass'});
const bot=s=>go.apply(s,{type:'bot'});
function sequence(indices){
 let s=go.initial();
 for(const i of indices){
  const n=i==='pass'?pass(s):place(s,i);
  assert.notEqual(n,s,'illegal setup move '+i+' in '+JSON.stringify(indices));
  assert(go.validate(n));
  s=n;
 }
 return s;
}
test('first player, empty board, open corners, and stable labels',()=>{
 const s=go.initial();
 assert.equal(s.currentPlayer,'black');assert.equal(s.mode,'bot');
 const v=go.view(s);
 assert.equal(v.cells.length,81);assert.equal(v.columns,9);
 assert.equal(v.cells[0].label,'A9 empty');assert.equal(v.cells[80].label,'J1 empty');
 assert.deepEqual(area(s.board),{black:0,white:7.5});
 for(const bad of [-1,81,1.2,undefined,'9',null,NaN])assert.equal(place(s,bad),s);
 const p=place(s,40);assert.equal(place(p,40),p);
 assert.equal(p.currentPlayer,'white');assert.notEqual(p.history,s.history);
});
test('capturing a corner, two stones, and two separate groups in one move',()=>{
 const s=sequence([1,0,9]);assert.equal(s.board[0],null);
 const t=sequence([9,0,10,1,2]);assert.equal(t.board[0],null);assert.equal(t.board[1],null);
 const w=sequence([21,30,29,32,39,80,23,79,33,78,41,77,31]);
 assert.equal(w.board[30],null);assert.equal(w.board[32],null);assert.equal(w.board[80],'white');
});
test('suicide is rejected but a surrounding capture makes liberties first',()=>{
 const blocked=sequence([80,1,79,9]);assert.equal(place(blocked,0),blocked);
 const allowed=sequence([2,1,10,9,18,80,0]);
 assert.equal(allowed.board[0],'black');assert.equal(allowed.board[1],null);assert.equal(allowed.board[9],null);
});
test('immediate ko, one pass, and a successful ko threat with answer',()=>{
 const before=sequence([38,31,30,41,48,49,0,39]);
 const s=place(before,40);
 assert.equal(s.board[39],null);assert.equal(s.board[40],'black');
 assert.equal(place(s,39),s);
 const threat=place(s,79),answer=place(threat,80),retake=place(answer,39);
 assert.notEqual(retake,answer);assert.equal(retake.board[40],null);
 const interrupted=place(pass(s),9);assert.equal(interrupted.passes,0);
});
test('repeating any earlier board is forbidden, including non-immediate positions',()=>{
 const s=sequence([32,7,0,6]);
 const target=place(s,1).history.at(-1);
 const prior={...s,history:[s.history[0],target,...s.history.slice(1)]};
 assert.equal(place(prior,1),prior);
});
test('neutral points between two live boundaries score for neither color',()=>{
 const s=sequence(Array.from({length:9},(_,n)=>[9*n+3,9*n+5]).flat());
 assert.deepEqual(area(s.board),{black:36,white:43.5});
 const end=pass(pass(s));assert.equal(go.status(end),'lost');
 assert.match(go.view(end).message,/White wins/);assert(go.view(end).cells.every(c=>c.disabled));
 assert.equal(place(end,0),end);assert.equal(bot(end),end);assert.equal(pass(end),end);
});
test('black wins with a larger area, ties broken by white 7.5',()=>{
 const s=sequence(Array.from({length:9},(_,n)=>[9*n+4,9*n+5]).flat());
 assert.deepEqual(area(s.board),{black:45,white:43.5});
 assert.equal(go.status(pass(pass(s))),'won');
 assert.match(go.view(pass(pass(s))).message,/Black wins/);
 assert.equal(go.status(pass(pass(go.initial()))),'lost');
});
test('bot chooses an immediate capture, pass is always legal and turn scheduling terminates',()=>{
 const near=sequence([0,1,80]);const taken=bot(near);assert.equal(taken.board[0],null);assert.equal(taken.board[9],'white');
 let s=go.initial(),steps=0;
 while(go.status(s)==='playing'&&steps++<256){
   const next=bot(s);assert(go.validate(next));assert.equal(next.moves,s.moves+1);
   assert.equal(new Set(next.history).size,next.history.length);
   assert.notEqual(next.currentPlayer,s.currentPlayer);s=next;
 }
 assert(s.passes===2);console.log('Bot-v-bot finished at',s.moves,'turns',area(s.board));
});
const neighbors=i=>[i+1,i-1,i+9,i-9].filter(j=>j>=0&&j<81&&Math.abs(j%9-i%9)<=1);
function region(b,i){
 const cells=[i],fringe=new Set();
 for(let n=0;n<cells.length;n++){
   for(const j of neighbors(cells[n])){
    if(b[i]===b[j]){if(!cells.includes(j))cells.push(j);}else fringe.add(j);
   }
 }
 return {cells,fringe:[...fringe]};
}
function legal(s,i){
 if(s.board[i])return;
 const next=[...s.board],c=s.currentPlayer;next[i]=c;
 for(const k of neighbors(i)){
   if(!next[k]||next[k]===c)continue;
   const {cells,fringe}=region(next,k);
   if(fringe.every(j=>next[j]!==null))for(const cell of cells)next[cell]=null;
 }
 if(region(next,i).fringe.every(j=>next[j]!==null))return;
 const key=next.map(x=>x==='black'?'b':x==='white'?'w':'.').join('');
 if(s.history.includes(key))return;
 return next;
}
function referenceArea(b){
 const points={black:0,white:7.5};
 for(let i=0;i<81;i++){
   if(b[i]){points[b[i]]++;continue;}
   const colors=new Set(region(b,i).fringe.map(j=>b[j]));
   if(colors.size===1)points[colors.values().next().value]++;
 }
 return points;
}
test('seeded legal and illegal placements compared with a separate flood fill and area scorer',()=>{
 let seed=3824029,attempts=0,valid=0;
 const next=()=>((seed=Math.imul(seed,48271)>>>0)%81);
 for(let round=0;round<20;round++){
   let s=go.initial();
   for(let ply=0;ply<96;ply++){
    let n=s;
    for(let trial=0;trial<76&&n===s;trial++){
      const i=next(),before=JSON.stringify(s);
      const expected=legal(s,i);
      n=place(s,i);attempts++;
      if(!expected)assert.equal(n,s);else {assert.deepEqual(n.board,expected);valid++;}
      assert.equal(JSON.stringify(s),before);
    }
    if(n===s)n=pass(s);
    assert(go.validate(n));assert.deepEqual(area(n.board),referenceArea(n.board));s=n;
    if(s.passes>1)break;
   }
 }
 console.log('Cross-checked',attempts,'placements,',valid,'legal');
});
test('bot considers an invasion when a second pass would concede the match',()=>{
 const setup=k=>sequence(Array.from({length:9},(_,n)=>[9*n+k,9*n+5]).flat());
 const losing=pass(setup(4)),winning=pass(setup(3));
 const contest=bot(losing),secure=bot(winning);
 assert.equal(contest.passes,0);assert(go.validate(contest));
 assert(area(contest.board).white>area(contest.board).black);
 assert.equal(secure.passes,2);assert(go.validate(secure));assert.equal(go.status(secure),'lost');
});
test('replay accepts captures, opening passes, interleaved passes and post-undo state',()=>{
 const s=sequence(['pass',0,'pass',9,2,1,'pass',18,'pass','pass']);
 assert(go.validate(s));assert(go.validate(JSON.parse(JSON.stringify(s))));
 assert(go.validate(go.apply(s,{type:'mode',mode:'local'})));
 assert(go.validate(sequence([9,0,10,1,2,'pass','pass'])));
});
test('save validation rejects impossible turn orders, passes, repeated boards and invented placements',()=>{
 const s=go.initial(),p=sequence([0,1]),board=s.board.slice();
 board[0]='black';board[1]='white';
 const impossible=sequence([0,1,9]);impossible.board[4]='white';impossible.history[2]='no';
 const invalid=[
   null,{}, {...s,moves:-2},{...s,passes:2},{...s,currentPlayer:'white'},
   {...s,moves:2},{...s,moves:2,history:[...s.history,...s.history,...s.history]},
   {...s,history:[]},{...p,history:['x'.repeat(81),...p.history.slice(1)]},
   {...p,moves:4},{...p,moves:3,currentPlayer:'white'},
   {...p,history:[p.history[0],null,p.history[2]]},
   {...p,moves:1,currentPlayer:'white',history:[p.history[0],p.history[2]]},impossible,
   {...s,board,moves:2,history:[...s.history,'b'+'.'.repeat(80),'wb'+'.'.repeat(79)]},
   {...s,board:Array(81)}, {...p,board:[...p.board.slice(0,-1),'red']},
 ];
 for(const candidate of invalid)assert.equal(go.validate(candidate),false);
});
test('all 81 opening points lead to complete self-play games under the turn budget',()=>{
 let low=Infinity,high=0,total=0;
 for(let i=0;i<81;i++){
  let s=place(go.initial(),i);
  while(s.passes<2&&s.moves<400){
    const n=bot(s);
    assert.equal(n.moves,s.moves+1);assert.notEqual(n.currentPlayer,s.currentPlayer);
    s=n;
  }
  assert.equal(s.passes,2);assert(go.validate(s));assert.deepEqual(area(s.board),referenceArea(s.board));
  low=Math.min(low,s.moves);high=Math.max(high,s.moves);total+=s.moves;
 }
 console.log('All openings completed',total,'turns. Range',low,high);
});
