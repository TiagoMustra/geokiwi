import { drawLakeReward } from './scenery.js';
import { clamp, pixels, randomFrom, smooth, surface } from './canvas.js';
import { FIRE, SCENE_HEIGHT } from './scenery.js';
import { lanternTiers, tierFor } from './appearance.js';

const restingLanes = [.49, .64, .30, .75, .24];
const sceneryThresholds = Object.entries({ milkyWay: 240, island: 330, fullAurora: 420, goldenWake: 480 });

export function glow(ctx, x, y, radius, color, strength, squash = 1) {
  if (strength <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.38, color + '42');
  gradient.addColorStop(1, color + '00');
  ctx.globalAlpha = strength;
  ctx.fillStyle = gradient;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

export function paintLantern(ctx, tier, x, y, opacity = 1, scale = 1) {
  const w = Math.round(tier.width * scale), h = Math.round(tier.height * scale);
  const left = Math.round(x - w / 2), top = Math.round(y - h / 2);
  const common = tier.points === 10;
  glow(ctx, x, y, w * 2.45, tier.color, opacity * (common ? .12 : .24));
  ctx.globalAlpha = opacity;
  pixels(ctx, tier.color, left + 1, top, w - 2);
  pixels(ctx, tier.color, left, top + 1, w, h - 2);
  pixels(ctx, tier.core, left + Math.floor(w * .3), top + 2, Math.max(2, Math.floor(w * .4)), h - 4);
  pixels(ctx, '#6d4d40', left + 1, top + h - 1, w - 2);
  pixels(ctx, tier.core, x - 1, top + h - 2, 2);
  if (tier.points === 100) {
    ctx.globalAlpha = opacity * .38;
    pixels(ctx, tier.core, x, top - 4, 1, 4);
    pixels(ctx, tier.core, left - 3, y, 3, 1);
    pixels(ctx, tier.core, left + w, y, 3, 1);
  }
  ctx.globalAlpha = 1;
}

export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy), contact = a.radius + b.radius;
  if (distance >= contact) return;
  const nx = distance > .01 ? dx / distance : 1;
  const ny = distance > .01 ? dy / distance : 0;
  const mass = a.inverseMass + b.inverseMass;
  const correction = (contact - distance) / mass;
  a.x -= nx * correction * a.inverseMass;
  a.y -= ny * correction * a.inverseMass;
  b.x += nx * correction * b.inverseMass;
  b.y += ny * correction * b.inverseMass;
  const relativeSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relativeSpeed >= 0) return;
  const impulse = -relativeSpeed * 1.65 / mass;
  a.vx -= nx * impulse * a.inverseMass;
  b.vx += nx * impulse * b.inverseMass;
  a.vy -= ny * impulse * a.inverseMass;
  b.vy += ny * impulse * b.inverseMass;
  return -relativeSpeed;
}

const fireworks = [
  { x: .28, y: 58, radius: 25, delay: 370, color: '#ffc16e' },
  { x: .74, y: 49, radius: 21, delay: 630, color: '#b88bef' },
  { x: .61, y: 37, radius: 30, delay: 1020, color: '#ffe59a' },
].map((burst, index) => {
  const random = randomFrom(374 + index * 75);
  return { ...burst, rays: Array.from({ length: 28 }, (_, ray) => {
    const angle = (ray + random() * .7) / 28 * Math.PI * 2;
    const radius = burst.radius * (.45 + random() * .55);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, random()];
  }) };
});

