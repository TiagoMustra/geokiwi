import {useEffect,useState} from 'react';
import {useAccount} from '../auth/AccountProvider.jsx';
import {demo} from '../lib/municipal-race.js';
import {rankedMode} from '../lib/ranked-modes.js';
import {preferenceKey} from '../lib/municipal-badges.js';

export function useBoard(mode,enabled=true){
  const {typed,municipal}=rankedMode(mode) || {};
  const {client,user}=useAccount();
  const [data,setData]=useState(null);
  const [retry,refresh]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    setData(null);
    async function read(){
      if(demo){
        const {demoBoard,demoBests}=await import('../lib/municipal-demo.js');
        return mode===0?demoBests():demoBoard(typed,mode);
      }
      const {data,error}=await client.rpc(municipal?'municipal_board':'ranked_board',municipal?{p_typed:typed}:{p_mode:mode,p_self:mode===0}).abortSignal(controller.signal);
      if(error||!Array.isArray(data))throw Error();
      return data;
    }
    read().then(rows=>{
      if(controller.signal.aborted)return;
      // The public board may still be on the original schema during rollout.
      const mine=rows.find(row=>row.is_you);
      if(municipal && mine && mine.badge == null){
        try {
          const saved=localStorage.getItem(preferenceKey(demo?'demo':user?.id,typed));
          if(saved!==null)mine.localBadge=Number(saved);
        } catch { /* use highest unlocked tier */ }
      }
      setData(rows);
    })
      .catch(()=>{if(!controller.signal.aborted)setData(false);});
    return ()=>controller.abort();
  },[enabled,mode,municipal,typed,client,user?.id,retry]);
  return {data,reload:()=>refresh(n=>n+1)};
}
