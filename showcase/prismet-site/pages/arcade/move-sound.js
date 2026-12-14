// Controllers call this only after accepting a new state. The same move can
// come from a click, key, swipe, bot or shared room. Never infer it from a
// DOM redraw, which would replay audio on restore, import and reconnection.
function pan(index, width) {
  return Number.isInteger(index) && index >= 0 && width > 1 ? (index % width / (width - 1) - .5) * .84 : 0;
}
const direction = d => d === 'left' ? -.32 : d === 'right' ? .32 : 0;

function boardPiece(id, before, after, cue) {
  if (before.moves === after.moves) {
    if (before.selected !== after.selected) cue('select', {pan:pan(after.selected, 8), strength:.44});
    return;
  }
  // Bot moves have no destination in the action. Compare occupied squares
  // rather than object identity (Checkers makes a copy of every piece).
  const arrivals = [], departures = [];
  after.board.forEach((piece, i) => {
    if (piece && piece !== before.board[i] && (id === 'chess' || !before.board[i])) arrivals.push(i);
    if (!piece && before.board[i]) departures.push(i);
  });
  const capture = departures.length > arrivals.length || arrivals.some(i => before.board[i]);
  if (id === 'chess' && after.board[arrivals[1]]?.toUpperCase() === 'K') arrivals.reverse();
  const [to, rook] = arrivals;
  cue(capture ? 'capture' : 'wood', {pan:pan(to,8), pitch:id === 'chess' ? .92 : 1.1, delay:.065});
  if (rook !== undefined) cue('wood', {pan:pan(rook,8), pitch:1.12, delay:.17, strength:.74});
  if (id === 'checkers' && after.board[to]?.kind === 'king' && departures.some(i => before.board[i].player === before.currentPlayer && before.board[i].kind === 'man')) {
    cue('wood', {pan:pan(to,8), pitch:1.27, delay:.18, strength:.7});
  }
}

function cards(id, before, after, action, cue) {
  const {type} = action;
  if (id === 'crazy-8') {
    if (before.moves === after.moves) return cue('select', {strength:.5});
    // One apply can also include the bot's reply. The number of cards in
    // each hand is public. Never use a card's identity to choose its sound.
    const first = before.currentPlayer, other = first === 'host' ? 'guest' : 'host';
    [first, other].forEach((player, i) => {
      const diff = after.hands[player].length - before.hands[player].length;
      if (diff) cue(diff > 0 ? 'deal' : 'card', {pan:player === 'host' ? -.25 : .25, delay:i*.17, strength:i ? .7 : 1});
    });
    return;
  }
  const width = after.tableau.length, at = pan(action.pile ?? action.to, width);
  if (type === 'cancel') return cue('back', {strength:.48});
  if (type === 'select' || type === 'selectWaste') return cue('select', {pan:at, strength:.45});
  if (type === 'draw') {
    const recycling = !before.stock.length;
    cue(recycling || before.stock.length - after.stock.length > 1 ? 'deal' : 'card', {pan:-.28, pitch:recycling ? .91 : 1.04});
    return;
  }
  cue(type === 'deal' || after.moves - before.moves > 1 ? 'deal' : 'card', {pan:at});
  if (after.completedSets > before.completedSets) cue('merge', {delay:.23});
  else if (before.tableau.some((pile, i) => {
    const top = after.tableau[i].length - 1;
    return after.tableau[i][top]?.isFaceUp && pile[top]?.isFaceUp === false;
  })) cue('flip', {strength:.62, delay:.14});
}

