import { Icon } from './Icon.jsx';
import Modal from './Modal.jsx';
import RestartButton from './RestartButton.jsx';
import LanguageControl from './LanguageControl.jsx';

// Keep one set of mode-specific actions. On small screens the dialog owns them.
export default function PlayControls({ className = '', open, onOpen, onRestart, children }) {
  const close = () => onOpen(false);
  return <>
    <div className={`play-controls ${className}`}>
      <div className="play-controls-top compact-settings">
        <button type="button" className="play-settings-button" aria-label="Opções de jogo"
          aria-haspopup="dialog" onClick={() => onOpen(true)}><Icon name="settings" size={18}/></button>
      </div>
      <LanguageControl/>
      <RestartButton onClick={onRestart}/>
      {children}
    </div>
    {open && <Modal title="Opções de jogo" onClose={close} className="compact-play-dialog">
      <div className="play-settings-content">
        <LanguageControl/>
        <div className="compact-mode-options">
          {children}
          <RestartButton onClick={() => { close(); onRestart(); }}/>
        </div>
        <div className="modal-actions"><button className="primary-button" onClick={close}>CONTINUAR A JOGAR</button></div>
      </div>
    </Modal>}
  </>;
}
