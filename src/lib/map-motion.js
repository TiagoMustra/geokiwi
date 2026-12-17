import { zoomTransform } from 'd3';

// Measure only recent movement so a pause before release stops the map.
export function createMomentum(move, finish = () => {}) {
  let samples = [];
  let frame = null;
  function cancel() {
    samples = [];
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
    finish();
  }
  function record(x, y, time = performance.now()) {
    samples.push({ x, y, time });
    while (samples.length > 1 && time - samples[0].time > 100) samples.shift();
  }
  function release() {
    const first = samples[0], last = samples.at(-1);
    samples = [];
    let previous = performance.now();
    if (!first || first === last || previous - last.time > 65 ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const dt = Math.max(12, last.time - first.time);
    let vx = (last.x - first.x) / dt, vy = (last.y - first.y) / dt;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.1) return false;
    const factor = Math.min(1, 2.4 / speed);
    vx *= factor;
    vy *= factor;
    function tick(now) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      if (elapsed > 150 || Math.hypot(vx, vy) < 0.025) return cancel();
      // Integrate exponential decay in milliseconds, independent of display refresh rate.
      const decay = Math.exp(-elapsed / 155);
      const distance = 155 * (1 - decay);
      move(vx * distance, vy * distance);
      vx *= decay;
      vy *= decay;
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return true;
  }
  return { record, release, cancel };
}

export function mapWheelDelta(event) {
  const unit = event.deltaMode === 1 ? 36 : event.deltaMode ? 180 : 1;
  return Math.max(-1, Math.min(1, -event.deltaY * unit * (event.ctrlKey ? 0.018 : 0.004)));
}

// Use D3's constrained translation so the next gesture starts at the displayed position.
export function bindMapMotion(svg, behavior) {
  const node = svg.node();
  let coasting = false;
  const momentum = createMomentum((dx, dy) => {
    const { k } = zoomTransform(node);
    coasting = true;
    try { svg.call(behavior.translateBy, dx / k, dy / k); }
    finally { coasting = false; }
  });
  const drag = event => /^(mouse|touch)/.test(event?.type) && !(event.touches?.length > 1);
  behavior.wheelDelta(mapWheelDelta)
    .on('start.motion', ({ sourceEvent, transform }) => {
      if (coasting) return;
      momentum.cancel();
      if (drag(sourceEvent)) momentum.record(transform.x, transform.y);
    })
    .on('zoom.motion', ({ sourceEvent, transform }) => {
      if (drag(sourceEvent)) momentum.record(transform.x, transform.y);
      else if (!coasting) momentum.cancel();
    })
    .on('end.motion', ({ sourceEvent }) => {
      if (sourceEvent?.type === 'mouseup' || sourceEvent?.type === 'touchend') momentum.release();
    });
  // At the zoom limit D3 otherwise passes pinch gestures through to the page.
  svg.call(behavior).on('dblclick.zoom', null)
    .on('wheel.limit', event => event.preventDefault(), { passive: false });
  return () => {
    momentum.cancel();
    behavior.on('.motion', null);
    svg.interrupt().on('.zoom', null).on('.limit', null);
  };
}