export function soundMove(id, before, after, action, status, play) {
  if (!before || !after || before === after || !action || typeof play !== 'function') return;
  const {type, index} = action;
  const cue = (name, options = {}) => {
    try { play(name, options); } catch { /* A lost device must never interrupt game state or room sync. */ }
  };
  if (type === 'difficulty' || type === 'mode' && before.moves === after.moves) {
    cue('switch', {strength:.6});
    return;
  }
  let resolve = .3;
  switch (id) {
    case '2048': {
      const gain = after.score - before.score, at = direction(action.direction);
      cue('slide', {pan:at, strength:gain ? .66 : .84});
      // The 120 ms slide ends exactly when the merged tile pops.
      if (gain > 0) cue('merge', {pan:at, delay:.12, pitch:.91 + Math.min(10, Math.log2(gain)) * .044});
      if (before.grid.some(n => n >= 2048)) return; // Keep playing without repeating the fanfare.
      break;
    }
    case 'lights-out':
      cue('switch', {pan:pan(index,5), pitch:after.grid[index] ? 1.13 : .9});
      break;
    case 'minesweeper': {
      const at = pan(index,after.width);
      if (type === 'flag') cue('flag', {pan:at, pitch:after.flagged.includes(index) ? 1.12 : .85});
      else if (status === 'lost') { cue('burst', {pan:at}); resolve = .49; }
      else {
        const count = after.revealed.length - before.revealed.length;
        cue('reveal', {pan:at});
        if (count > 2) cue('reveal', {pan:at*.66, pitch:1.16, strength:.58, delay:.065});
        if (count > 12) cue('reveal', {pitch:1.33, strength:.42, delay:.15});
      }
      break;
    }
    case 'snake':
      if (after.score > before.score) cue('bite', {pan:pan(after.body[0],after.width)});
      else if (status === 'lost') cue('hit', {strength:.63, pitch:.85});
      else if (type === 'turn') cue('turn', {pan:direction(action.direction), strength:.46});
      else if (type === 'start' || type === 'pause') cue('switch', {strength:.56, pitch:after.running ? 1.09 : .9});
      // Straight movement on the game clock stays silent.
      break;
    case 'wordle':
      if (after.rows.length > before.rows.length) {
        cue('submit');
        // Five identical taps line up with the face turns, independent of
        // their marks. The result waits until the last letter is visible.
        for (let i = 0; i < 5; i++) cue('key', {pan:pan(i,5), delay:.25 + i*.11, strength:.37});
        resolve = .95;
      } else if (after.draft !== before.draft) {
        cue(type === 'backspace' ? 'erase' : 'key', {strength:.62, pan:pan(Math.min(after.draft.length,before.draft.length),5)});
      } else return;
      break;
    case 'sudoku': {
      const i = index ?? after.selected;
      if (type === 'value') {
        const erase = !Number(action.value) || (after.noteMode && after.notes[i].length < before.notes[i].length);
        cue(erase ? 'erase' : 'pencil', {pan:pan(i,9), strength:after.noteMode ? .56 : .95});
      } else cue(type === 'notes' ? 'switch' : 'select', {pan:pan(i,9), strength:.42});
      break;
    }
    case 'nonogram':
      if (type === 'cycle') cue(['erase','pencil','key'][after.marks[index]], {pan:pan(index,after.size), strength:.75});
      else cue('turn');
      break;
    case 'sliding-15':
      cue('slide', {pan:pan(before.tiles.indexOf(0),4), pitch:1.13});
      cue('wood', {pan:pan(before.tiles.indexOf(0),4), strength:.53, delay:.12});
      break;
    case 'rubiks-cube': {
      const move = action.move ?? before.history.at(-1);
      const at = move[0] === 'L' ? -.3 : move[0] === 'R' ? .3 : 0;
      cue('cube', {pan:at, pitch:move.endsWith("'") ? .94 : 1.03});
      if (move.endsWith('2')) { cue('cube', {pan:at, strength:.68, delay:.155}); resolve = .44; }
      break;
    }
    case 'chess':
    case 'checkers':
      if (type === 'promotion') return cue('select', {strength:.62});
      boardPiece(id, before, after, cue);
      break;
    case 'go':
      if (after.passes>before.passes) cue('back');
      else if(after.board!==before.board){
        const at=after.board.findIndex((p,i)=>p&&!before.board[i]);
        if(at>=0)cue(before.board.some((p,i)=>p&&!after.board[i])?'capture':'stone',{pan:pan(at,9)});
      }
      break;
    case 'reversi':
    case 'gomoku':
    case 'connect-four': {
      const placed = after.board.findIndex((piece, i) => piece && !before.board[i]);
      if (placed < 0) return cue('turn', {strength:.6});
      if (id === 'connect-four') {
        cue('drop', {pan:pan(placed,7), pitch:1.1 - Math.floor(placed/7)*.04});
        resolve = .49;
      } else {
        cue('stone', {pan:pan(placed,id === 'reversi' ? 8 : 15), pitch:before.currentPlayer === 'black' ? .94 : 1.08});
        if (id === 'reversi') {
          const flips = after.board.filter((p,i) => before.board[i] && before.board[i] !== p).length;
          cue('flip', {pan:pan(placed,8)*.5, pitch:1.11, delay:.18, strength:.76});
          if (flips > 2) cue('flip', {pitch:.94, delay:.25, strength:.48});
          resolve = .5;
        }
      }
      break;
    }
    case 'sea-battle':
      if (type === 'board') return cue('turn', {strength:.52});
      cue(after.lastShot.hit ? 'hit' : 'splash', {pan:pan(after.lastShot.index,10)});
      break;
    case 'catan': {
      const material = {roll:'dice', road:'wood', settlement:'build', city:'build', trade:'coin', development:'deal', knight:'card', robber:'stone', end:'turn', tool:'select'};
      if (!Object.hasOwn(material,type)) return;
      cue(material[type], {pitch:type === 'city' ? .84 : type === 'road' ? 1.09 : 1});
      if (type === 'end' && before.players[(before.currentPlayer + 1) % before.players.length]?.isBot) cue('dice', {delay:.12, strength:.6});
      resolve = .5;
      break;
    }
    case 'crazy-8':
    case 'solitaire':
    case 'spider':
      cards(id, before, after, action, cue);
      resolve = .42;
      break;
    case 'brick-bench': {
      const brick = after.bricks.find(b => b.id === after.selectedID);
      const at = pan(brick?.origin.x ?? after.selectedOrigin.x,12);
      if (before.bricks.length > after.bricks.length) cue('brick', {pan:at, pitch:1.3, strength:.68});
      else if (type === 'place' || type === 'move') cue('brick', {pan:at, pitch:.96 + after.selectedLayer*.017});
      else cue(type === 'rotate' ? 'cube' : 'select', {pan:at, strength:.48});
      break;
    }
    default: return;
  }
  // In pass-and-play a win by either side gets the same celebration.
  const result = status === 'won' || (status === 'lost' && after.mode === 'local') ? 'win'
    : status === 'lost' ? 'lose' : status === 'draw' ? 'draw' : null;
  if (result) cue(result, {delay:resolve, strength:.86});
}
