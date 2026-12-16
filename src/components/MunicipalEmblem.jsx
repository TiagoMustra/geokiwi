import Portugal from './PortugalSymbol.jsx';
import { Earth, Capitol, Liberty, Cursor, Quill } from './BadgeSymbols.jsx';
import { badgeGoal } from '../lib/municipal-badges.js';
import { boardLabel } from '../lib/ranked-modes.js';
import { useLocale } from '../i18n/LocaleContext.jsx';

export const awards = [
  { pt:'Mapa perfeito', en:'Perfect map' },
  { pt:'Mestre', en:'Master' },
  { pt:'Lenda', en:'Legend' },
];

function TrophySymbol({ mode }) {
  if (mode.municipal) return <Portugal variant="rooster"/>;
  if (mode.category === 'paises') return <g transform="translate(3 -1)"><Earth/></g>;
  if (mode.category === 'capitais') return <g transform="translate(3 -1)"><Capitol/></g>;
  return <g transform="translate(5 -2)"><Liberty/></g>;
}

function Pedestal({ tier }) {
  const width = 16 + tier * 4;
  return <>
    <g transform={`translate(${20 - width / 2} 29)`}>
      <rect width={width} height={tier + 2} fill="var(--shade)"/>
      <rect width={width} height="1" fill="var(--light)"/>
      <rect x="1" y="1" width={width - 2} height="1" fill="var(--metal)"/>
    </g>
    {tier >= 2 && <>
      <path fill="var(--shade)" d="M8 32h24v3H8z"/>
      <path fill="var(--metal)" d="M6 34h28v2H6z"/>
      <path fill="var(--edge)" d="M6 36h28v1H6z"/>
    </>}
    {tier === 3 && <>
      <path fill="var(--metal)" d="M4 35h32v2H4z"/>
      <path fill="var(--light)" d="M4 35h7v1H4zM26 35h8v1h-8z"/>
      <path fill="#07544e" d="M17 31h6v4h-6z"/>
      <path fill="#83ffd8" d="M18 31h4v2h-4z"/>
    </>}
  </>;
}

export default function RankedEmblem({ mode, tier, size }) {
  const { locale } = useLocale();
  const award = awards[tier - 1];
  if (!award) return null;
  const label = [boardLabel(mode,locale==='en'), award[locale], badgeGoal(mode,tier)].filter(Boolean).join(' · ');
  return <svg className="municipal-emblem" data-tier={tier} width={size} height={size} viewBox="0 0 40 40"
    role="img" aria-label={label} shapeRendering="crispEdges">
    <title>{label}</title>
    <g transform="translate(-2 0)"><TrophySymbol mode={mode}/></g>
    <Pedestal tier={tier}/>
    {mode.typed ? <Quill/> : <Cursor/>}
    {tier === 3 && size >= 52 &&
      <path className="emblem-glint" fill="#fffad9" d="M33 4h1v2h2v1h-2v2h-1V7h-2V6h2z"/>}
  </svg>;
}
