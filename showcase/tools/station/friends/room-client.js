// Loaded only by room-server.mjs on the optional private web host.
// A seat token lives in this tab's closure. Only the invitation goes in a link.
(()=>{
  function receiveInvite(){
    const invite=location.hash.match(/^#table=([A-Za-z0-9_-]{16})$/)?.[1];
    if(!invite)return;
    history.replaceState(null,'',location.pathname+location.search);
    // A fragment-only navigation can arrive in an already running game.
    // Never navigate away from that session or silently replace its seat.
    if(document.querySelector('dialog[open],#casino:not([hidden]) :is(.pa-active,.cs-at-table,.cs-flying,.cs-touring)'))return;
    document.querySelector('#station:not([hidden]) .wing.central')?.click();
    const button=document.querySelector('[data-act="friends"]');
    if(button?.getClientRects().length){
      client.invite=invite;
      try{button.click();}finally{client.invite=null;}
    }
  }
  addEventListener('load',receiveInvite,{once:true});
  addEventListener('hashchange',receiveInvite);
  // Only the private host injects this script. Keep invite UI and clipboard
  // access out of the offline and ordinary site bundles.
  document.currentScript.dataset.tableOptions='';
  const client=document.currentScript.tableOptions={
    modes:{pass:'Pass and play',host:'Private room'},
    submit:{join:'Join table',host:'Create room'},
    joinTitle:'Join private room',
    hint:location.hostname==='127.0.0.1'?'This preview connects tabs on this computer only.':
      'Use the same trusted network. Keep this tab open to hold your seat.',
    leaveMessage:host=>host?'This closes the room for everyone.':'The other players will return to the room lobby.',
    closed(panel,element){
      element(panel,'h2','','Room closed');
      element(panel,'p','','The host left or your seat expired.');
    },
    lobby(panel,remote,rules,{element,button,colors,submit},startGame){
      element(panel,'p','',remote.names.length+' of 4 seated · Ante '+remote.ante+' play chips');
      element(panel,'p','',rules);
      for(const [i,name] of remote.names.entries()){
        const p=element(panel,'b','',name+(remote.seat===i?' (you)':'')+(i===0?' · Host':''));
        p.style.color=colors[i];
      }
      if(!remote.host){element(panel,'p','','Waiting for the host to start.');return;}
      const label=element(panel,'label','','Invite link');
      const field=element(label,'input');field.readOnly=true;
      field.value=location.origin+'/arcade#table='+remote.room;
      field.onfocus=()=>field.select();
      button(panel,'Copy invite',async e=>{
        const b=e.currentTarget;
        try{await navigator.clipboard.writeText(field.value);b.textContent='Copied';}
        catch{field.select();b.textContent=document.execCommand('copy')?'Copied':'Select and copy link';}
      });
      const start=submit('Start game',startGame);
      start.disabled=remote.names.length<2;
      if(start.disabled)element(panel,'p','','Waiting for another player.');
    },
    connect(changed,notice,ended){
    let admission;
    let token,snapshot,timer,closed=false,pending=false;
    async function post(body){
      const res=await fetch('/friends',{method:'POST',headers:{'Content-Type':'application/json'},
        credentials:'omit',keepalive:body.op==='leave',body:JSON.stringify(body),
        signal:AbortSignal.timeout(7500)});
      const data=await res.json();
      if(!res.ok)throw Object.assign(Error(data.error),{status:res.status});
      return data;
    }
    const request=(op,fields)=>post({op,room:snapshot?.room,version:snapshot?.version,token,...fields});
    const leave=()=>request('leave').catch(()=>{});
    async function enter(op,fields){
      // Keep a private retry ID in this tab only. A dropped reply can otherwise
      // consume the last seat even though the player never received it.
      const signature=JSON.stringify([op,fields]);
      if(admission?.signature!==signature){
        const bytes=crypto.getRandomValues(new Uint8Array(24));
        admission={signature,id:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')};
      }
      const attempt=()=>request(op,{...fields,admission:admission.id});
      try{return await attempt();}
      catch(error){
        if(error.status||closed)throw error;
        return attempt();
      }
    }
    async function send(op,fields){
      if(closed||pending)return;
      pending=true;clearTimeout(timer);
      try{
        const data=await (op==='create'||op==='join'?enter(op,fields):request(op,fields));
        admission=null;
        if(data.token){token=data.token;delete data.token;}
        if(closed){if(!snapshot){snapshot=data;leave();}return;}
        const different=snapshot?.version!==data.version;
        const previous=snapshot;
        snapshot=data;
        notice('');
        if(different){
          try{changed(data);}
          catch(error){
            // Keep the seat and retry a failed refresh on the next poll.
            snapshot={...data,version:previous?.version??-1};
            notice('Could not display the table. Retrying…');
            console.error(error);
          }
        }
      }catch(err){
        if(closed)return;
        if(err.status===404||(err.status===403&&op==='poll')){
          closed=true;ended();return;
        }
        notice(err.status?err.message:snapshot?'Connection lost. Retrying…':'Cannot reach the room host.');
      }finally{
        pending=false;
        if(!closed&&snapshot)timer=setTimeout(()=>send('poll'),700);
      }
    }
    // Never replay a failed move. A later poll reconciles with the host.
    const close=()=>{
      removeEventListener('pagehide',suspend);
      if(closed)return;
      closed=true;clearTimeout(timer);
      if(snapshot)leave();
    };
    addEventListener('pagehide',suspend);
    function suspend(){
      if(!snapshot)return;
      close();
      ended();
    }
    return {async send(op,fields){
      if(pending&&snapshot){
        const expected=snapshot.version;
        while(pending&&!closed)await new Promise(resolve=>setTimeout(resolve,40));
        if(snapshot.version!==expected||closed)return;
      }
      return send(op,fields);
    },close};
  }};
})();
