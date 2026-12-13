import { useLayoutEffect, useRef } from 'react';

export const compactPlayViewport = '(max-width: 680px)';

// Some mobile browsers resize only the visual viewport when the keyboard opens.
export function useAnswerDock(enabled) {
  const screenRef = useRef(null);
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const viewport = window.visualViewport;
    if (!screen || !viewport || !enabled) return;
    const compact = window.matchMedia(compactPlayViewport);
    function positionAnswer() {
      const covered = compact.matches && viewport.scale === 1
        ? Math.max(0, screen.getBoundingClientRect().bottom - viewport.height - viewport.offsetTop) : 0;
      screen.style.setProperty('--play-keyboard-inset', Math.round(covered) + 'px');
    }
    positionAnswer();
    viewport.addEventListener('resize', positionAnswer);
    viewport.addEventListener('scroll', positionAnswer);
    compact.addEventListener('change', positionAnswer);
    return () => {
      screen.style.removeProperty('--play-keyboard-inset');
      viewport.removeEventListener('resize', positionAnswer);
      viewport.removeEventListener('scroll', positionAnswer);
      compact.removeEventListener('change', positionAnswer);
    };
  }, [enabled]);
  return screenRef;
}
