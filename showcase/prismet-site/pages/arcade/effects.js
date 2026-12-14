import {playVoice} from './voices.js';

// Keep delayed landing and outcome sounds on the same clock as the room.
// Even when the page is busy, never let older commands pile up.
export function arcadeEffects(mixer){
  const live=new Set();
  function retire(sound){
    live.delete(sound);
    clearTimeout(sound.timer);
    try { sound.stop(); } catch {}
  }
  function cancel(){for(const sound of live)retire(sound);}
  function play(kind,options={}){
    try{
      const bus=mixer.effects();
      if(!bus)return;
      while(live.size>=14)retire(live.values().next().value);
      const {ctx,output}=bus;
      const voice={stop:playVoice(ctx,output,kind,{...options,strength:.69*(options.strength??1)})};
      live.add(voice);
      voice.timer=setTimeout(()=>live.delete(voice),2200+(options.delay||0)*1000);
    }catch{} // Playback must never affect a move or the save.
  }
  return {play,cancel};
}
