// 9×9 area rules. Play out disputed groups before passing twice. Repeating
// any earlier board by placing a stone is forbidden (positional superko).
const other=c=>c==='black'?'white':'black';
const adjacent=Array.from({length:81},(_,i)=>[i%9?i-1:-1,i%9<8?i+1:-1,i-9,i+9].filter(j=>j>=0&&j<81));
const code=b=>b.map(c=>c?c[0]:'.').join('');
function chain(b,i){
  const stones=new Set([i]),edges=new Set();
  for(const p of stones)for(const j of adjacent[p]){
    if(b[j]===b[i])stones.add(j);else edges.add(j);
  }
  let liberties=0;
  for(const j of edges)if(!b[j])liberties++;
  return {stones,edges,liberties};
}
function initial(){return {board:Array(81).fill(null),currentPlayer:'black',passes:0,history:['.'.repeat(81)],mode:'bot',moves:0};}
function put(s,i){
  if(!Number.isInteger(i)||i<0||i>=81||s.board[i])return;
  const b=s.board.slice(),c=s.currentPlayer;b[i]=c;
  for(const p of adjacent[i]){
    if(!b[p]||b[p]===c)continue;
    const group=chain(b,p);
    if(!group.liberties)for(const j of group.stones)b[j]=null;
  }
  const mine=chain(b,i);
  if(!mine.liberties||s.history.includes(code(b)))return;
  return {board:b,liberties:mine.liberties};
}
export function area(board){
  const points={black:0,white:7.5},seen=new Set();
  board.forEach((color,i)=>{
    if(color){points[color]++;return;}
    if(seen.has(i))return;
    const {stones,edges}=chain(board,i);
    for(const p of stones)seen.add(p);
    const colors=new Set([...edges].map(j=>board[j]));
    if(colors.size===1)points[board[edges.values().next().value]]+=stones.size;
  });
  return points;
}
function status(s){
  if(s.passes<2)return 'playing';
  const p=area(s.board);
  return p.black>p.white?'won':'lost';
}
function bot(s){
  let best=0,choice={type:'pass'};
  const enemy=other(s.currentPlayer);
  // A second pass settles the score. Secure a win, or keep playing while
  // an invasion, capture or neutral point can improve a losing position.
  const margin=board=>{
    const points=area(board);
    return points[s.currentPlayer]-points[enemy];
  };
  const score=s.passes?margin(s.board):0;
  if(score>0)return choice;
  for(let i=0;i<81;i++){
    const trial=put(s,i);if(!trial)continue;
    const near=adjacent[i],capture=s.board.filter((v,j)=>v&&!trial.board[j]).length;
    if(!capture&&near.every(j=>s.board[j]===s.currentPlayer))continue;
    const gain=s.passes?margin(trial.board)-score:0;
    if(s.passes&&gain<=0)continue;
    const weight=gain*40+capture*20+trial.liberties*.35+(near.some(j=>s.board[j]===enemy)?1.7:0)
      -(trial.liberties===1?9:0)-.16*Math.hypot(i%9-4,Math.floor(i/9)-4)+.4*Math.cos(i*17+s.moves);
    if(weight>best){best=weight;choice={type:'place',index:i};}
  }
  return choice;
}
function apply(s,a){
  if(a.type==='mode'&&['bot','local'].includes(a.mode))return {...s,mode:a.mode};
  if(s.passes>=2)return s;
  if(a.type==='bot')a=bot(s);
  const next={...s,moves:s.moves+1,currentPlayer:other(s.currentPlayer)};
  if(a.type==='pass')return {...next,passes:s.passes+1};
  if(a.type!=='place')return s;
  const trial=put(s,a.index);if(!trial)return s;
  return {...next,board:trial.board,passes:0,history:[...s.history,code(trial.board)]};
}
function validate(s){
  if(!Array.isArray(s?.board)||s.board.length!==81||!s.board.every(x=>[null,'white','black'].includes(x))||
    !Number.isSafeInteger(s.moves)||s.currentPlayer!==(s.moves%2?'white':'black')||
    !['bot','local'].includes(s.mode)||![0,1,2].includes(s.passes)||!Array.isArray(s.history))return false;
  const placements=s.history.length-1;
  if(s.moves<placements+s.passes||s.moves>2*placements+s.passes||
    s.history[0]!=='.'.repeat(81)||s.history.at(-1)!==code(s.board)||
    new Set(s.history).size!==s.history.length)return false;
  // History records placements only. A skipped color between successive
  // boards means a single pass. Two passes would have ended the game.
  // Uniqueness above checks superko so replay needs no growing history.
  const replay=initial();
  let moves=s.passes;
  for(let n=1;n<=placements;n++){
    const key=s.history[n];
    if(typeof key!=='string'||key.length!==81)return false;
    const i=replay.board.findIndex((v,j)=>!v&&key[j]!=='.');
    if(i<0)return false;
    const mover=key[i]==='b'?'black':'white';
    moves+=mover===replay.currentPlayer?1:2;
    replay.currentPlayer=mover;
    const trial=put(replay,i);
    if(!trial||code(trial.board)!==key)return false;
    replay.board=trial.board;
    replay.currentPlayer=other(mover);
  }
  return moves===s.moves;
}
function view(s){
  const done=s.passes>1,p=done?area(s.board):null;
  const message=done?'Black '+p.black+' · White '+p.white+' · '+(p.black>p.white?'Black':'White')+' wins':
    (s.passes?'Pass received · ':'')+(s.currentPlayer==='black'?'Black':'White')+' to play · Two passes score area · White +7.5';
  return {kind:'grid',columns:9,cells:s.board.map((c,i)=>({text:c?'●':'',tone:c||'empty',label:'ABCDEFGHJ'[i%9]+(9-Math.floor(i/9))+' '+(c||'empty'),disabled:!!c||done,action:{type:'place',index:i}})),
    message,controls:done?[]:[{label:'Pass',action:{type:'pass'}},{label:s.mode==='bot'?'Two players':'Play with bot',action:{type:'mode',mode:s.mode==='bot'?'local':'bot'}}]};
}
export default {initial,apply,validate,view,status};
