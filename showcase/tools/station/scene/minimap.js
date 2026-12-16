// North is world -Z. Both maps use the same doorway origins and metre grid
// as pedestrian(), including the real orientation of the east and west bays.
import {globalXZ,gate,lane} from './street-map.js';
import {gamesAt} from '../directory.js';

const size=640,half=size/2,ink='#061428',mint='#7bffec',amber='#ffd17b';
const rooms=[
  ['atrium','Casino',0,6.55,34,46.9,'#ffba66'],
  ['orrery','Orrery',0,46,32,32,'#ffdb7b'],
  ['club','Jazz club',-32,46,32,32,'#ff80ac'],
  ['gardens','Gardens',32,46,32,32,'#7ef0ad'],
  ['reef','Aquarium',0,78,32,32,'#84cdff']
];
const paths={
  lift:'M-9 3V-10M-15 -4L-9 -10L-3 -4M8 -3V10M2 4L8 10L14 4',
  atrium:'M0 -17C-4 -10 -16 -6 -16 3C-16 11 -7 13 -2 7L-5 16H5L2 7C7 13 16 11 16 3C16 -6 4 -10 0 -17Z',
  gardens:'M-9 8C-19 -11 5 -7 15 -16C17 4 9 15 -9 8M-15 15L6 -5',
  reef:'M-13 0Q-2 -17 14 -9L19 -14L17 0L19 14L14 9Q-2 17 -13 0ZM-5 -1L-5 0',
  club:'M-9 9V-10L12 -15V5M-9 -4L12 -9M-9 9A5 4 0 1 1 -19 9A5 4 0 1 1 -9 9M12 5A5 4 0 1 1 2 5A5 4 0 1 1 12 5',
  orrery:'M-17 10C-25 -3 9 -25 17 -10C25 3 -9 25 -17 10ZM-17 -10C-25 3 9 25 17 10C25 -3 -9 -25 -17 -10Z',
  street:'M-15 13L-8 -14M15 13L8 -14M0 -10V-5M0 2V11',
  cabinet:'M-12 -15H12V1L15 6V15H-15V6L-12 1ZM-6 -9H6V-3H-6ZM-11 7H11',
  bar:'M-10 -9H10L7 15H-7ZM-8.5 1H8.5M3 -9L9 -18'
};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const tint=n=>'#'+n.toString(16).padStart(6,'0');

function round(g,x,y,w,h,r){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);
}
function stroke(g,color,width){
  g.lineWidth=width;g.strokeStyle=color;g.stroke();
}
function fill(g,color){g.fillStyle=color;g.fill();}
function line(g,x,y,x2,y2,color,width){
  g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);stroke(g,color,width);
}
function text(g,name,x,y,font,width,color='#f4f9ff',align='center'){
  g.font='800 '+font+'px Barlow, sans-serif';
  g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=4;g.strokeStyle='#071426';g.strokeText(name,x,y,width);
  g.fillStyle=color;g.fillText(name,x,y,width);
}
function icon(g,id,x,y,r,color){
  g.save();g.translate(x,y);g.scale(r/36,r/36);
  const path=new Path2D(paths[id]);
  g.strokeStyle=color;g.lineWidth=id==='orrery'?2.7:3.4;
  if(id==='atrium'){g.fillStyle=color;g.fill(path)}else g.stroke(path);
  if(id==='orrery'){
    g.beginPath();g.arc(0,0,3.8,0,Math.PI*2);fill(g,color);
  }
  g.restore();
}
function room(g,x,y,w,h,color,active){
  const border=active?mint:color;
  round(g,x,y,w-3,h-3,Math.min(12,w*.16,h*.16));
  fill(g,'#0a1b31');
  fill(g,border+(active?'57':'28'));
  stroke(g,border,active?3.6:1.8);
}
function entrance(g,x,y,yaw,width){
  g.save();g.translate(x,y);g.rotate(-yaw);
  line(g,-width,0,width,0,'#122d44',7);
  line(g,-width,0,width,0,'#f3ffff',3);
  g.beginPath();g.moveTo(-5,8);g.lineTo(0,4);g.lineTo(5,8);stroke(g,mint,2.6);
  g.restore();
}

