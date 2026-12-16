import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { currentLanternPoints } from './appearance.js';
import { mountNightLake } from './lake.js';

export default function NightBackdrop({ view, paused = false, homeMounted, opening, day, result, locale, onRest, onLantern, scarf, hat }) {
  const handleLantern = useEffectEvent(index => onLantern?.(index));
  const stage = useRef(null);
  const canvas = useRef(null);
  const targets = useRef(null);
  const flight = useRef(null);
  const word = useRef(null);
  const sparks = useRef(null);
  const lake = useRef(null);
  const initial = useRef({ view, locale });

  useLayoutEffect(() => {
    lake.current = mountNightLake({
      stage: stage.current, canvas: canvas.current, targets: targets.current,
      flight: flight.current, word: word.current, sparks: sparks.current,
      ...initial.current, onRest, onLantern: handleLantern,
    });
    return () => { lake.current.dispose(); lake.current = null; };
  }, [onRest]);
  useLayoutEffect(() => { lake.current?.setPaused(paused); }, [paused, onRest]);
  useLayoutEffect(() => { lake.current?.setHomeLayout(homeMounted); }, [homeMounted]);
  useLayoutEffect(() => { lake.current?.setOpening(opening); }, [opening]);
  useLayoutEffect(() => { lake.current?.setAccessories(scarf, hat); }, [scarf, hat]);
  useEffect(() => { lake.current?.setView(view); }, [view]);
  useEffect(() => { lake.current?.setHomePoints(currentLanternPoints(result), locale); }, [result, locale, view]);
  useEffect(() => { lake.current?.setDay(day); }, [day]);

  return <div ref={stage} className="night-world">
    <canvas className="night-landscape" ref={canvas} aria-hidden="true" />
    <div className="night-scene-lines" aria-hidden="true" />
    <div className="night-lantern-targets" ref={targets} role="group" aria-label={locale === 'en' ? 'Lake lanterns' : 'Lanternas do lago'} />
    <div className="night-flight" ref={flight} aria-hidden="true" hidden>
      <span className="night-flight-word" ref={word} />
    </div>
    <div className="night-burn-word" ref={sparks} aria-hidden="true" hidden />
  </div>;
}
