import { clamp, pixels, randomFrom, smooth, surface } from './canvas.js';
import { createLanternBackdrop, FIRE, SCENE_HEIGHT } from './scenery.js';
import { collide, createDailyLanterns, paintLantern } from './lanterns.js';
import { tierFor } from './appearance.js';

const cameraTravel = 57;
const worldHeight = SCENE_HEIGHT + cameraTravel;
const cameraDuration = 1420;
const openingHold = 350;
const openingArrival = 1550;
const defaultPalette = [30, 100, 85, 60, 10];
const locations = [[.24, .26], [.71, .56], [.51, .82], [.86, .19], [.075, .65]];
const mobileLocations = [[.26, .24], [.69, .67], [.48, .20], [.92, .28], [.06, .68]];

function paintPine(ctx, x, base, height, ink, rim, seed) {
  const random = randomFrom(seed);
  const top = base - height;
  for (let y = top; y <= base; y++) {
    const level = (y - top) / height;
    const branch = (level * 8) % 1;
    const span = Math.max(1, Math.floor(level * height * (.085 + branch * .13)) + Math.round(random() * 2));
    const center = x + Math.round(level ** 2 * 4);
    pixels(ctx, ink, center - span, y, span * 2 + 1);
    if (branch > .65 && random() > .5) pixels(ctx, rim, center + Math.floor(span * .45), y, Math.max(1, span * .48));
  }
  pixels(ctx, ink, x + 3, base, 3, 7);
}

function distantLake(width, landscape) {
  const random = randomFrom(734);
  const trees = surface(width, SCENE_HEIGHT + 54);
  const stars = Array.from({ length: Math.round(width * .32) }, () => ({
    x: random() * width, y: -3 + random() * 104, phase: random() * Math.PI * 2, bright: random(),
  }));
  const ripples = Array.from({ length: Math.round(width * .16) }, () => ({
    x: random() * width, y: 120 + random() * 46, length: 2 + random() * 8, phase: random() * 6,
  }));
  const motes = Array.from({ length: Math.min(20, Math.round(width * .08)) }, () => ({
    x: random() * width, y: 100 + random() * 70, phase: random() * 6, warm: random() > .56,
  }));
  const highSkyStars = Array.from({ length: Math.round(width * .24) }, () => ({
    x: random() * width, y: -57 + random() * SCENE_HEIGHT, phase: random() * Math.PI * 2, bright: random(),
  }));
  for (const [ratio, base, size, near] of [
    [.065, 137, 100, false], [.139, 133, 67, false], [.194, 116, 44, false],
    [.887, 130, 84, false], [.951, 146, 121, false],
    [-.021, 161, 154, true], [.033, 148, 121, true], [1.012, 160, 163, true], [.962, 150, 117, true],
  ]) {
    paintPine(trees, width * ratio, base, Math.min(size, width * .46), near ? '#080f17' : '#101d27',
      near ? '#15242c' : '#213238', Math.round(ratio * 1000) + 78);
  }
  return { ...landscape, trees: trees.canvas, stars, highSkyStars, ripples, motes };
}

function lakeOffsets(camera, opening) {
  const lift = opening * SCENE_HEIGHT;
  return {
    sky: cameraTravel + lift * .14,
    mountains: cameraTravel + lift * .47,
    forest: cameraTravel + lift * .63,
    shore: cameraTravel + lift * .82,
    trees: -camera * 7 + lift * 1.86,
    stars: cameraTravel * (.58 + camera * .42) + lift * .105,
  };
}

function paintStars(ctx, stars, y, light, time, reduced) {
  for (const [index, star] of stars.entries()) {
    const sparkle = reduced ? .7 : .63 + .28 * Math.sin(time * .95 + star.phase);
    ctx.globalAlpha = light * (.22 + star.bright * .44) * sparkle;
    const sy = star.y + y;
    pixels(ctx, index % 6 === 0 ? '#eadfc3' : '#9bbcce', star.x, sy);
    if (star.bright > .94) pixels(ctx, '#708da5', star.x - 1, sy, 3);
  }
}

