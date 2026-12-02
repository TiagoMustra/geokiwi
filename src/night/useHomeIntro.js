import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const sessionKey = 'geokiwi:home-visited';
const motionPreference = '(prefers-reduced-motion: reduce)';

function introVariant() {
  const choice = new URLSearchParams(window.location.search).get('intro');
  if (choice === '0') return null;
  return import.meta.env.DEV && choice === '2' ? 'fall' : 'rise';
}

function firstVisit() {
  try { return !window.sessionStorage.getItem(sessionKey); }
  catch { return true; }
}

export default function useHomeIntro(atHome) {
  const [variant] = useState(introVariant);
  const [active, setActive] = useState(() => Boolean(atHome && variant && firstVisit()));

  useLayoutEffect(() => {
    if (!atHome) {
      setActive(false);
      return;
    }
    try { window.sessionStorage.setItem(sessionKey, '1'); }
    catch { /* The intro still works when storage is disabled. */ }
  }, [atHome]);

  useLayoutEffect(() => {
    if (!atHome || !active) return;
    const motion = window.matchMedia(motionPreference);
    const events = new AbortController();
    const finish = () => setActive(false);
    const skip = () => flushSync(finish);
    const capture = { capture: true, signal: events.signal };

    window.addEventListener('keydown', skip, capture);
    window.addEventListener('click', skip, capture);
    window.addEventListener('pointerdown', event => {
      // Let the click land on a visible control before snapping it into place.
      if (!event.target.closest?.('button, a, input, select, summary')) skip();
    }, { ...capture, passive: true });
    motion.addEventListener('change', finish, { signal: events.signal });
    const timer = window.setTimeout(finish, motion.matches ? 300 : 2400);
    return () => {
      events.abort();
      window.clearTimeout(timer);
    };
  }, [active, atHome]);

  useLayoutEffect(() => {
    if (!import.meta.env.DEV || !atHome || !variant || active) return;
    function replay(event) {
      if (event.code !== 'KeyI' || !event.altKey || !event.shiftKey || event.metaKey || event.ctrlKey || event.repeat) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'instant' });
      setActive(true);
    }
    window.addEventListener('keydown', replay);
    return () => window.removeEventListener('keydown', replay);
  }, [active, atHome, variant]);

  return atHome && active ? variant : null;
}
