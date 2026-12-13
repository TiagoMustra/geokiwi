import { pointsColor } from '../lib/points-feedback.js';
import { useLocale } from '../i18n/LocaleContext.jsx';
import '../points-feedback.css';

export function PointsBurst({ points, placement }) {
  return <span className="points-burst" data-placement={placement} style={{ '--points-color': pointsColor(points) }} aria-hidden="true">+{points}</span>;
}
export function EarnedPoints({points,children}){
 const {locale}=useLocale();
 const unit = locale === 'en' ? (points === 1 ? 'point' : 'points') : (points === 1 ? 'ponto' : 'pontos');
 return <strong className="earned-points" style={{color:pointsColor(points)}}>+{points} {unit}{children}</strong>;
}
