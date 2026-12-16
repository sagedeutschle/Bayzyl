import test from 'node:test';
import assert from 'node:assert/strict';
import {createTable,moves,play} from './rules.js';

const names=['Jules','Rae','Jay','Alex'];
const chips=s=>s.players.map(p=>p.chips);
function roll(s,a,b,action='roll'){
  const dice=[a,b];
  return play(s,action,n=>{assert.equal(n,6);return dice.shift()-1;});
}
function cards(s,...ids){
  const used=new Set(s.players.flatMap(p=>p.hand));
  const deck=Array.from({length:52},(_,i)=>i).filter(i=>!used.has(i));
  return play(s,ids.length===2?'deal':'hit',n=>{
    assert.equal(n,deck.length);
    const i=deck.indexOf(ids.shift());
    assert.ok(i>=0);
    deck.splice(i,1);
    return i;
  });
}

test('creates 2–4 independent seats and immediately collects one ante',()=>{
  for(const ante of [5,10,20])for(const n of [2,3,4]){
    const s=createTable('duel',names.slice(0,n),ante);
    assert.equal(s.round,1);
    assert.equal(s.pot,n*ante);
    assert.deepEqual(chips(s),Array(n).fill(100-ante));
    assert.deepEqual(moves(s),['roll']);
    assert.notEqual(s.players[0].hand,s.players[1].hand);
  }
  const name='🍀'.repeat(16);
  assert.equal(createTable('blackjack',[' Rae ',name]).players[1].name,name);
  for(const bad of [null,[],['A'],[...names,'B'],['A',' '],['<b>','B'],['X','Z\nY'],['A',name+'x'],Array(2),['A',3]])
    assert.throws(()=>createTable('duel',bad));
  for(const ante of [0,1,15,'5',NaN,-5])assert.throws(()=>createTable('duel',names,ante));
  assert.throws(()=>createTable('unknown',names));
});

test('rejects illegal, repeated and invalid random moves without changing the input',()=>{
  const initial=createTable('duel',names);
  const original=structuredClone(initial);
  const s=roll(initial,6,6);
  assert.deepEqual(initial,original);
  assert.deepEqual(moves(s),['hold','reroll']);
  for(const bad of ['next','roll','hit','stand','deal','fold',null,{}])assert.throws(()=>play(s,bad));
  for(const invalid of [-1,6,NaN,.2,'3'])assert.throws(()=>play(s,'reroll',()=>invalid));
  const next=roll(s,2,4,'reroll');
  assert.deepEqual(s.players[0].hand,[6,6]);
  assert.deepEqual(next.players[0].hand,[2,4]);
  assert.equal(next.turn,1);
  assert.throws(()=>play(next,'reroll'));
  assert.throws(()=>play(createTable('blackjack',names),'hit'));
});

test('doubles outrank a higher plain sum, higher doubles win',()=>{
  let s=createTable('duel',names.slice(0,3));
  for(const [a,b] of [[1,1],[6,5],[2,2]])s=play(roll(s,a,b),'hold');
  assert.deepEqual(s.players.map(p=>p.score),[2,11,4]);
  assert.deepEqual(s.winners,[2]);
  assert.equal(s.pot,0);
  assert.deepEqual(chips(s),[95,95,110]);
  assert.deepEqual(moves(s),['next']);
  assert.throws(()=>play(s,'hold'));
});

test('rotating opener receives the first odd chip in a tie',()=>{
  let s=createTable('duel',names.slice(0,3));
  for(let i=0;i<2;i++){
    for(let n=0;n<3;n++)s=play(roll(s,1,n===2?2:1),'hold');
    assert.deepEqual(s.winners,[i,i+1]);
    assert.deepEqual(chips(s),i?[98,105,97]:[103,102,95]);
    assert.equal(s.turn,i+1);
    s=play(s,'next');
    assert.equal(s.round,i+2);
    assert.equal(s.turn,i+1);
    assert.ok(s.players.every(p=>!p.hand.length&&!p.done));
  }
});

test('open 21 counts soft aces, demotes them on a hit and auto-ends at 21',()=>{
  let s=cards(createTable('blackjack',names.slice(0,2)),12,25);
  assert.equal(s.players[0].score,12);
  assert.deepEqual(moves(s),['hit','stand']);
  assert.throws(()=>play(s,'deal'));
  s=cards(s,11);
  assert.equal(s.players[0].score,12);
  s=cards(s,7);
  assert.equal(s.players[0].score,21);
  assert.equal(s.turn,1);
  s=cards(s,51,10);
  assert.equal(s.phase,'result');
  assert.deepEqual(s.winners,[0,1]);
  assert.deepEqual(chips(s),[100,100]);
});

test('all busts refund and a single standing player takes the pot',()=>{
  let s=createTable('blackjack',names.slice(0,2));
  for(const base of [0,13])s=cards(cards(s,base+8,base+9),base+1);
  assert.ok(s.players.every(p=>p.bust&&p.done));
  assert.deepEqual(chips(s),[100,100]);
  s=cards(play(s,'next'),8,9);
  s=cards(s,1);
  s=play(cards(s,0,13),'stand');
  assert.deepEqual(s.winners,[0]);
  assert.deepEqual(chips(s),[105,95]);
});

test('skips unfunded players, including the opening seat, and ends at one survivor',()=>{
  let s=createTable('duel',names.slice(0,3),20);
  // Five split pots leave the first two players at 150 each. Seven more
  // losses leave player two with 10 chips, below the fixed ante.
  for(let round=1;round<=12;round++){
    if(round>1)s=play(s,'next');
    if(round>5){
      assert.equal(s.pot,40);
      assert.ok(s.players[2].done);
      assert.equal(s.players[2].chips,0);
      assert.notEqual(s.turn,2);
    }
    while(s.phase==='turn'){
      const win=s.turn===0||round<=5&&s.turn===1;
      s=play(roll(s,6,win?6:5),'hold');
    }
  }
  assert.deepEqual(chips(s),[290,10,0]);
  assert.equal(s.turn,0);
  assert.equal(s.phase,'over');
  assert.deepEqual(moves(s),[]);
  assert.throws(()=>play(s,'next'));
});

test('randomized legal sequences conserve play chips and never repeat a card',()=>{
  let seed=523;
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for(const game of ['duel','blackjack'])for(const n of [2,3,4])for(const ante of [5,10,20]){
    let s=createTable(game,names.slice(0,n),ante);
    for(let i=0;i<1200&&s.phase!=='over';i++){
      const allowed=moves(s);
      s=play(s,allowed[random(allowed.length)],random);
      assert.equal(chips(s).reduce((a,b)=>a+b,s.pot),100*n);
      assert.ok(chips(s).every(x=>Number.isInteger(x)&&x>=0));
      if(s.phase==='turn')assert.ok(!s.players[s.turn].done);
      if(game==='blackjack'){
        const dealt=s.players.flatMap(p=>p.hand);
        assert.equal(new Set(dealt).size,dealt.length);
        assert.ok(dealt.every(card=>card>=0&&card<52));
        assert.ok(!('deck' in s));
      }
    }
  }
});

test('the default cryptographic source supplies in-range dice and unique cards',()=>{
  const dice=play(createTable('duel',names),'roll').players[0].hand;
  assert.equal(dice.length,2);
  assert.ok(dice.every(face=>Number.isInteger(face)&&face>=1&&face<=6));
  const hand=play(createTable('blackjack',names),'deal').players[0].hand;
  assert.equal(new Set(hand).size,2);
  assert.ok(hand.every(card=>Number.isInteger(card)&&card>=0&&card<52));
});
