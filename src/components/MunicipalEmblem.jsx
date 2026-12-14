import Portugal from './PortugalSymbol.jsx';
import { pixelGlyphs } from './pixel-icons.js';
import { Earth, Capitol, Liberty } from './BadgeSymbols.jsx';
import { badgeGoal } from '../lib/municipal-badges.js';
import { boardLabel } from '../lib/ranked-modes.js';
import { useLocale } from '../i18n/LocaleContext.jsx';

export const awards = [
  { pt:'Mapa perfeito', en:'Perfect map' },
  { pt:'Mestre', en:'Master' },
  { pt:'Lenda', en:'Legend' },
];

function Crosshair() {
  return <g transform="translate(20 10) scale(.875)" fillRule="evenodd">
    <path d={pixelGlyphs.crosshair} stroke="var(--edge, #713412)" strokeWidth="2.5"/>
    <path d={pixelGlyphs.crosshair} fill="var(--metal, #ffcb48)"/>
    <path fill="var(--light, #fff4ad)" d="M7 0h2v3H7zM7 7h2v2H7z"/>
  </g>;
}

function MapPin() {
  return <g transform="translate(6 4)">
    <path fill="var(--edge, #713412)" d="M17 8h6v1h2v2h1v6h-1v2h-2v2h-2v2h-2v-2h-2v-2h-2v-2h-1v-6h1V9h2z"/>
    <path fill="var(--metal, #ff951e)" d="M17 9h6v1h2v6h-1v2h-2v2h-1v1h-2v-1h-1v-2h-2v-2h-1v-6h2z"/>
    <path fill="var(--light, #fffbd0)" d="M17 9h6v1h-6v2h-1v2h-1v-4h2zM18 12h4v4h-4z"/>
  </g>;
}

function Quill() {
  return <g transform="translate(0 3)">
    <path fill="var(--edge, #633818)" d="M17 26v-3h2v-4h1v-4h2v-3h3V9h3V8h5v7h-1v3h-3v2h1v2h-5v1h-4v1h-2v2z"/>
    <path fill="var(--metal, #ffba32)" d="M20 22v-6h2v-3h3v-2h3V9h4v6h-2v2h-3v2h1v1h-4v2z"/>
    <path fill="var(--light, #fffbd0)" d="M21 19v-3h2v-3h2v-2h3V9h4v2h-2v1h-2v2h-2v2h-2v2h-2v1z"/>
    <path fill="var(--shade, #a55313)" d="M18 25v-2h2v-2h2v-2h2v-2h2v-2h2v-2h1v3h-2v2h-2v2h-2v2h-2v2h-2v1z"/>
  </g>;
}

function Laurel() {
  return <path fill="var(--metal, #f7be46)" d="M6 13h2v5H6v-2H5v-2h1zM2 17h2v2h2v3H4v-1H2zM2 23h4v1h2v3H5v-1H3v-1H2zM5 28h5v2h2v2H9v-1H6z"/>;
}

export default function RankedEmblem({ mode, tier, size }) {
  const { locale } = useLocale();
  const award = awards[tier - 1];
  if (!award) return null;
  const Symbol = mode.municipal ? Portugal : mode.category==='paises' ? Earth :
    mode.category==='capitais' ? Capitol : Liberty;
  const label = [boardLabel(mode,locale==='en'), award[locale], badgeGoal(mode,tier)].filter(Boolean).join(' · ');
  return <svg className="municipal-emblem" data-tier={tier} width={size} height={size} viewBox="0 0 40 40"
    role="img" aria-label={label} shapeRendering="crispEdges">
    <title>{label}</title>
    {tier >= 2 && <><Laurel/><g transform="translate(40 0) scale(-1 1)"><Laurel/></g></>}
    <g transform={tier === 1 ? 'translate(-4 -5) scale(1.2)' : undefined}>
      <g className="badge-symbol"><Symbol/></g>
      <g transform={mode.municipal ? 'translate(2 4)' : 'translate(1 3)'}>
        {mode.typed ? <Quill/> : mode.municipal ? <Crosshair/> : <MapPin/>}
      </g>
    </g>
    {tier === 3 && <>
      <path fill="#ffbd36" d="M13 2h2v1h2v1h1V2h1V0h2v2h1v2h1V3h2V2h2v3h-1v3H14V5h-1z"/>
      <path fill="#fff3a7" d="M14 6h12v1H14zM19 1h2v3h-2z"/>
      <path transform={Symbol === Liberty ? "translate(-4 1)" : undefined} className="emblem-glint" fill="#ffffdf" d="M8 5h1v2h2v1H9v2H8V8H6V7h2zM34 25h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/>
    </>}
    {Array.from({length:tier}, (_,i) =>
      <path key={i} fill="var(--metal, #ffdb67)" transform={`translate(${17 + 9*i - (tier-1)*4.5} 33)`}
        d="M2 0h2v2h2v1H5v1H4v1h1v1H3V5H2v1H0V5h1V4H0V2h2z"/>)}
  </svg>;
}