function paintDistantDetails(ctx, details, width, camera, offsets, opening, time, reduced) {
  const light = 1 - smooth(.3, .96, camera);
  paintStars(ctx, details.stars, offsets.stars, light, time, reduced);
  if (opening > 0) paintStars(ctx, details.highSkyStars, offsets.stars, opening * .72, time, reduced);
  for (const ripple of details.ripples) {
    const shimmer = reduced ? .5 : .5 + .5 * Math.sin(time * 1.1 + ripple.phase);
    const reflection = 1 - Math.min(1, Math.abs(ripple.x / width - .72) * 2);
    ctx.globalAlpha = (.09 + .21 * shimmer) * light * reflection;
    pixels(ctx, '#76b2b7', ripple.x, offsets.shore + ripple.y, ripple.length);
  }
  ctx.globalAlpha = light * .83;
  ctx.drawImage(details.trees, 0, Math.round(offsets.trees));
  for (const mote of details.motes) {
    const drift = reduced ? 0 : Math.sin(time * .45 + mote.phase);
    ctx.globalAlpha = light * (.24 + .16 * drift);
    pixels(ctx, mote.warm ? '#d9b677' : '#95b8a4', mote.x + drift * 4, offsets.shore + mote.y + drift * 3);
  }
  ctx.globalAlpha = 1;
}

// Measure the settled layout even while the button and heading animate with translate.
function layoutTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

