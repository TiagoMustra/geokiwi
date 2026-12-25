import {useState} from 'react';
import {districts,islandRegions} from '../data/districts.js';
import municipalities from '../data/municipios-index.json';
import {extraQueueIds} from '../lib/extra-game.js';
import {translate} from '../i18n/locale.js';
import {useLocale} from '../i18n/LocaleContext.jsx';
import DistrictPicker from './DistrictPicker.jsx';
import Modal from './Modal.jsx';
import {Icon} from './Icon.jsx';

const choices=[...districts,...islandRegions];
export default function CardScope({selection,onChange}) {
  const {locale}=useLocale(),en=locale==='en';
  const [draft,set]=useState(null);
  const close=()=>set(null);
  const areas=selection;
  const single=choices.find(item=>item.id===areas?.[0]);
  const name=!areas?.length?(en?'All Portugal':'Portugal inteiro'):
    areas.length===1?translate(single.label,locale):areas.length+(en?' regions':' zonas');
  const count=extraQueueIds('municipios',municipalities,selection).length;
  return <>
    <button className="scope-select" aria-haspopup="dialog" onClick={()=>set(selection||[])}>
      {name} · {count}<Icon name="chevron" size={14}/>
    </button>
    {draft!==null&&<Modal className="scope-dialog" title={en?'Practice districts':'Treinar distritos'} onClose={close}>
      <DistrictPicker selected={draft} onChange={set}/>
      <div className="modal-actions">
        <button onClick={()=>{onChange(null);close();}}>{en?'All Portugal':'Portugal inteiro'}</button>
        <button className="primary-button" disabled={!draft.length} onClick={()=>{onChange(draft.length===choices.length?null:draft);close();}}>{en?'Apply':'Aplicar'}</button>
      </div>
    </Modal>}
  </>;
}