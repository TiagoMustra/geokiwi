import { Icon } from './Icon.jsx';

export function MapSwitch({ checked, onChange, compact = false, label, icon, description }) {
  return <button type="button" className={`keep-correct-control ${checked ? 'is-on' : ''} ${compact ? 'is-compact' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
    <Icon name={icon} size={19} />
    <span className="keep-correct-copy"><strong>{label}</strong>{description && <small>{description}</small>}</span>
    <span className="keep-correct-state">{checked ? 'LIGADO' : 'DESLIGADO'}</span>
    <span className="pixel-switch" aria-hidden="true"><i /></span>
  </button>;
}

export default function KeepCorrectControl({ checked, onChange, compact = false }) {
  return <MapSwitch checked={checked} onChange={onChange} compact={compact}
    label="Manter acertos a verde" icon="check"
    description={checked ? 'As cores ficam no mapa' : 'As cores desaparecem após o feedback'} />;
}
