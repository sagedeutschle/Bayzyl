import test from 'node:test';
import assert from 'node:assert/strict';
import { soundMove } from '../../prismet-site/pages/arcade/move-sound.js';
import { engines } from '../../prismet-site/pages/arcade/engines.js';
import { catalog } from '../../prismet-site/pages/arcade/catalog.js';
import go from './go.js';
const games = {...engines, go};
for (const game of catalog) {
  if (game.category === 'Lenses' || game.portable) continue;
  games[game.id] = (await import('../../prismet-site/pages/arcade/games/'+game.id+'.js')).default;
}
const allowed = new Set('slide merge switch flag reveal burst bite turn pencil erase key submit cube wood capture stone drop flip card deal splash hit dice build brick win lose draw coin back select'.split(' '));
const actionMap = {
  go:[{type:'place',index:40},'stone'],
  '2048':[{direction:'left'}, 'slide'],
  'lights-out':[{type:'press',index:10},'switch'],
  minesweeper:[{type:'reveal',index:40},'reveal'],
  sudoku:[{type:'select',index:0},'select'],
  snake:[{type:'start'},'switch'],
  'rubiks-cube':[{type:'turn',move:'R2'},'cube'],
  wordle:[{type:'letter',value:'C'},'key'],
  nonogram:[{type:'cycle',index:0},'pencil'],
  'sliding-15':[{type:'move',index:9},'slide'],
  chess:[{type:'move',from:12,to:28},'wood'],
  reversi:[{type:'place',index:19},'stone'],
  'connect-four':[{type:'drop',column:0},'drop'],
  checkers:[{type:'move',from:40,to:33},'wood'],
  gomoku:[{type:'place',index:0},'stone'],
  'sea-battle':[{type:'fire',index:0},['hit','splash']],
  catan:[{type:'settlement',index:0},'build'],
  solitaire:[{type:'draw'},'card'],
  spider:[{type:'deal'},'deal'],
  'crazy-8':[{type:'draw'},'deal'],
  'brick-bench':[{type:'place'},'brick']
};
function render(id,before,after,action,status) {
  const cues=[], a=structuredClone(before), b=structuredClone(after);
  soundMove(id, before, after, action, status, (name, opts)=>cues.push({name,...opts}));
  assert.deepEqual(before,a);assert.deepEqual(after,b);
  for (const {name, pan=0, pitch=1, strength=1, delay=0} of cues) {
    assert.ok(allowed.has(name),name);
    assert.ok(pan>=-1 && pan<=1, name);assert.ok(pitch>.5 && pitch<1.6, name);
    assert.ok(strength>0 && strength<=1,name);assert.ok(delay>=0 && delay<=1,name);
  }
  return cues;
}
function board(id, state=games[id].initial('9')) {
  return {get state(){return state}, step(action) {
    const engine=games[id], before=state, after=engine.apply(before,action);
    assert.ok(engine.validate(after), id);
    state=after;
    if (JSON.stringify(before)===JSON.stringify(after)) return [];
    return render(id,before,after,action,engine.status(before)===engine.status(after)?'playing':engine.status(after));
  }};
}
test('21 playable engines covered',()=>assert.deepEqual(Object.keys(actionMap).sort(),Object.keys(games).sort()));
for (const [id, [action,names]] of Object.entries(actionMap)) {
  test(id+': real accepted action with unchanged state remaining quiet',()=>{
    const g=board(id), state=g.state;
    assert.deepEqual(render(id,state,state,action,'won'),[]);
    const cues=g.step(action);
    assert.ok([names].flat().includes(cues[0]?.name),JSON.stringify(cues));
    assert.doesNotThrow(()=>soundMove(id,state,g.state,action,'playing',()=>{throw Error('no device')}));
  });
}
test('2048 merge impact, first win only, continuing play',()=>{
  const s=games['2048'].initial('9');s.grid=[1024,1024,0,0,...Array(12).fill(0)];
  const g=board('2048',s), a=g.step({direction:'left'});
  assert.deepEqual(a.map(c=>c.name),['slide','merge','win']);assert.equal(a[1].delay,.12);
  const b=g.state;const later=g.step({direction:'right'});assert.equal(later.length,1);
  assert.deepEqual(render('2048',b,g.state,{direction:'right'},'won').map(c=>c.name),['slide']);
});
test('Minesweeper flags, blocked reveal and mine',()=>{
  const g=board('minesweeper'), flag={type:'flag',index:0};
  assert.equal(g.step(flag)[0].name,'flag');assert.deepEqual(g.step({type:'reveal',index:0}),[]);
  g.step(flag);g.step({type:'reveal',index:0});
  assert.deepEqual(g.step({type:'reveal',index:g.state.mines[0]}).map(c=>c.name),['burst','lose']);
});
test('Wordgame no rejected submission, same taps for all marks until visible win',()=>{
  const g=board('wordle', games.wordle.initial('1',{answer:'crane'}));
  assert.deepEqual(g.step({type:'guess',value:'zzz'}),[]);
  const a=g.step({type:'guess',value:'slate'}), b=g.step({type:'guess',value:'crane'});
  assert.equal(a.length,6);assert.deepEqual(a,b.slice(0,6));assert.equal(b.at(-1).name,'win');assert.ok(b.at(-1).delay>.9);
});
test('Sudoku pencil and erase without a solution oracle',()=>{
  const g=board('sudoku'), index=g.state.puzzle.indexOf(0);
  g.step({type:'select',index});const v=g.state.solution[index];
  const a=g.step({type:'value',value:v});const b=g.step({type:'value',value:v%9+1});
  assert.deepEqual(a,b);assert.equal(a[0].name,'pencil');assert.equal(g.step({type:'value',value:0})[0].name,'erase');
  g.step({type:'notes'});const write={type:'value',value:v};assert.equal(g.step(write)[0].name,'pencil');assert.equal(g.step(write)[0].name,'erase');
});
test('Snake no ticking, a bite, a wall and loss',()=>{
  const g=board('snake',{...games.snake.initial(),apple:106});g.step({type:'start'});const tick={type:'tick'};
  assert.deepEqual(g.step(tick),[]);assert.equal(g.step(tick)[0].name,'bite');
  while(g.state.body[0]%14<13)assert.deepEqual(g.step(tick),[]);
  assert.deepEqual(g.step(tick).map(c=>c.name),['hit','lose']);
});
test('Chess captures, en passant and castling',()=>{
  const run=moves=>{const g=board('chess');return moves.map(([from,to])=>g.step({type:'move',from,to})).at(-1).map(c=>c.name)};
  assert.deepEqual(run([[12,28],[51,35],[28,35]]),['capture']);
  assert.deepEqual(run([[12,28],[48,40],[28,36],[51,35],[36,43]]),['capture']);
  assert.deepEqual(run([[12,28],[48,40],[5,12],[49,41],[6,21],[50,42],[4,6]]),['wood','wood']);
});
test('Automatic moves use post-move piece locations',()=>{
  for(const id of ['chess','checkers','connect-four','reversi','gomoku','sea-battle']) {
    const g=board(id);g.step({type:'difficulty',difficulty:'easy'});const cues=g.step({type:'bot'});
    assert.ok(cues.length,id);assert.notEqual(cues[0].name,'select');
  }
});
test('Reversi placement followed by a flip',()=>{
  assert.deepEqual(board('reversi').step({type:'place',index:19}).map(c=>c.name),['stone','flip']);
});
test('Crazy 8 bot response follows the draw, face-down hand identities never affect sound',()=>{
  const g=board('crazy-8'), before=g.state, action={type:'draw'}, cues=g.step(action);
  assert.equal(cues.length,2);assert.ok(cues[1].delay>0);
  const hidden=structuredClone(g.state);hidden.hands.guest.reverse();
  assert.deepEqual(cues,render('crazy-8',before,hidden,action,'playing'));
});
test('Settler Scramble settlement, road, roll, and turn sounds match actual phases',()=>{
  const g=board('catan');
  for(let i=0;i<4;i++){
    const projection=games.catan.view(g.state);
    const a=[...projection.vertices,...projection.edges].find(item=>item.action).action;
    const cues=g.step(a);assert.equal(cues[0].name,i%2===0?'build':'wood');
  }
  assert.equal(g.step({type:'roll'})[0].name,'dice');
  if(g.state.phase==='moveRobber')g.step(games.catan.view(g.state).hexes.find(i=>i.action).action);
  assert.deepEqual(g.step({type:'end'}).map(c=>c.name),['turn','dice']);
});
test('Local two-player player-two wins receive the same win, solo losses differ',()=>{
  const run=mode=>{const g=board('connect-four');g.step({type:'mode',mode});return [0,1,0,1,0,1,2,1].map(column=>g.step({type:'drop',column})).at(-1).map(c=>c.name)};
  assert.deepEqual(run('local'),['drop','win']);assert.deepEqual(run('bot'),['drop','lose']);
});
test('Sudoku writing a permanent value over notes still uses pencil',()=>{
  const g=board('sudoku'), index=g.state.puzzle.indexOf(0);
  g.step({type:'select',index});g.step({type:'notes'});g.step({type:'value',value:3});g.step({type:'notes'});
  assert.equal(g.step({type:'value',value:5})[0].name,'pencil');
});
test('Checkers promotion and a capture make distinct double and removal cues',()=>{
  const e=games.checkers;
  function custom(dark,light){
    const s=e.initial('9');s.board.fill(null);
    s.board[dark]={player:'dark',kind:'man'};
    s.board[light]={player:'light',kind:'man'};
    assert.ok(e.validate(s)); return board('checkers',s);
  }
  const crown=custom(8,21);
  assert.deepEqual(crown.step({type:'move',from:8,to:1}).map(c=>c.name),['wood','wood']);
  const take=custom(42,33);
  assert.deepEqual(take.step({type:'move',from:42,to:24}).map(c=>c.name),['capture','win']);
});
test('Erase, place and rotate in Brick Bench, no phantom blocked moves',()=>{
  const g=board('brick-bench');assert.deepEqual(g.step({type:'delete'}),[]);
  g.step({type:'place'});assert.equal(g.step({type:'rotate',quarters:1})[0].name,'cube');
  assert.equal(g.step({type:'delete'})[0].pitch,1.3);
});
test('Leftmost and rightmost controls pan toward actual destinations',()=>{
  for(const column of [0,6]) {
    const g=board('connect-four');
    const c=g.step({type:'drop',column})[0];assert.equal(Math.sign(c.pan),column===0?-1:1);
  }
});

test('Go distinguishes a corner capture, a pass and an illegal play',()=>{
  const g=board('go');
  g.step({type:'place',index:1});
  g.step({type:'place',index:0});
  assert.deepEqual(g.step({type:'place',index:9}).map(c=>c.name),['capture']);
  assert.deepEqual(g.step({type:'place',index:9}),[]);
  assert.deepEqual(g.step({type:'pass'}).map(c=>c.name),['back']);
});
