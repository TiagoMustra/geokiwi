import { useLayoutEffect, useRef } from 'react';
import { createLanternBackdrop, SCENE_HEIGHT } from '../../night/scenery.js';

// A still frame of the lake keeps the text legible without a second animation loop.
export default function QuizLandscape() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      const columns = Math.max(130, Math.round(width / height * SCENE_HEIGHT));
      if (canvas.width === columns && canvas.height === SCENE_HEIGHT) return;
      canvas.width = columns;
      canvas.height = SCENE_HEIGHT;
      const context = canvas.getContext('2d');
      const { distant } = createLanternBackdrop(columns);
      for (const layer of Object.values(distant)) context.drawImage(layer, 0, 0);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas className="quiz-landscape" ref={ref} aria-hidden="true"/>;
}
