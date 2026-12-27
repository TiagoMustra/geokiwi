import { useLayoutEffect, useState } from 'react';

const motionPreference = '(prefers-reduced-motion: reduce)';

function introVariant() {
  const choice = new URLSearchParams(window.location.search).get('intro');
  return import.meta.env.DEV && choice === '2' ? 'fall' : 'rise';
}

export default function useHomeIntro(atHome) {
  const [variant] = useState(introVariant);
  // Run once per page load. Returning from a game keeps the menu ready.
  const [active, setActive] = useState(atHome);

  useLayoutEffect(() => {
    if (!active) return;
    if (!atHome) {
      setActive(false);
      return;
    }
    const motion = window.matchMedia(motionPreference);
    const finish = () => setActive(false);
    motion.addEventListener('change', finish);
    const timer = window.setTimeout(finish, motion.matches ? 300 : 2400);
    return () => {
      motion.removeEventListener('change', finish);
      window.clearTimeout(timer);
    };
  }, [active, atHome]);

  useLayoutEffect(() => {
    if (!import.meta.env.DEV || !atHome || active) return;
    function replay(event) {
      if (event.code !== 'KeyI' || !event.altKey || !event.shiftKey || event.metaKey || event.ctrlKey || event.repeat) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'instant' });
      setActive(true);
    }
    window.addEventListener('keydown', replay);
    return () => window.removeEventListener('keydown', replay);
  }, [active, atHome]);

  return atHome && active ? variant : null;
}
