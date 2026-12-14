export const cards={
  gravball:{title:'Gravball',wing:'Foundry',bay:'projects',accent:'#5df4dc',action:'Boost',hint:'Jump twice',motion:'Steer',
    rule:'Small bubbles add 12 boost. Large ones refill the tank. Score five goals or lead at the buzzer.',
    art:'<path d="M3 40 24 32 14 51z" fill="#5df4dc"/><path d="M61 24 40 32 50 13z" fill="#ff557f"/><ellipse cx="32" cy="32" rx="29" ry="11" transform="rotate(-40 32 32)" fill="none" stroke="#9584ff" stroke-width="2"/><circle cx="32" cy="32" r="10" fill="#fff1bd"/><circle cx="29" cy="29" r="4" fill="#fff"/>'},
  race:{title:'Slipstream',wing:'Archive',bay:'products',accent:'#b0a0ff',action:'Boost',hint:'Hold to boost',motion:'Steer',
    rule:'Race two laps. Ride the gold pads to recharge your boost. Finish once to race your best run.',
    art:'<path d="M4 56 23 8h5L16 56z" fill="#42f5db"/><path d="M60 56 41 8h-5l12 48z" fill="#ff557f"/><path d="M26 29l6-5 6 5m-14 9 8-6 8 6m-18 10 10-7 10 7" stroke-width="4.3" stroke="#ffce7a" fill="none"/>' }
};
export const icon=id=>`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#141e3c"/>${cards[id].art}</svg>`;
