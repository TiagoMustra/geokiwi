import { useLayoutEffect, useRef } from 'react';
import { pixels, randomFrom } from '../night/canvas.js';
import { paintKiwiPreview } from '../night/scenery.js';
import { cosmeticFor } from '../lib/profile-cosmetics.js';

const crown = [
  '............y............',
  '..w........ywy........w..',
  '..........yyyyy..........',
  'y..........yyy..........y',
  'yy........yyyyy........yy',
  'ywy......yywywyy......ywy',
  'ysyy....yywwwywyy....yysy',
  '.yyyyyyyyyyyyyyyyyyyyyyy.',
  '.ysyyyyyyyyygyyyyyyyyysy.',
  '..ysyyyyyyygwgyyyyyyysy..',
  '..ysyyyyyyyygyyyyyyyysy..',
  '..sssssssssssssssssssss..',
  '..ywwwwyyyyyyyyyyywwwwy..',
  '..sssssssssssssssssssss..'
];
const colors = { s: '#c68938', w: '#fffdd2', y: '#ffda66', g: '#60af94' };

export function Crown() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const ctx = ref.current.getContext('2d');
    crown.forEach((row, y) => [...row].forEach((key, x) => {
      if (colors[key]) pixels(ctx, colors[key], x, y);
    }));
  }, []);
  return <canvas ref={ref} className="board-crown" width="25" height="14" aria-hidden="true"/>;
}

// Keep the podium mascots distinct from personal outfits.
const outfits = [
  ['frog', 'bandana'], ['beanie', 'bow'], ['mushroom', 'fern'],
  ['santa', 'ember'], ['angler', 'striped'], ['plain', 'bandana']
];
export function BoardKiwi({ position, outfit }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const [hat, scarf] = outfit ? [cosmeticFor('hat', outfit.hat).id, outfit.scarf] : outfits[(position - 1) % outfits.length];
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, 32, 24);
    paintKiwiPreview(ctx, cosmeticFor('scarf', scarf), hat);
  }, [position, outfit]);
  return <canvas ref={ref} width="32" height="24" aria-hidden="true"/>;
}

const platforms = [
  {height:38, edge:'#e7bd60', shade:'#866436', wall:'#44382c'},
  {height:26, edge:'#95aec4', shade:'#495f72', wall:'#263948'},
  {height:21, edge:'#cb8454', shade:'#7b4e39', wall:'#412f2c'}
];

export function Platform({ position }) {
  const ref = useRef(null);
  const {height, edge, shade, wall} = platforms[position - 1];
  useLayoutEffect(() => {
    const ctx = ref.current.getContext('2d');
    const rand = randomFrom(23 + position);
    ctx.clearRect(0, 0, 80, height);
    pixels(ctx, '#0a1119', 0, 4, 80, height);
    pixels(ctx, wall, 2, 5, 76, height - 7);
    for (let y = 6; y < height; y += 5) {
      for (let x = 3 - (y % 2) * 7; x < 77; x += 13) {
        pixels(ctx, rand() < .4 ? '#0c161b75' : '#0a151f4d', Math.max(3, x), y, Math.min(12, 77-x, x+9), 4);
      }
    }
    // Uneven stone rim with patches of grass and hanging vines.
    for (let x = 0; x < 80; x++) {
      const k = Math.floor(rand() * 3);
      pixels(ctx, shade, x, 3, 1, 3+k);
      pixels(ctx, edge, x, 3, 1, 1+k*.5);
      if (rand() > .74) pixels(ctx, '#fff6b8', x, 3);
      if (rand() > .75) pixels(ctx, '#739b69', x, 2);
      if (x < 13 || x > 65) {
        const grass = Math.floor(rand() * 5);
        pixels(ctx, '#466956', x, 4, 1, grass);
        pixels(ctx, '#9bcb7d', x, 3, 1, grass*.6);
        if (grass === 4) pixels(ctx, '#abc886', x, 1, 1, 3);
      }
    }
    for (const x of [6, 12, 69, 75]) {
      const end = 5 + rand() * height * .6;
      for (let y = 5; y < end; y++) {
        pixels(ctx, '#345440', x, y);
        if (y % 3 === 0) pixels(ctx, '#63865a', x-(y%2)*2, y, 3, 2);
      }
    }
  }, [position, height, edge, shade, wall]);
  return <div className="board-base">
    <canvas ref={ref} width="80" height={height} aria-hidden="true"/>
    <b>{position}</b>
  </div>;
}