function paintFireworks(ctx, width, age) {
  for (const burst of fireworks) {
    const elapsed = age - burst.delay;
    if (elapsed < 0 || elapsed > 1550) continue;
    const x = width * burst.x;
    if (elapsed < 430) {
      for (let i = 3; i >= 0; i--) {
        const t = smooth(0, 430, elapsed - i * 27);
        ctx.globalAlpha = (1 - i * .24) * smooth(0, .12, t);
        pixels(ctx, burst.color, x, burst.y + (103 - burst.y) * (1 - t));
      }
    } else {
      const progress = (elapsed - 430) / 1120;
      const spread = 1 - (1 - progress) ** 2.8;
      glow(ctx, x, burst.y, burst.radius, burst.color, .14 * Math.max(0, 1 - progress * 5));
      for (const [dx, dy, strength] of burst.rays) {
        ctx.globalAlpha = (1 - progress) ** 1.35 * (.46 + strength * .54);
        pixels(ctx, strength > .62 ? '#fff1c8' : burst.color, x + dx * spread, burst.y + dy * spread + 10 * progress ** 2);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function paintRarityLine(ctx, width, tier, x, opacity) {
  if (opacity <= 0) return;
  glow(ctx, x, tier.y, Math.min(87, width * .4), tier.color, .19 * opacity, .11);
  const margin = Math.round(width * .085);
  for (let i = margin; i < width - margin; i += 5) {
    const edge = Math.min(1, (i - margin) / 25, (width - margin - i) / 25);
    ctx.globalAlpha = opacity * edge * (.24 + .62 * Math.max(0, 1 - Math.abs(i - x) / (width * .53)));
    pixels(ctx, tier.color, i, tier.y, 3);
  }
  ctx.globalAlpha = 1;
}

function naturalY(tier, progress) {
  return tier.y + (FIRE.intake - tier.y) * (1 - progress) ** 2.65;
}

export function createDailyLanterns(width, backdrop) {
  const mask = surface(width, SCENE_HEIGHT);
  const revealed = surface(width, SCENE_HEIGHT);
  const random = randomFrom(9228);
  let date, outcome, bodies = [], sparks = [], previousTime;

  function setDay(day) {
    if (date !== day?.date) {
      date = day?.date;
      bodies = [];
      sparks = [];
    }
    outcome = day?.outcome;
    const old = new Map(bodies.map(body => [body.position, body]));
    bodies = (day?.points ?? []).flatMap((points, index) => {
      const tier = tierFor(points);
      if (!tier) return [];
      const position = index + 1;
      const existing = old.get(position);
      if (existing?.tier === tier) return [existing];
      const start = outcome?.position === position ? outcome.start + tier.flight : null;
      const homeX = width * restingLanes[index];
      const radius = (tier.width + tier.height) * .28;
      return [{ tier, position, width: tier.width, start, homeX, radius,
        inverseMass: 1 / radius ** 2, x: start ? width * FIRE.x : homeX, y: start ? FIRE.intake : tier.y,
        vx: 0, vy: 0, lastImpact: -Infinity, nextLine: 0, lines: [], trail: 0, launched: false }];
    });
  }

  function scatter(x, y, tier, count, impact = false) {
    for (let i = 0; i < count; i++) {
      const life = .38 + random() * .64;
      sparks.push({
        x, y, life, duration: life, color: i % 4 === 0 ? tier.core : tier.color,
        vx: (random() - .5) * (impact ? 19 + tier.points * .52 : 15),
        vy: impact ? -10 - random() * (20 + tier.points * .19) : 2 + random() * 6,
        size: tier.points >= 60 && i % 5 === 0 ? 2 : 1,
      });
    }
  }

  function draw(ctx, now, reduced) {
    const dt = clamp((now - (previousTime ?? now)) / 1000, 0, .05);
    previousTime = now;
    const active = bodies.filter(body => reduced || body.start === null || now >= body.start);
    const points = active.reduce((sum, body) => sum + body.tier.points, 0);
    const latest = active.at(-1);
    const age = latest?.start == null ? Infinity : now - latest.start;
    const previousPoints = points - (age < 900 ? latest.tier.points : 0);
    const awards = Object.fromEntries(sceneryThresholds
      .map(([key, threshold]) => [key, points < threshold ? 0
        : reduced || previousPoints >= threshold ? 1 : smooth(0, 900, age)]));
    const dim = .58 + Math.min(.38, active.length * .073);
    const impact = reduced ? 0 : 1 - smooth(0, 790, age);
    const flash = impact > .005 ? {
      progress: 1 - impact, color: latest.tier.core, spark: latest.tier.color, force: latest.tier.points * .077,
    } : null;
    const leap = reduced ? 0 : clamp((age - 110) / 500, 0, 1);
    const reaction = !reduced && age < 640 ? {
      lift: Math.sin(leap * Math.PI) * (1.5 + latest.tier.points * .036), airborne: leap > 0 && leap < 1,
    } : null;

    ctx.drawImage(backdrop.dark, 0, 0);
    backdrop.atmosphere(ctx, now, points, reduced, awards);
    ctx.globalAlpha = .49;
    pixels(ctx, '#050b14', 0, 0, width, SCENE_HEIGHT);
    ctx.globalAlpha = 1;
    mask.clearRect(0, 0, width, SCENE_HEIGHT);
    revealed.clearRect(0, 0, width, SCENE_HEIGHT);
    glow(mask, width * FIRE.x, FIRE.intake, 25 + active.length * 2 + impact * 9, '#ffffff', .53 + impact * .17, .72);

    for (const body of active) {
      const { tier } = body;
      if (reduced) {
        body.x = body.homeX;
        body.y = tier.y;
        body.lines = [];
        body.launched = true;
      } else {
        const elapsed = body.start === null ? Infinity : now - body.start;
        const progress = clamp(elapsed / (tier.ascent * .83), 0, 1);
        if (!body.launched && body.start !== null) {
          scatter(body.x, FIRE.intake, tier, 7 + Math.round(tier.points / 7), true);
        }
        body.launched = true;
        const drift = Math.sin(now / 3100 + body.position * 1.52) * 5;
        const targetX = width * FIRE.x + (body.homeX - width * FIRE.x) * smooth(.2, 1, progress) + progress * drift;
        body.vx = (body.vx + (targetX - body.x) * dt * 2.05) * Math.exp(-dt * 1.65);
        body.x = clamp(body.x + body.vx * dt, body.radius + 3, width - body.radius - 3);
        const y = naturalY(tier, progress) + (1 - progress) * Math.sin(elapsed / 105) * .4;
        const targetY = Number.isFinite(y) ? y : tier.y + Math.cos(now / 2500 + body.position) * .9;
        body.vy = dt ? (targetY - body.y) / dt : 0;
        body.y = targetY;
        while (body.start !== null && body.nextLine < lanternTiers.length) {
          const line = lanternTiers[body.nextLine];
          if (line.points > tier.points || body.y > line.y + (line === tier ? .14 : 0)) break;
          body.lines.push({ tier: line, litAt: now });
          if (line === tier) scatter(body.x, body.y, tier, 4 + Math.round(tier.points / 15));
          body.nextLine++;
        }
        if (progress < .96) {
          body.trail += dt * (10 + tier.points * .22);
          while (body.trail >= 1) {
            scatter(body.x + (random() - .5) * tier.width, body.y + tier.height / 2, tier, 1);
            body.trail--;
          }
        }
      }
      glow(mask, body.x, body.y, 20 + tier.points * .55, '#ffffff', tier.points === 10 ? .14 : .37);
    }
    if (!reduced) {
      for (const [index, a] of active.entries()) {
        for (const b of active.slice(index + 1)) {
          const speed = collide(a, b);
          if (speed > 17 && now - Math.max(a.lastImpact, b.lastImpact) > 310) {
            a.lastImpact = b.lastImpact = now;
            scatter((a.x + b.x) / 2, (a.y + b.y) / 2, a.tier, 6, true);
            scatter((a.x + b.x) / 2, (a.y + b.y) / 2, b.tier, 6, true);
          }
        }
      }
    }
    revealed.drawImage(backdrop.lit, 0, 0);
    revealed.globalCompositeOperation = 'destination-in';
    revealed.drawImage(mask.canvas, 0, 0);
    revealed.globalCompositeOperation = 'source-over';
    ctx.drawImage(revealed.canvas, 0, 0);
    backdrop.finale(ctx, now, reduced, awards,
      active.map(body => ({ x: body.x, width: body.width, color: body.tier.color, dim: body.tier.points === 10 })));
    backdrop.camp(ctx, now, points, reduced, flash, dim);

    if (!reduced) {
      for (const body of active) {
        for (const line of body.lines) paintRarityLine(ctx, width, line.tier, body.x, 1 - smooth(0, 700, now - line.litAt));
        body.lines = body.lines.filter(line => now - line.litAt < 700);
      }
      if (latest && age < 2600) {
        drawLakeReward(ctx, width, latest.tier.points, age, latest.position % 2 ? 1 : -1);
        if (latest.tier.points === 100) paintFireworks(ctx, width, age);
      }
      for (const ember of sparks) {
        ember.x += ember.vx * dt;
        ember.y += ember.vy * dt;
        ember.vy += 28 * dt;
        ember.life -= dt;
        ctx.globalAlpha = clamp(ember.life / ember.duration, 0, 1) * .87;
        pixels(ctx, ember.color, ember.x, ember.y, ember.size);
      }
      ctx.globalAlpha = 1;
      sparks = sparks.filter(ember => ember.life > 0);
      if (outcome && !tierFor(outcome.points)) {
        const fall = (now - outcome.start) / 460;
        if (fall >= 0 && fall < 1) {
          ctx.globalAlpha = 1 - smooth(.72, 1, fall);
          pixels(ctx, '#7b6a58', width * FIRE.x - 12 * (1 - fall), FIRE.intake - 16 * (1 - fall ** 2), 3, 2);
          ctx.globalAlpha = 1;
        }
      }
    } else {
      sparks = [];
    }
    for (const body of active) {
      const afterglow = reduced ? 0 : 1 - smooth(0, 420, now - body.lastImpact);
      glow(ctx, body.x, body.y, body.tier.width * 2.4, body.tier.color, afterglow * .36);
      paintLantern(ctx, body.tier, body.x, body.y);
    }
    return { points, watchX: latest?.x, flash, reaction };
  }

  return { setDay, draw };
}
