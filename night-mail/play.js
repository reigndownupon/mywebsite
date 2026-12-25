'use strict';
(() => {
  const $=id=>document.getElementById(id), config=globalThis.NightMail, API=globalThis.ShiftProof;
  const names=['Parcel Drop','Signal Relay','Switchboard'];
  const task=['Clear 24 and use both edges.','Return five envelopes.','Connect three circuits.'];
  const keys=[['Wait','← Left','Right →','Swap','Drop'],['Wait','← Left','Right →'],['Wait','← Back','Next →','Turn','Send']];
  let ticket=config.ticket, cab=0, session=null, phase='idle', held=null, queue=[], last=0, clock=0, frame=0;
  const sessions=new Map(), field=$('playfield'), modal=$('playModal');
  function surface(canvas){
    const ctx=canvas.getContext('2d');
    ctx.setTransform(canvas.width/640,0,0,canvas.height/400,0,0);
    return ctx;
  }
  const ctx=surface(field);
  const pad=n=>String(n).padStart(2,'0');
  const label=i=>'Cam '+pad(config.assignments[i])+'  /  Cabinet '+String.fromCharCode(65+i);
  function element(tag,cls,value){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(value)e.textContent=value;
    return e;
  }
  function lobby(){
    $('ticketLabel').textContent=ticket;$('cabs').replaceChildren();
    API.games.forEach((g,i)=>{
      const tile=element('article','cab'), tv=element('div','tv'),canvas=element('canvas');
      canvas.width=640;canvas.height=400;canvas.setAttribute('aria-hidden','true');
      tv.append(canvas);
      const saved=sessions.get(i);
      g.draw(surface(canvas),saved?.state||API.start(config.round,ticket,i),1);
      const go=element('button','',saved?.receipt?'View receipt':saved&&!saved.state.lost?'Resume':'Play');
      go.append(element('span','','→'));
      go.setAttribute('aria-label',go.firstChild.textContent+' '+names[i]);go.onclick=()=>openCab(i);
      tile.append(element('span','badge',label(i)),element('h3','',names[i]),tv,element('p','',task[i]),go);
      $('cabs').append(tile);
    });
  }
  $('openReels').onclick=()=>$('reelsModal').showModal();
  function closeDialog(d){
    if(d===modal){stop();phase='idle';lobby();}
    if(d===$('reelsModal'))for(const panel of d.querySelectorAll('.reel'))panel.open=false;
    d.close();
  }
  for(const d of document.querySelectorAll('dialog'))d.oncancel=e=>{e.preventDefault();closeDialog(d);};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>closeDialog(b.closest('dialog'));
  $('ticketButton').onclick=()=>{
    $('ticketField').value=ticket;$('ticketError').textContent='';$('ticketModal').showModal();
    $('ticketField').select();
  };
  $('applyTicket').onclick=()=>{
    const next=$('ticketField').value.trim();
    if(!/^[0-9]{4}$/.test(next)){$('ticketError').textContent='Use four digits.';return;}
    if(ticket!==next){sessions.clear();ticket=next;lobby();}
    $('ticketModal').close();
  };
  $('ticketField').onkeydown=e=>{if(e.key==='Enter')$('applyTicket').click();};
  function controls(){
    const board=cab===2,manual=$('manual').checked;
    $('controls').replaceChildren();
    keys[cab].forEach((label,action)=>{
      if(action===0&&(!manual||board))return;
      const button=element('button','',label);button.dataset.action=action;
      button.disabled=phase!=='active';
      button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        input(action,true);
      });
      button.addEventListener('click',e=>{if(e.detail===0)input(action,false);});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>release(action));
      $('controls').append(button);
    });
    $('tip').textContent=API.games[cab].tip+' '+(board?'← → select · ↑ turn · Space send.':cab===0?'← → move · ↑ swap · Space drop.':'Hold ← or → to move.')+(manual&&!board?' Use Wait or ↓ to advance a step.':'');
    $('modeWrap').hidden=board;$('steady').hidden=!board;
  }
  function fresh(){
    return {state:API.start(config.round,ticket,cab),actions:[],manual:matchMedia('(prefers-reduced-motion: reduce)').matches};
  }
  function openCab(i){
    cab=i;session=sessions.get(cab)||fresh();
    $('gameName').textContent=names[cab];$('cabName').textContent=label(cab);
    $('manual').checked=session.manual;
    phase=session.receipt?'won':session.state.lost?'lost':session.actions.length?'paused':'idle';
    modal.showModal();layout();modal.scrollTop=0;
    if(phase!=='won')$('start').focus({preventScroll:true});
  }
  function paint(alpha=1){
    const g=API.games[cab];
    g.draw(ctx,session.state,alpha);
    $('progress').textContent=session.state.score+' / '+g.target+' '+g.unit+(cab===0?' · '+(Number(session.state.leftDone)+Number(session.state.rightDone))+'/2 edges':'');
  }
  function layout(){
    const won=phase==='won',playing=phase==='active';
    modal.classList.toggle('complete',won);
    $('playPanel').hidden=won;$('prize').hidden=!won;$('overlay').hidden=playing||won;
    $('pause').disabled=!playing;$('manual').disabled=playing;
    $('status').textContent=phase==='paused'?'Paused':phase==='lost'?'Try another shift':'Ready to play?';
    $('start').textContent=phase==='paused'?'Resume':phase==='lost'?'Try again':'Start game';
    if(won){
      $('code').value=session.receipt;
      $('copyState').textContent='Give the host this receipt and your four words.';
      $('entry').textContent=config.copies[cab];
      $('prize').querySelector('details').open=false;
    }
    controls();paint();
  }
  function stop(){
    cancelAnimationFrame(frame);held=null;queue=[];clock=0;
  }
  function pause(){
    if(phase!=='active')return;
    stop();phase='paused';layout();
  }
  function advance(action){
    if(phase!=='active')return;
    session.actions.push(action);
    const state=session.state;
    API.games[cab].step(state,action);
    if(state.won){
      session.receipt=API.receipt(config.round,ticket,cab,session.actions);
      phase='won';stop();layout();modal.scrollTop=0;
    }else if(state.lost||session.actions.length>=API.limit){
      state.lost=true;phase='lost';stop();layout();
    }
  }
  function loop(time){
    if(phase!=='active')return;
    clock+=Math.max(0,Math.min(300,time-last));last=time;
    while(clock>=100&&phase==='active'){
      clock-=100;
      advance(queue.length?queue.shift():(held??0));
    }
    if(phase==='active'){
      paint(cab===1?clock/100:1);
      frame=requestAnimationFrame(loop);
    }
  }
  function begin(){
    if(phase==='lost'){session=fresh();}
    session.manual=$('manual').checked;
    sessions.set(cab,session);phase='active';last=performance.now();clock=0;
    layout();field.tabIndex=-1;field.focus({preventScroll:true});
    if(cab!==2&&!session.manual)frame=requestAnimationFrame(loop);
  }
  function restart(){
    stop();sessions.delete(cab);session=fresh();phase='idle';layout();modal.scrollTop=0;
  }
  function input(a,hold){
    if(phase!=='active')return;
    if(session.manual||cab===2){advance(a);paint();return;}
    if(queue.length<5)queue.push(a);
    if(hold&&(a===1||a===2))held=a;
  }
  function release(a){if(a===held)held=null;}
  const bindings={ArrowLeft:1,ArrowRight:2,ArrowUp:3,' ':4,ArrowDown:0};
  modal.addEventListener('keydown',e=>{
    if(phase!=='active')return;
    if(e.key.toLowerCase()==='p'){pause();return;}
    if(e.key===' '&&e.target.tagName==='BUTTON')return;
    const a=bindings[e.key];if(a===undefined||a>=keys[cab].length)return;
    e.preventDefault();
    if(!e.repeat)input(a,true);
  });
  window.addEventListener('keyup',e=>release(bindings[e.key]));
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  $('manual').onchange=()=>{session.manual=$('manual').checked;controls();};
  $('start').onclick=begin;$('reset').onclick=restart;$('replay').onclick=restart;$('pause').onclick=pause;
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('code').value);$('copyState').textContent='Receipt copied. Give it to the host with your four words.';}
    catch{$('code').focus();$('code').select();$('copyState').textContent='Receipt selected. Use your device’s Copy command.';}
  };
  lobby();
})();