// Cache the floor separately. Only the view crop, heading and field of view
// change every frame. The second pass reuses the station's own library tiles.
export function minimap(canvas,plots,tables){
  const chart=document.createElement('canvas');
  chart.width=chart.height=size*2;
  const g=chart.getContext('2d'),view=canvas.getContext('2d');
  let previous='',last;
  const games=new Map(plots.map(b=>[b.id,gamesAt(b.id)]));
  const tiles=new Map();
  function refresh(){
    previous='';
    if(last&&canvas.isConnected)draw(...last);
  }
  const loading=[];
  for(const list of games.values())for(const game of list){
    if(!game.image)continue;
    const tile=new Image();
    tile.src=game.image;
    loading.push(tile.decode().then(()=>tiles.set(game.id,tile)).catch(()=>{}));
  }
  if(document.fonts)loading.push(document.fonts.load('800 22px Barlow').catch(()=>{}));
  Promise.all(loading).then(refresh);

  function tile(game,x,y,w,color){
    round(g,x,y,w,w,5);fill(g,ink);
    const image=tiles.get(game.id);
    if(image){
      g.save();g.clip();g.drawImage(image,x-w/2,y-w/2,w,w);g.restore();
    }else icon(g,'cabinet',x,y,w*.73,color);
    round(g,x,y,w,w,5);stroke(g,'#d1ebffb0',1.35);
  }
  function paint(casino,expanded,id,scale,z0){
    const X=x=>half+x*scale,Y=z=>half+(z-z0)*scale;
    g.setTransform(2,0,0,2,0,0);
    g.lineJoin=g.lineCap='round';
    g.fillStyle='#061025';g.fillRect(0,0,size,size);
    for(let i=-160;i<=125;i+=5){
      line(g,X(i),0,X(i),size,'#14253a',.85);
      line(g,0,Y(i),size,Y(i),'#14253a',.85);
    }
    if(casino){
      for(const [key,name,x,z,w,h,color] of rooms){
        const a=X(x),b=Y(z);
        room(g,a,b,w*scale,h*scale,color,id===key);
        if(key==='atrium'){
          for(const t of tables){
            round(g,X(t.x),Y(t.z),10,8,4);
            fill(g,'#071728');stroke(g,'#ffc26a99',1.25);
          }
        }
        if(key==='atrium'){
          icon(g,key,a-47,Y(21),34,color);
          text(g,name,a+23,Y(21),27,77);
        }else{
          icon(g,key,a,b-18,expanded?42:48,color);
          text(g,name,a,b+28,expanded?26:28,w*scale-12);
        }
      }
      for(const z of [30,62])line(g,X(0),Y(z)-9,X(0),Y(z)+9,'#ffe4a3',9);
      for(const s of [-1,1])line(g,X(16*s)-9,Y(46),X(16*s)+9,Y(46),'#ffe4a3',9);
      line(g,half,Y(gate),half,Y(-16.8),mint,8);
      if(expanded){
        icon(g,'street',half-46,Y(-26.5),23,mint);
        text(g,'Arcade Row',half+14,Y(-26.5),21,96,mint);
      }
      return;
    }
    room(g,half,Y(lane),84*scale,80*scale,'#5987a7',false);
    // Avenues connect every doorway. The elevated crossing is dashed.
    const path=(x,z,u,v)=>line(g,X(x),Y(z),X(u),Y(v),'#2c4a63',12);
    path(0,lane+28.3,0,lane-28.3);
    path(-42,lane,42,lane);
    for(const s of [-1,1]){
      path(s*23.5,lane-35,s*23.5,lane+34);
      path(s*23.5,lane-35,s*26,lane-35);
      path(s*26,lane-35,s*26,lane-40);
      path(s*23.5,lane+34,s*29,lane+34);
      path(s*29,lane+34,s*29,lane+39);
    }
    for(const b of plots)if(b.shop)path(0,b.z,b.x,b.z);
    path(0,lane+28,0,gate+7);
    const up=id==='skybridge',bridge=Y(lane-16);
    g.setLineDash([9,6]);line(g,X(-39),bridge,X(39),bridge,up?mint:'#98def9',up?7:3.5);g.setLineDash([]);
    for(const b of plots){
      const [cx,cz]=globalXZ(b,0,-b.depth*.5);
      const x=X(cx),y=Y(cz),w=(b.s?b.depth:b.width)*scale,h=(b.s?b.width:b.depth)*scale;
      const color=tint(b.accent),active=b.id===id;
      const list=games.get(b.id);
      room(g,x,y,w,h,color,active);
      entrance(g,X(b.x),Y(b.z),b.yaw,b.door*scale);
      if(b.shop){
        tile(list[0],x,y,28,color);
        if(expanded){
          const s=Math.sign(cx),align=s<0?'right':'left';
          const liftRow=Math.abs(b.z-(lane-16))<4;
          text(g,b.name,x+24*s,y+1,20,liftRow?65:90,active?mint:'#eef5ff',align);
        }
      }else{
        const narrow=w<100,two=list.length===2;
        const label=expanded?(narrow?21:24):26;
        text(g,b.name.toUpperCase(),x,y-(expanded?Math.min(h*.33,38):24),label,w-10,active?mint:color);
        for(const [i,game] of list.entries()){
          const d=list.length===1?0:i?1:-1;
          const r=expanded?(narrow?25:31):Math.min(40,w*.37);
          tile(game,x+d*(r*.5+3),y+(expanded?(two?-7:-3):9),r,color);
          if(expanded)text(g,game.title,x,y+(two?16+16*i:22),17.5,w-11);
        }
      }
    }
    const bx=X(12.9),by=Y(-92.3);
    room(g,bx,by,8.6*scale,9.4*scale,'#c5f26b',false);
    icon(g,'bar',bx,by-(expanded?7:0),26,'#c5f26b');
    if(expanded)text(g,'Fizz bar',bx,by+20,16,8.6*scale-4,'#eef5ff');
    if(up){
      line(g,X(-39),bridge,X(39),bridge,ink,10);
      line(g,X(-39),bridge,X(39),bridge,mint,5);
    }
    for(const s of [-1,1]){
      const x=X(39*s);
      round(g,x,bridge,expanded?30:36,expanded?30:36,7);
      fill(g,'#32271f');stroke(g,amber,2);
      icon(g,'lift',x,bridge,expanded?25:32,amber);
      if(expanded)text(g,'Lift',x+24*s,bridge+1,19,45,amber,s>0?'left':'right');
    }
    const cz=Y(gate+11);
    room(g,half,cz,30*scale,12*scale,amber,id==='atrium');
    line(g,half,Y(gate-1),half,Y(gate+5),amber,6);
    icon(g,'atrium',half-40,cz,24,amber);
    text(g,'Casino',half+15,cz+1,25,74,amber);
  }

  function draw(x,z,yaw,id,expanded,fov){
    last=[x,z,yaw,id,expanded,fov];
    const casino=rooms.some(([key])=>id===key);
    const scale=casino?4.78:4.2,z0=casino?34:-65;
    const key=id+':'+expanded;
    if(key!==previous){
      paint(casino,expanded,id,scale,z0);previous=key;
    }
    const s=expanded?1:id==='skybridge'?1.5:2.7,px=half+x*scale,py=half+(z-z0)*scale;
    const d=half/s,ox=clamp(px,d,size-d)-d,oy=clamp(py,d,size-d)-d;
    const resolution=expanded?1280:512;
    if(canvas.width!==resolution)canvas.width=canvas.height=resolution;
    const k=resolution/size;
    view.setTransform(k,0,0,k,0,0);
    view.imageSmoothingQuality='high';
    view.drawImage(chart,ox*2,oy*2,4*d,4*d,0,0,size,size);
    // Yaw zero faces north. The arrow points along the same vector as W.
    const r=expanded?.89:2.38,angle=(fov||72)*Math.PI/360;
    view.save();view.translate((px-ox)*s,(py-oy)*s);view.rotate(-yaw);view.scale(r,r);
    const light=view.createRadialGradient(0,0,3,0,0,54);
    light.addColorStop(0,'#b7fffdea');light.addColorStop(1,'#b7fffd00');
    view.beginPath();view.moveTo(0,0);view.arc(0,0,54,-Math.PI/2-angle,-Math.PI/2+angle);fill(view,light);
    view.beginPath();view.moveTo(0,-17);view.lineTo(12,12);view.lineTo(0,7);
    view.lineTo(-12,12);view.closePath();view.lineJoin='round';
    stroke(view,ink,expanded?8:10);stroke(view,mint,4);fill(view,'#fff');
    view.restore();
  }
  return draw;
}
