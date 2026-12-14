const $=id=>document.getElementById(id);
const teams=['','Duel','Doubles','Trios'];
const times=['','1:15','2:00','2:30'];
function el(tag,cls,label=''){
  const n=document.createElement(tag);n.className=cls;
  if(label)n.textContent=label;return n;
}
function button(parent,label,style,fn){
  const n=el('button',style,label);n.type='button';n.onclick=fn;parent.append(n);return n;
}
export function matchPicker(area,current,choose,start,split,back){
  const sizes=el('div','brackets');
  sizes.setAttribute('role','group');sizes.setAttribute('aria-label','Team size');
  area.append(sizes);
  let size=current;
  const labels=[];
  function pick(n){
    size=n;choose(n);
    labels.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k+1===n)));
  }
  for(let i=1;i<=3;i++){
    const b=button(sizes,'','bracket',()=>pick(i));
    b.setAttribute('aria-label',i+'v'+i+' '+teams[i]);
    const dots=el('div','dots');
    for(let team=0;team<2;team++){
      const rack=el('span',team?'rose':'sea');
      for(let j=0;j<i;j++)rack.append(el('i',''));
      dots.append(rack);
    }
    b.append(dots,el('b','',i+'v'+i),el('span','teamTime',times[i]));labels.push(b);
  }
  pick(current);
  const strip=el('div','localWays');
  button(strip,'Play vs CPU','cta',()=>start(size));
  const local=button(strip,'Split screen','glass',()=>split(size));
  local.append(el('small','keyboardNote','Shared keyboard'));
  area.append(strip);
  button(area,'Back','plain',back);
  labels[current-1].focus({preventScroll:true});
}