export function mountNightLake({ stage, canvas, targets, flight, word, sparks, view, locale, onRest, onLantern }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return { setView(next) { if (next !== "profile") onRest(next); }, setHomeLayout() {}, setOpening() {}, setHomePoints() {}, setDay() {}, setAccessories() {}, setPaused() {}, dispose() {} };
  const events = new AbortController();
  const chrome = stage.parentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 720px)');
  let camera = view === 'daily' ? 1 : 0, goal = camera, origin = camera, cameraStart = null;
  let profileSide = view === 'profile' ? 1 : 0;
  let profileTarget = profileSide;
  let openingStart = null;
  let art, detail, camp, dailyCanvas, size, width, lastFrame, animation, bounds;
  let kiwiWalkTime = 0;
  let scarf, hat;
  let bodies = [], pointer, homePoints, pointsKey, day, outcome, lastOutcomeKey;
  let clickSparks = [];
  let dailyEntry, gamesTitle, observedHero;
  let scrollTop = window.scrollY;
  let profileEntryScroll = scrollTop;
  let language = locale;
  let paused = false;
  const wake = () => { if (!paused && animation == null) animation = requestAnimationFrame(frame); };
  const stop = () => {
    if (animation != null) cancelAnimationFrame(animation);
    animation = null;
    lastFrame = undefined;
  };
  canvas.style.height = `${worldHeight / SCENE_HEIGHT * 100}%`;

  function updateFraming() {
    // Keep scene pixels fixed in world coordinates and move the composited canvas.
    canvas.style.transform = `translate3d(0, ${-camera * cameraTravel / worldHeight * 100}%, 0)`;
    const home = 1 - smooth(.02, .29, camera);
    const daily = smooth(.62, .99, camera);
    chrome.style.setProperty('--home-visibility', home);
    chrome.style.setProperty('--daily-visibility', daily);
    chrome.style.setProperty('--home-travel', `${-24 * (1 - home)}px`);
    chrome.style.setProperty('--daily-travel', `${12 * (1 - daily)}px`);
  }
  updateFraming();

  function fitHomeLanterns() {
    if (!dailyEntry || !gamesTitle || !bounds || !size.height) return;
    // Offsets are measured in menu pixels, while the lake fills the unscaled viewport.
    const menu = dailyEntry.closest('.home-shell');
    const zoom = Number.parseFloat(getComputedStyle(menu).zoom) || 1;
    const scale = zoom * SCENE_HEIGHT / size.height;
    const top = (layoutTop(dailyEntry) + dailyEntry.offsetHeight) * scale;
    const bottom = layoutTop(gamesTitle) * scale;
    if (bottom <= top) return;
    const inset = Math.min(10, (bottom - top) * .28);
    bounds.minY = top + inset;
    bounds.maxY = bottom - inset;
    for (const body of bodies) {
      const homeY = bounds.minY + (bounds.maxY - bounds.minY) * body.lane;
      body.y = clamp(body.y + homeY - body.homeY, bounds.minY, bounds.maxY);
      body.homeY = homeY;
    }
  }

  function populate() {
    if (!width) return;
    const mobile = narrow.matches;
    const [left, right] = mobile ? [.07, .93] : [.15, .86];
    bounds = { minX: width * left, maxX: width * right,
      minY: bounds?.minY ?? SCENE_HEIGHT * .43, maxY: bounds?.maxY ?? SCENE_HEIGHT * .55 };
    const points = homePoints ?? defaultPalette;
    const positions = mobile ? mobileLocations : locations;
    bodies = points.flatMap((score, index) => {
      const tier = tierFor(score);
      if (!tier) return [];
      const [rx, ry] = positions[index];
      const x = bounds.minX + (bounds.maxX - bounds.minX) * rx;
      const y = bounds.minY + (bounds.maxY - bounds.minY) * ry;
      const radius = 4 + tier.width * .37;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'night-lantern-target';
      button.setAttribute('aria-label', language === 'en'
        ? `Push the ${tier.en} lantern${homePoints ? ` from round ${index + 1}` : ''}`
        : `Empurrar a lanterna ${tier.pt}${homePoints ? ` da ronda ${index + 1}` : ''}`);
      const body = { tier, x, y, homeX: x, homeY: y, lane: ry, radius, inverseMass: 1 / radius ** 2,
        vx: 0, vy: 0, phase: index * 2.35, button };
      button.addEventListener('click', () => {
        if (targets.hidden || reduced.matches || goal !== 0 || cameraStart !== null) return;
        onLantern?.(index);
        body.vx = (body.x > width / 2 ? -1 : 1) * 46;
        body.vy = body.y > body.homeY ? -12 : 12;
        scatterClickSparks({ x: body.screenX, y: body.screenY + (profileTarget ? 0 : scrollTop / size.height * SCENE_HEIGHT), tier });
      });
      return [body];
    });
    [...bodies].sort((a, b) => a.homeX - b.homeX).forEach((body, rank) => { body.sideRank = rank; });
    fitHomeLanterns();
    targets.replaceChildren(...bodies.map(body => body.button));
  }

  function scatterClickSparks({ x, y, tier }) {
    const now = performance.now();
    const count = 14;
    for (let i = 0; i < count; i++) {
      const angle = (i + Math.random()) / count * Math.PI * 2;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const speed = 16 + Math.random() * 26;
      clickSparks.push({
        x: x + dx * tier.width * .3, y: y + dy * tier.height * .3,
        vx: dx * speed, vy: dy * speed - 10,
        start: now, lifetime: 440 + Math.random() * 330,
        color: i % 4 === 0 ? tier.core : tier.color, size: i % 5 === 0 ? 2 : 1,
      });
    }
    if (clickSparks.length > 56) clickSparks.splice(0, clickSparks.length - 56);
    wake();
  }

  function paintClickSparks(now, scrollOffset) {
    clickSparks = clickSparks.filter(spark => now - spark.start < spark.lifetime);
    for (const spark of clickSparks) {
      const age = Math.max(0, now - spark.start);
      const time = age / 1000;
      const spread = (1 - Math.exp(-2 * time)) / 2;
      ctx.globalAlpha = .92 * (1 - smooth(.15, 1, age / spark.lifetime));
      pixels(ctx, spark.color, spark.x + spark.vx * spread,
        spark.y + spark.vy * spread + 13 * time ** 2 - scrollOffset, spark.size, spark.size);
    }
    ctx.globalAlpha = 1;
  }

  function simulate(dt, time) {
    const drag = Math.exp(-dt * 1.65);
    for (const body of bodies) {
      const breezeX = Math.sin(time * .49 + body.phase) * 15;
      const breezeY = Math.cos(time * .65 + body.phase) * 6;
      body.vx = (body.vx + (body.homeX + breezeX - body.x) * dt * .95) * drag;
      body.vy = (body.vy + (body.homeY + breezeY - body.y) * dt * 1.4) * drag;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }
    for (const [index, body] of bodies.entries()) {
      for (const other of bodies.slice(index + 1)) collide(body, other);
      const x = clamp(body.x, bounds.minX, bounds.maxX);
      const y = clamp(body.y, bounds.minY, bounds.maxY);
      if (x !== body.x) body.vx *= -.65;
      if (y !== body.y) body.vy *= -.62;
      body.x = x;
      body.y = y;
    }
  }

  function movePointer(event) {
    if (reduced.matches || camera !== 0 || openingStart !== null || !width || event.pointerType !== 'mouse') return;
    if (!event.target.closest?.('.night-lantern-target') && event.target.closest?.('button, input, a, summary')) { pointer = null; return; }
    const x = (event.clientX - size.left) / size.width * width;
    const y = (event.clientY - size.top) / size.height * SCENE_HEIGHT;
    if (pointer) {
      const motion = Math.min(7, Math.hypot(x - pointer.x, y - pointer.y));
      for (const body of bodies) {
        const dx = body.screenX - x, dy = body.screenY - y, distance = Math.hypot(dx, dy);
        if (distance >= 18 || distance < .1) continue;
        const push = motion * (1 - distance / 18) * 1.6;
        body.vx = clamp(body.vx + dx / distance * push, -52, 52);
        body.vy = clamp(body.vy + dy / distance * push, -34, 34);
      }
    }
    pointer = { x, y };
  }

  function animateWord(now) {
    const tier = tierFor(outcome?.points);
    const age = outcome ? now - outcome.start : Infinity;
    const tossing = camera === 1 && !reduced.matches && tier && age < tier.flight;
    const burning = camera === 1 && !reduced.matches && tier && age >= tier.flight && age < tier.flight + 900;
    flight.hidden = !tossing;
    sparks.hidden = !burning;
    if (tossing) {
      const t = clamp(age / tier.flight, 0, 1);
      const start = .91, end = FIRE.intake / SCENE_HEIGHT;
      const lift = .115 + start - end;
      const fall = (Math.sqrt(lift) + Math.sqrt(end - start + lift)) ** 2;
      const x = .47 + (FIRE.x - .47) * t;
      const y = start + (end - start) * t - fall * t * (1 - t);
      const melt = smooth(.86, 1, t);
      flight.style.setProperty('--word-x', `${x * 100}%`);
      flight.style.setProperty('--word-y', `${y * 100}%`);
      flight.style.setProperty('--dim', (tier.points / 100) * (1 - melt) * .55);
      word.style.opacity = 1 - melt;
      word.style.transform = `translate(-50%, -50%) rotate(${-6 * Math.sin(t * Math.PI) + 9 * melt}deg) scale(${1 - .67 * melt})`;
    }
    if (burning) {
      const strength = tier.points / 100;
      const progress = clamp((age - tier.flight) / (400 + 500 * strength), 0, 1);
      const burst = 1 - (1 - progress) ** 2.3;
      sparks.style.opacity = 1 - smooth(.06, 1, progress);
      for (const [index, letter] of Array.from(sparks.children).entries()) {
        const direction = index / Math.max(1, sparks.children.length - 1) * 2 - 1;
        const height = (.8 + Math.sin(index * 2.61) * .32) * (1.4 + strength * 2.8);
        letter.style.transform = `translate(${direction * (1 + strength * 2.9) * burst}em, ${-height * burst + .8 * progress ** 2}em) rotate(${direction * (25 + strength * 60) * burst}deg)`;
      }
    }
  }

  function resize() {
    size = stage.getBoundingClientRect();
    const next = clamp(Math.round(size.width / Math.max(1, size.height) * SCENE_HEIGHT), 94, 640);
    if (next !== width) {
      width = canvas.width = next;
      canvas.height = worldHeight;
      ctx.imageSmoothingEnabled = false;
      art = createLanternBackdrop(width);
      detail = distantLake(width, art.distant);
      dailyCanvas = surface(width, SCENE_HEIGHT);
      camp = createDailyLanterns(width, art);
      const historical = outcome && performance.now() - outcome.start > 3800;
      camp.setDay({ ...day, outcome: historical ? null : outcome });
      populate();
    } else fitHomeLanterns();
    wake();
  }

  function frame(now) {
    animation = null;
    if (!detail || document.hidden) { lastFrame = undefined; return; }
    const dt = clamp((now - (lastFrame ?? now)) / 1000, 0, .04);
    lastFrame = now;
    let arrived = false;
    if (cameraStart !== null) {
      const t = reduced.matches ? 1 : clamp((now - cameraStart) / cameraDuration, 0, 1);
      camera = origin + (goal - origin) * smooth(0, 1, t);
      if (t === 1) { camera = goal; cameraStart = null; arrived = true; }
      updateFraming();
    }
    profileSide += (profileTarget - profileSide) * (reduced.matches ? 1 : 1 - Math.exp(-5 * dt));
    const openingAge = openingStart === null ? Infinity : now - openingStart;
    if (openingAge >= openingArrival) openingStart = null;
    const opening = 1 - smooth(openingHold, openingArrival, openingAge);
    targets.hidden = reduced.matches || camera !== 0 || cameraStart !== null || openingStart !== null || !bodies.length;
    const offsets = camera < 1 ? lakeOffsets(camera, opening) : null;
    pixels(ctx, '#08101b', 0, 0, width, worldHeight);
    if (offsets) {
      ctx.drawImage(detail.sky, 0, Math.round(offsets.sky));
      ctx.drawImage(detail.mountains, 0, Math.round(offsets.mountains));
      ctx.drawImage(detail.forest, 0, Math.round(offsets.forest));
      ctx.drawImage(detail.shore, 0, Math.round(offsets.shore));
    }
    const campLight = smooth(.12, .95, camera);
    let kiwiLighting;
    if (campLight > 0) {
      kiwiLighting = camp.draw(dailyCanvas, now, reduced.matches);
      ctx.globalAlpha = campLight;
      ctx.drawImage(dailyCanvas.canvas, 0, cameraTravel);
      ctx.globalAlpha = 1;
    }
    if (offsets) {
      paintDistantDetails(ctx, detail, width, camera, offsets, opening, now / 1000, reduced.matches);
      if (camera === 0 && openingStart === null && !reduced.matches) simulate(dt, now / 1000);
      const opacity = 1 - smooth(.18, .75, camera);
      const homeScroll = profileTarget ? profileEntryScroll : scrollTop;
      const scrollOffset = homeScroll / Math.max(1, size.height) * SCENE_HEIGHT;
      for (const [index, body] of bodies.entries()) {
        const delay = index * 64;
        const remaining = 1 - smooth(420 + delay, 1290 + delay, openingAge);
        const leftCount = Math.floor(bodies.length / 2);
        const left = body.sideRank < leftCount;
        const slot = left ? body.sideRank : bodies.length - 1 - body.sideRank;
        const edge = left ? .045 + slot * .035 : .955 - slot * .035;
        const lanternX = clamp(body.x + (width * edge - body.homeX) * profileSide + Math.sin(remaining * Math.PI) * Math.cos(body.phase) * 9, body.radius, width - body.radius);
        const sideCount = left ? leftCount : bodies.length - leftCount;
        const lane = (slot + .5) / sideCount;
        const profileY = SCENE_HEIGHT * (.09 + .82 * lane + (left ? .025 : -.025));
        const homeY = body.y - scrollOffset;
        const restingY = homeY + (profileY - body.homeY + scrollOffset) * profileSide;
        const lanternY = restingY - (restingY + 16) * remaining;
        const profileOpacity = size.width <= 680 ? 1 - .7 * profileSide : 1;
        const glow = opacity * profileOpacity * (1 - smooth(.88, 1, remaining));
        if (glow > 0) paintLantern(ctx, body.tier, lanternX, lanternY, glow, .62);
        const screenY = lanternY - camera * cameraTravel;
        body.screenX = lanternX;
        body.screenY = screenY;
        body.button.hidden = screenY < 0 || screenY > SCENE_HEIGHT;
        if (!targets.hidden && !body.button.hidden) {
          const x = lanternX / width * size.width;
          const top = screenY / SCENE_HEIGHT * size.height;
          body.button.style.transform = `translate(${x}px, ${top}px) translate(-50%, -50%)`;
        }
      }
      if (!targets.hidden && clickSparks.length) paintClickSparks(now, profileTarget ? 0 : scrollOffset);
    }
    // Both views share one bird on the shore. Keep its walking pose while the camera pans.
    if (camera === 1 && cameraStart === null && !arrived && !reduced.matches && !kiwiLighting?.points) {
      kiwiWalkTime += dt * 1000;
    }
    ctx.save();
    ctx.translate(0, Math.round(offsets?.shore ?? cameraTravel));
    art.kiwi(ctx, now, kiwiWalkTime, reduced.matches, kiwiLighting, scarf, hat);
    ctx.restore();
    animateWord(now);
    if (arrived) onRest(goal === 1 ? 'daily' : 'home');
    if (!reduced.matches || cameraStart !== null) wake();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  const header = stage.parentElement.querySelector('.site-header');
  if (header) observer.observe(header);
  const options = { signal: events.signal };
  window.addEventListener('pointermove', movePointer, { ...options, passive: true });
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) pointer = null; }, options);
  window.addEventListener('scroll', () => {
    scrollTop = window.scrollY;
    pointer = null;
    wake();
  }, { ...options, passive: true });
  reduced.addEventListener('change', () => {
    openingStart = null;
    clickSparks = [];
    wake();
  }, options);
  narrow.addEventListener('change', () => { populate(); wake(); }, options);
  document.addEventListener('visibilitychange', wake, options);
  resize();

  return {
    setHomeLayout(mounted) {
      if (observedHero) observer.unobserve(observedHero);
      const home = mounted ? stage.parentElement.querySelector('.home-shell') : null;
      dailyEntry = home?.querySelector('#daily-entry');
      gamesTitle = home?.querySelector('#games-title');
      observedHero = dailyEntry?.parentElement;
      if (observedHero) observer.observe(observedHero);
      fitHomeLanterns();
      wake();
    },
    setView(next) {
      if (next === 'profile' && !profileTarget) profileEntryScroll = scrollTop;
      profileTarget = Number(next === 'profile');
      wake();
      const to = next === 'daily' ? 1 : 0;
      if (to === goal) return;
      origin = camera;
      goal = to;
      openingStart = null;
      pointer = null;
      clickSparks = [];
      cameraStart = performance.now();
      wake();
    },
    setOpening(active) {
      openingStart = active && !reduced.matches ? performance.now() : null;
      pointer = null;
      clickSparks = [];
      wake();
    },
    setHomePoints(points, nextLocale) {
      const key = points?.join(',');
      if (key === pointsKey && language === nextLocale) return;
      homePoints = points;
      pointsKey = key;
      language = nextLocale;
      populate();
      wake();
    },
    setAccessories(nextScarf, nextHat) {
      scarf = nextScarf;
      hat = nextHat;
      wake();
    },
    setPaused(next) {
      paused = next;
      if (paused) stop();
      else wake();
    },
    setDay(next) {
      day = next;
      const reply = next?.outcome;
      const key = reply ? `${next.date}:${reply.position}` : null;
      if (key !== lastOutcomeKey) {
        lastOutcomeKey = key;
        outcome = reply ? { ...reply, start: performance.now() } : null;
        const tier = tierFor(reply?.points);
        if (tier) {
          word.textContent = reply.name;
          flight.style.setProperty('--tier', tier.color);
          sparks.style.setProperty('--tier', tier.color);
          sparks.replaceChildren(...Array.from(reply.name).slice(0, 80).map(char => {
            const letter = document.createElement('span');
            letter.textContent = char;
            return letter;
          }));
        }
      }
      camp?.setDay({ ...next, outcome });
      wake();
    },
    dispose() {
      events.abort();
      observer.disconnect();
      stop();
      targets.replaceChildren();
    },
  };
}
