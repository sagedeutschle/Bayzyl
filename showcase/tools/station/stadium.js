// Only the public web page declares standalone games. The native and
// embedded stations keep their own navigation and their existing game IDs.
const stadium=typeof window!=='undefined'&&window.parent===window
  &&window.document?.getElementById?.('station')?.hasAttribute('data-stadium');
export const webCabinets=stadium?[
  {id:'gravball',title:'Gravball',accent:'#5df4dc',beside:'brick-bench',href:'/arcade/gravball.html'},
  {id:'slipstream',title:'Slipstream',accent:'#b0a0ff',beside:'sudoku',href:'/arcade/gravball.html#race'},
  {id:'prism-shift',title:'Prism Shift',accent:'#ffbd62',beside:'minesweeper',href:'/arcade/prism-shift.html'}
].map(game=>({...game,image:'/arcade/art/'+game.id+'.svg'})):[];
