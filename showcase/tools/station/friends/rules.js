// Session-only play chips. Neither game needs a private hand or a saved deck.
export function createTable(game,names,ante=5){
  if(!['duel','blackjack'].includes(game))throw Error('Unknown table');
  if(![5,10,20].includes(ante))throw Error('Choose 5, 10 or 20 play chips.');
  if(!Array.isArray(names)||names.length<2||names.length>4)throw Error('Choose 2 to 4 players.');
  const players=Array.from(names,value=>{
    const name=typeof value==='string'?value.trim():'';
    if(!name||Array.from(name).length>16||/[<>\u0000-\u001f\u007f-\u009f]/u.test(name))
      throw Error('Use 1 to 16 characters without angle brackets.');
    return {name,chips:100};
  });
  return start({game,ante,round:0,turn:0,players});
}

function start({game,ante,round,turn,players}){
  let pot=0;
  const seats=players.map(({name,chips})=>{
    const done=chips<ante;
    if(!done){chips-=ante;pot+=ante;}
    return {name,chips,hand:[],score:0,bust:false,done};
  });
  return {game,ante,round:round+1,phase:'turn',turn,pot,players:seats,winners:[]};
}

export function moves(state){
  if(state.phase==='result')return ['next'];
  if(state.phase!=='turn')return [];
  const played=state.players[state.turn].hand.length>0;
  if(state.game==='duel')return played?['hold','reroll']:['roll'];
  return played?['hit','stand']:['deal'];
}

function randomInt(n){
  const sample=new Uint32Array(1);
  // Ignore the partial interval so every face and card has equal probability.
  do { crypto.getRandomValues(sample); } while(sample[0]>=Math.floor(2**32/n)*n);
  return sample[0]%n;
}

function points(hand){
  // Casino card IDs run 2 through ace in each suit (hearts, diamonds, clubs, spades).
  const ranks=hand.map(card=>card%13+2);
  const low=ranks.reduce((sum,r)=>sum+(r===14?1:Math.min(r,10)),0);
  return low<=11&&ranks.includes(14)?low+10:low;
}

function settle(state,order){
  const {players,ante,pot}=state;
  // Follow the original deal order, including zero-chip seats that paid this ante.
  const participants=order.filter(i=>players[i].hand.length);
  const rank=participants.map(i=>{
    const {bust,hand,score}=players[i];
    if(bust)return -1; // If all bust they share the pot, refunding every ante.
    return state.game==='duel'&&hand[0]===hand[1]?score+12:score;
  });
  const best=Math.max(...rank);
  const winners=participants.filter((_,i)=>rank[i]===best);
  const share=Math.floor(pot/winners.length);
  winners.forEach((i,n)=>{players[i].chips+=share+Number(n<pot%winners.length);});
  state.winners=winners;
  state.pot=0;
  // Rotate priority for opening and splitting odd chips past this round's opener.
  const funded=participants.slice(1).concat(participants[0]).filter(i=>players[i].chips>=ante);
  state.turn=funded[0];
  state.phase=funded.length>1?'result':'over';
}

export function play(state,action,random=randomInt){
  if(!moves(state).includes(action))throw Error('Invalid table move');
  if(action==='next')return start(state);
  const draw=n=>{
    const i=random(n);
    if(!Number.isInteger(i)||i<0||i>=n)throw Error('Invalid random draw');
    return i;
  };
  const players=state.players.map(p=>({...p,hand:[...p.hand]}));
  const next={...state,players,winners:[]};
  const p=players[state.turn];
  if(action==='roll'||action==='reroll'){
    p.hand=[draw(6)+1,draw(6)+1];
    p.score=p.hand[0]+p.hand[1];
    p.done=action==='reroll';
  }else if(action==='deal'||action==='hit'){
    const used=new Set(players.flatMap(s=>s.hand));
    const deck=Array.from({length:52},(_,i)=>i).filter(i=>!used.has(i));
    for(let n=action==='deal'?2:1;n>0;n--)p.hand.push(deck.splice(draw(deck.length),1)[0]);
    p.score=points(p.hand);
    p.bust=p.score>21;
    p.done=p.score>=21;
  }else p.done=true; // Hold or stand.
  if(p.done){
    const order=players.map((_,i)=>(state.turn+1+i)%players.length);
    const seat=order.find(i=>!players[i].done);
    if(seat===undefined)settle(next,order);
    else next.turn=seat;
  }
  return next;
}
