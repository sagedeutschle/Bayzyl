import {encode,decode} from './replay.js';
export function exportReplay(tape){
  const url=URL.createObjectURL(new Blob([encode(tape)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='Slipstream-'+(tape[0]/60).toFixed(2)+'s.json';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export function chooseReplay(ready,error){
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
  input.onchange=async()=>{
    const file=input.files?.[0];if(!file)return;
    try{
      const tape=file.size<49152&&decode(await file.text());
      if(tape)return ready(tape);
    }catch{}
    error();
  };
  input.click();
}
