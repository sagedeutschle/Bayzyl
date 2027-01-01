import {initial,step} from '../games/race.js';
const format='prismet-slipstream-v1';

export function encode(controls){
  return JSON.stringify({format,controls});
}

// A replay is a bounded list of driving inputs. Re-run the actual physics before
// accepting a finish time, including when loading a browser's own local record.
export function validate(tape){
  if(!Array.isArray(tape)||!Number.isInteger(tape[0])||tape[0]<1||tape[0]>5280||tape.length<2||tape.length>5281)return null;
  if(!tape.slice(1).every((v,i)=>Number.isInteger(v)&&v>=0&&v<16*tape[0]&&(v&3)!==3&&(!i?v<16:(v>>4)>(tape[i]>>4))))return null;
  const s=initial(1,false,null);
  for(let k=1;s.t<tape[0]&&!s.over;){
    if(k+1<tape.length&&(tape[k+1]>>4)===s.t)k++;
    const b=tape[k];step(s,[{x:(b&3)-1,y:b&4?1:0,a:!!(b&8)},null]);
  }
  return s.cars[0].finish===tape[0]?tape:null;
}
export function decode(text){
  if(text.length>49152)return null;
  try{const obj=JSON.parse(text);return obj?.format===format?validate(obj.controls):null}catch{return null}
}
