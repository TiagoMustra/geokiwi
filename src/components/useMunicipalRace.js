import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { normalizeAnswer } from '../lib/game.js';
import { demo, raceChannel, validRaceOrder } from '../lib/municipal-race.js';
import { rankedMode } from '../lib/ranked-modes.js';
import { readCosmetics } from '../lib/profile-cosmetics.js';

export { demo };
export function useMunicipalRace(enabled, mode, ready, applyQueue) {
  const {typed,municipal,size}=rankedMode(mode) ?? {};
  const {client,user}=useAccount();
  const owner=user?.id;
  const initialOwner=useRef(owner);
  const disqualified=useRef(false);
  const [phase,setPhase]=useState(enabled?'loading':'normal');
  const [count,setCount]=useState(3);
  const [start,setStart]=useState(null);
  const [frozen,setFrozen]=useState(null);
  const [receipt,setReceipt]=useState(null);
  const channel=useRef(null);
  const alive=useRef(false);
  const playing=phase==='running';
  const locked=['loading','countdown','error'].includes(phase);
  function interrupt() {
    if(!alive.current)return;
    disqualified.current=true;
    alive.current=false;
    channel.current?.stop();
    setPhase('interrupted');
  }
  useEffect(()=>{
    if(!enabled || !ready)return;
    if(disqualified.current || initialOwner.current!==owner){
      disqualified.current=true;
      setPhase('interrupted');
      return;
    }
    let disposed=false;
    alive.current=true;
    async function send(action,data){
      if(demo)return (await import('../lib/municipal-demo.js')).demoRace(action,{...data,mode});
      if(!owner || !client)throw Error('Sign in required');
      const {data:reply,error}=await client.rpc(municipal?'municipal_race':'ranked_race',{p_action:action,p_data:municipal?data:{...data,mode}})
        .abortSignal(AbortSignal.timeout(6000));
      if(error)throw error;
      return reply;
    }
    setPhase('countdown');
    const tick=setInterval(()=>setCount(n=>Math.max(0,n-1)),1000);
    const launch=setTimeout(async()=>{
      clearInterval(tick);
      setCount(0);
      if(!alive.current || disposed)return;
      try{
        const {queue,token}=await send('start',{typed});
        if(disposed || !alive.current){void send('stop',{token}).catch(()=>{});return;}
        if(!token || ready.length!==size || !validRaceOrder(queue,ready))throw Error('Invalid run');
        channel.current=raceChannel(send,token,interrupt,size);
        applyQueue(queue);
        setStart(performance.now());
        setPhase('running');
      }catch{if(!disposed && alive.current)setPhase('error');}
    },3000);
    const hide=()=>{if(document.hidden)interrupt();};
    const pulse=setInterval(()=>{if(alive.current)channel.current?.submit('pulse');},12000);
    window.addEventListener('pagehide',interrupt);
    document.addEventListener('visibilitychange',hide);
    hide();
    return ()=>{
      disposed=true;
      alive.current=false;
      clearInterval(tick);clearTimeout(launch);clearInterval(pulse);
      window.removeEventListener('pagehide',interrupt);
      document.removeEventListener('visibilitychange',hide);
      channel.current?.stop();
    };
  },[enabled,ready,mode,typed,size,municipal,client,owner,applyQueue]);
  function answer(index,value){
    if(!playing || !alive.current)return;
    const final=index===size-1;
    const sent=channel.current.submit('answer',{index,answer:typed?normalizeAnswer(value??''):String(value??''),
      ...(final?{frame:readCosmetics(owner).frame}:{})});
    if(final){
      alive.current=false;
      setFrozen(performance.now()-start);
      setPhase('sending');
      sent.then(data=>{
        setReceipt(data);
        setPhase(data?'done':'unverified');
      });
    }
  }
  return {mode,phase,locked,count,start,frozen,playing,answer,interrupt,receipt,
    ranked:playing || ['sending','done','unverified'].includes(phase)};
}
