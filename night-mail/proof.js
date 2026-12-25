/* A receipt represents inputs, never a client-supplied score or win bit. */
'use strict';
globalThis.ShiftProof = (() => {
  const games=[globalThis.ParcelDrop,globalThis.SignalRelay,globalThis.Switchboard];
  const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const limit=2400;
  function seed(round,ticket,cab) {
    return (parseInt(round,16) ^ Math.imul(Number(ticket),0x9e3779b1) ^ Math.imul(cab+1,0x1f123bb5))>>>0;
  }
  function start(round,ticket,cab) {
    return games[cab].init(seed(round,ticket,cab));
  }
  function trace(actions) {
    let output='';
    for(let i=0;i<actions.length;){
      let count=1;
      while(count<6 && actions[i+count]===actions[i])count++;
      output+=alphabet[actions[i]+5*(count-1)];i+=count;
    }
    return output;
  }
  function receipt(round,ticket,cab,actions) {
    return ['M1',round,ticket,cab+1,trace(actions)].join('-');
  }
  function replay(input,round,ticket) {
    if(typeof input!=='string'||input.length>3100)return null;
    const fields=input.toUpperCase().replace(/\s/g,'').split('-');
    if(fields.length!==5||fields[0]!=='M1'||fields[1]!==round||fields[2]!==ticket||
       !/^[1-3]$/.test(fields[3])||!fields[4].length||fields[4].length>limit)return null;
    const cab=Number(fields[3])-1,game=games[cab];
    const state=start(round,ticket,cab);
    const actions=[];
    for(const c of fields[4]){
      const val=alphabet.indexOf(c);
      if(val<0||val>=30)return null;
      for(let j=0;j<=Math.floor(val/5);j++){
        if(state.won||state.lost||actions.length>=limit)return null;
        actions.push(val%5);
        game.step(state,val%5);
      }
    }
    if(!state.won||state.lost||state.score<game.target||state.tick!==actions.length||
       trace(actions)!==fields[4])return null;
    return {cab,ticks:actions.length,score:state.score};
  }
  function judge(config,ticket,code,input){
    const proof=replay(code,config.round,ticket);
    if(!proof)return {status:'invalid'};
    if(config.assignments[proof.cab]!==config.dispatch)return {status:'route',proof};
    const words=String(input).toLowerCase().match(/[a-z]+/g)||[];
    if(words.length!==4||words.join(' ')!==config.words.join(' '))return {status:'words',proof};
    return {status:'accepted',proof};
  }
  return Object.freeze({games,limit,start,receipt,replay,judge});
})();
