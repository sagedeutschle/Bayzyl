// Use the viaduct's instance batches. Each car and its four telescopic landing
// doors take their position from the same lift state as the walk controller.
export function liftLandings({box,gem,moving,metal,lit,glass,high}){
  const ink=0x0c182a,navy=0x16314a,teal=0x146966,copper=0xb47248,gold=0xf6bd69;
  const cyan=0x89fff3,ivory=0xffefd2;
  const actions=[];
  for(const side of [-1,1]){
    const x=39*side,z=-16;
    const car={y:0,z:0},doors=[],screens=[];
    // Pillars and open glass shafts. The car floor extends to the sill and
    // the entire centre 2.1 m of the entrance is clear when both gates retract.
    for(const s of [-1,1]){
      const edge=z+1.727*s;
      box(0x77d7ff,x,6.874,edge,3.13,13.748,.052,glass);
      for(const end of [-1,1]){
        const a=x+end*side*1.596;
        box(teal,a,6.89,edge,.286,13.78,.239);
        box(copper,a,6.94,edge+s*.102,.189,13.86,.065);
        box(cyan,a,6.94,edge+s*.139,.051,13.78,.036,lit);
        box(gold,a+end*side*.129,6.8,edge,.043,13.6,.178);
      }
      for(const y of [.14,2.66,3.94,6.74,9.66,10.12,12.69,13.77]){
        box(copper,x,y,edge,3.392,.117,.113);
        box(gold,x,y-.062,edge+s*.059,3.368,.039,.048,lit);
      }
      box(navy,x+side*1.659,6.86,z+s*1.247,.132,13.72,.886);
      box(gold,x+side*1.566,6.87,z+s*1.355,.071,13.74,.12);
      box(teal,side*37.366,6.89,z+s*1.435,.216,13.78,.724);
      box(gold,side*37.249,6.89,z+s*1.092,.055,13.78,.097);
      box(cyan,side*37.241,6.89,z+s*1.534,.043,13.78,.081,lit);
    }
    box(0x56ffe4,x+side*1.692,6.847,z,.068,13.694,1.643,glass);
    box(0x80fffa,side*37.38,6.984,z,.073,6.05,2.14,glass);
    // A copper crown projects over each landing. Lit chevrons face the
    // approach on both levels and repeat on the avenue-facing side.
    for(let j=0;j<4;j++){
      const w=3.79-.517*j;
      box(j%2?teal:ink,x,13.876+j*.218,z,w,.228,w+.163);
      box(j%2?gold:cyan,x,13.967+j*.218,z,w+.029,.046,w+.193,lit);
    }
    gem(gold,x,14.851,z,.451,.608,metal);gem(cyan,x,15.338,z,.284,.663);
    for(const y of [0,high]){
      const dir=y===0?1:-1,color=y===0?cyan:ivory;
      box(ink,side*37.313,y+3.274,z,.226,1.346,2.692);
      box(teal,side*37.219,y+3.274,z,.088,1.079,2.512);
      for(const s of [-1,1]){
        box(gold,side*37.187,y+3.274+s*.614,z,.128,.089,2.837);
        box(color,side*37.13,y+3.274+.142*dir,z+s*.221,.072,.129,.673,lit,0,s*dir*.726);
        box(color,side*37.129,y+3.252,z+s*.889,.063,.144,.141,lit);
      }
      box(color,side*37.13,y+3.272-.108*dir,z,.072,.594,.144,lit);
      if(!y){
        box(navy,x,3.3,z+1.803,2.147,1.251,.157);
        for(const s of [-1,1])box(cyan,x+s*.232,3.458,z+1.905,.716,.146,.067,lit,-s*.711);
        box(cyan,x,3.169,z+1.905,.129,.649,.067,lit);
      }
      for(const s of [-1,1])for(let j=0;j<2;j++){
        const shift={y:0,z:0};
        doors.push({shift,floor:y,sign:s,stroke:1.327-(j+.5)*.531});
        moving(shift,()=>{
          const a=side*(37.331+.093*j),b=z+s*(j+.5)*.531;
          box(j?navy:teal,a,y+1.302,b,.071,2.602,.532);
          for(const k of [-1,1]){
            box(gold,a+k*.042,y+1.302,b-.232*s,.018,2.601,.038);
            box(ink,a+k*.044,y+1.505,b,.018,1.334,.338);
            box(color,a+k*.058,y+1.505,b,.016,1.164-.331*j,.064,lit);
            box(copper,a+k*.049,y+.25,b,.026,.14,.517);
          }
        });
      }
    }
    moving(car,()=>{
      box(ink,x-.057*side,-.106,z,3.39,.212,3.196);
      box(teal,x,.004,z,3.135,.008,2.979);
      for(const s of [-1,1]){
        box(gold,x+.021*side,.016,z+s*1.266,2.714,.021,.051);
        box(gold,x+1.326*s,.016,z,.051,.021,2.585);
        box(cyan,x,-.079,z+1.595*s,3.287,.083,.058,lit);
        box(0x79e1ef,x,1.423,z+s*1.53,2.991,2.837,.044,glass);
        for(const y of [.187,1.056,2.563]){
          box(y>1?gold:teal,x,y,z+s*1.477,2.928,.109,.104);
          box(cyan,x,y+.057,z+s*1.53,2.966,.044,.073,lit);
        }
        for(const a of [-1,1])box(copper,x+a*1.401,1.411,z+s*1.466,.139,2.822,.135);
        box(teal,x+side*1.428,1.403,z+s*1.162,.115,2.806,.55);
      }
      box(ink,x+side*1.424,.516,z,.132,1.032,2.902);
      box(0x87d4ff,x+side*1.435,1.894,z,.049,1.994,1.81,glass);
      box(gold,x+side*1.362,1.064,z,.119,.085,2.911);
      box(navy,x,2.847,z,3.062,.19,3.112);
      box(ivory,x,2.735,z,1.727,.04,1.782,lit);
    });
    // The two moving glass screens close on the cabin itself. The rider
    // retains a view of the avenue while the landing gates stay behind.
    for(const sign of [-1,1]){
      const shift={y:0,z:0};
      screens.push({shift,sign});
      moving(shift,()=>{
        const a=37.62*side,b=z+.531*sign;
        box(0x9bedff,a,1.316,b,.04,2.625,1.062,glass);
        box(gold,a,1.316,z+.028*sign,.087,2.637,.055);
        for(const h of [.077,.966,2.554])box(teal,a,h,b,.079,.106,1.057);
        box(ivory,a-side*.043,1.022,b,.061,.033,1.057,lit);
      });
    }
    actions.push(lifts=>{
      const state=lifts?.[side];
      car.y=Math.min(high,Math.max(0,state?.y??0));
      const gap=Math.min(1,Math.max(0,state?.open??1));
      for(const {shift,floor,sign,stroke} of doors)
        shift.z=Math.abs(car.y-floor)<.002?sign*gap*stroke:0;
      for(const {shift,sign} of screens){
        shift.y=car.y;
        shift.z=Math.min(car.y,high-car.y)<.002?sign*gap*1.054:0;
      }
    });
  }
  return lifts=>{for(const update of actions)update(lifts);};
}
