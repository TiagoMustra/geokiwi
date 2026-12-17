import { pointer } from 'd3';

export function MapRipple() {
  return <g className="map-ripple" aria-hidden="true" pointerEvents="none">
    <circle r="34" opacity="0" stroke="currentColor" strokeWidth="6" fill="none" />
    <circle r="30" opacity="0" stroke="currentColor" strokeWidth="4" fill="none" />
    <g opacity="0">
      <circle cx="-24" cy="-12" r="2.6" fill="#ef967e" />
      <circle cx="-10" cy="-24" r="1.8" fill="#ffda86" />
      <path d="M8 -24l1.5 4 4 1.5-4 1.5L8 -13l-1.5-4-4-1.5 4-1.5Z" fill="#92dfca" />
      <circle cx="26" cy="-6" r="2.2" fill="#c2adff" />
      <circle cx="21" cy="14" r="2.5" fill="#ffaf85" />
      <circle cx="6" cy="24" r="1.7" fill="#ffe49d" />
      <path d="M-10 21l1.5 3.5L-5 26l-3.5 1.5L-10 31l-1.5-3.5L-15 26l3.5-1.5Z" fill="#92caff" />
      <circle cx="-23" cy="10" r="1.8" fill="#b9e791" />
    </g>
  </g>;
}

export function pulseMap(event, correct) {
  if (event.defaultPrevented || !event.detail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const svg = event.currentTarget.ownerSVGElement;
  const ripple = svg.querySelector('.map-ripple');
  const [outer, inner, sparks] = ripple.children;
  const [x, y] = pointer(event, svg);
  ripple.setAttribute('transform', `translate(${x},${y})`);
  ripple.style.color = correct ? 'var(--map-correct)' : 'var(--map-wrong)';
  ripple.getAnimations({ subtree: true }).forEach(animation => animation.cancel());

  const wave = [
    { transform: 'scale(.08)', opacity: .85 },
    { transform: 'scale(.72)', opacity: .48, offset: .33 },
    { transform: 'scale(1)', opacity: 0 },
  ];
  outer.animate(wave, { duration: 390, easing: 'ease-out' });
  if (!correct) return;
  inner.animate(wave, { duration: 350, delay: 105, easing: 'ease-out' });
  sparks.animate([
    { transform: 'translateY(0) scale(.08)', opacity: 0 },
    { transform: 'translateY(0) scale(.62)', opacity: 1, offset: .2 },
    { transform: 'translateY(1px) scale(.94)', opacity: .85, offset: .45 },
    { transform: 'translateY(7px) scale(1.12)', opacity: 0 },
  ], { duration: 410, easing: 'ease-out' });
}
