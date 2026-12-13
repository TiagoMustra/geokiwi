import { pixels, randomFrom, surface } from './canvas.js';

// The original pixel-art lake from the Daily visual prototype.
export const SCENE_HEIGHT = 216;
export const FIRE = { x: .53, y: 183, intake: 167 };
const levels = { stars: 60, firelight: 100, meteors: 160, milkyWay: 240, aurora: 330, fullAurora: 420, goldFire: 480 };

function lightHalo(ctx,x,y,radius,color,strength,squash=1) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1,squash);
  ctx.globalAlpha=strength;
  ctx.globalCompositeOperation='screen';
  const light=ctx.createRadialGradient(0,0,0,0,0,radius);
  light.addColorStop(0,color);
  light.addColorStop(.45,color+'4d');
  light.addColorStop(1,color+'00');
  ctx.fillStyle=light;
  ctx.fillRect(-radius,-radius,radius*2,radius*2);
  ctx.restore();
}
function poly(ctx, fill, points) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [index, [x, y]] of points.entries()) {
    if (index === 0) ctx.moveTo(Math.round(x), Math.round(y));
    else ctx.lineTo(Math.round(x), Math.round(y));
  }
  ctx.closePath();
  ctx.fill();
}

function disc(ctx, fill, x, y, rx, ry, mask = 1) {
  ctx.fillStyle = fill;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
    const left = Math.round(x - half);
    const row = Math.round(y + dy);
    if (mask === 1) ctx.fillRect(left, row, half * 2 + 1, 1);
    else for (let dx = 0; dx < half * 2 + 1; dx++) {
      if ((dx + row) % mask === 0) ctx.fillRect(left + dx, row, 1, 1);
    }
  }
}
function fir(ctx, color, x, y, height) {
  const step = height / 8;
  pixels(ctx, color, x - 1, y - step * 3, 3, step * 3 + 1);
  for (let i = 0; i < 3; i++) {
    const half = step * (.97 + i * .3);
    const top = y - height + step * i * 1.55;
    poly(ctx, color, [[x, top], [x-half, top+step*3], [x+half, top+step*3]]);
    pixels(ctx, color, x-half*.76, top+step*2.5, half*1.52, step*.82);
  }
}
const landY = (x, w) => 179 - Math.cos(x/w * Math.PI * 2) * 4 + Math.sin(x/12) * 2;
const kiwi = [
  '........###..........',
  '.......#lll##........',
  '......#lnl#lk#.......',
  '.....#lknllll#bbb....',
  '....#lllllll##bbbbb..',
  '...#llllllllk#.......',
  '..#dlllnlnlll#.......',
  '.#ddllnndlnllk#......',
  '#dddlndddlllk#.......',
  '#dddllnnddlkk#.......',
  '.#dddddllllk#........',
  '..###ddddkk#.........',
  '.....######..........',
  '......#.b#...........',
  '......bb.bb..........',
];
// Side views, starting at column 2 and row 4 of the bird sprite.
const neckwear = {
  scarf: [
    '..ss.........',
    '.smms......ls',
    '.ssmmlmmmllms',
    '...ssmmmmmmss',
    '.....sssslms.',
    '........smms.',
    '.......slms..',
    '.......sms...',
  ],
  striped: [
    '..ss.........',
    '.slms......ls',
    '.sslmmllmmlls',
    '...sslmmllmss',
    '.....sssslls.',
    '........smms.',
    '.......slls..',
    '.......sms...',
  ],
  bandana: [
    '..ss.........',
    '.sms.......ls',
    'smssmmmmllmms',
    'ss..sssmmmmms',
    '.......smlms.',
    '........smms.',
    '.........ss..',
  ],
  bow: [
    '..ss.........',
    '..mms........',
    '...smmmslm..ls',
    '......ssmmlmms',
    '........smssms',
    '........ss..ss',
  ],
};

function bird(ctx, { x, y, facing, retreat, walking, gaze, gentle }, lit, time, reduced, flare, reaction, scarf, hat) {
  const dark = {'#':'#211719',l:'#8e694b',n:'#705044',d:'#533b34',k:'#ab7a55',b:'#af8b58'};
  const light = {'#':'#22181a',l:'#b48255',n:'#95613f',d:'#694235',k:'#d1a265',b:'#e0ba76'};
  const palette = lit ? light : dark;
  const phase=flare?.progress ?? 1;
  const jump=Math.max(0,Math.min(1,(phase-.04)/.54));
  const recoil=gentle ? (reaction?.lift ?? 0)
    : flare && !reduced ? Math.sin(jump*Math.PI)*(.8+flare.force*.78) : 0;
  const stepsBack=flare && !reduced ? Math.sin(phase*Math.PI)*(.6+flare.force*.28) : 0;
  const isStartled=gentle ? Boolean(reaction) : Boolean(flare && phase<.55);
  const blink=!reduced && !isStartled && !flare && time%3100>2890 && time%3100<3030;
  const stride=walking && !reaction ? Math.sin(time/(gentle?260:115)) : 0;
  const hopping=(time%4100-3650)/450;
  const hop=!gentle && walking && !flare && hopping>0 ? Math.sin(hopping*Math.PI)*3.5 : 0;
  const head=gaze ? -2 : reduced ? 0 : isStartled ? -1 : !gentle && (stride>.66 || (!walking && time%4800>4480)) ? 1 : 0;
  disc(ctx,'#251e1b',x+10,y+15,7,1);
  x+=stepsBack*retreat;
  y-=recoil+hop+(!reduced && !flare ? Math.abs(stride) : 0);
  const pixel=(fill,column,row,width=1,height=1) => {
    pixels(ctx,fill,x+(facing>0 ? column : 21-column-width),y+row,width,height);
  };
  const tuck=Boolean(reaction?.airborne);
  const animatedFeet=!reduced && (tuck || (!reaction && walking) || (!gentle && isStartled));
  for (const [row, text] of kiwi.entries()) {
    if(row>=13 && animatedFeet) break;
    const top=row<5 ? head : row===5 && head < -1 ? -1 : 0;
    const connectsToBody=(row===4 || row===5) && top<0;
    for (const [column, ink] of [...text].entries()) {
      if (!palette[ink] || (gaze && row<5 && ink==='b')) continue;
      pixel(palette[ink],column,row+top,1,connectsToBody ? 2 : 1);
    }
  }
  if (gaze) {
    for (let column=13;column<20;column++) {
      const tip=column-13;
      pixel(palette.b,column,3-Math.floor(tip/3),1,tip<3?2:1);
    }
  }
  if (tuck) {
    pixel(palette['#'],6,12,2,1);
    pixel(palette.b,6,13,2,1);
    pixel(palette.b,10,12,2,1);
  } else if (animatedFeet) {
    const step=isStartled ? -1 : Math.round(stride*2);
    const feet=[{column:6+step,height:stride>0?1:2},{column:9-step,height:stride>0?2:1}];
    for(const foot of feet) {
      pixel(palette['#'],foot.column,12,1,foot.height);
      pixel(palette.b,foot.column,12+foot.height,2,1);
    }
  }
  if (isStartled && !gentle && !reduced && flare.force>=5) {
    pixel(palette['#'],2,5,3,3);
    pixel(palette.d,3,5,2,3);
  }
  if (scarf?.color) {
    const fabric = neckwear[scarf.id] ?? neckwear.scarf;
    const inks = { s: scarf.shade, m: scarf.color, l: scarf.light };
    const collarY = 4 + Math.min(0, Math.ceil(head / 2));
    for (const [row, stitches] of fabric.entries()) {
      for (let column = 0; column < stitches.length; column++) {
        const ink = inks[stitches[column]];
        if (ink) pixel(ink, 2 + column, collarY + row);
      }
    }
  }
  if (hat === 'beanie') {
    pixel('#e8b99a', 9, head - 4, 2, 2);
    pixel('#819cb8', 7, head - 2, 6, 2);
    pixel('#556f99', 6, head - 1, 8, 2);
    pixel('#a4c5d2', 6, head, 8, 2);
    for (const column of [7, 10, 13]) pixel('#708ea8', column, head, 1, 2);
  } else if (hat === 'frog') {
    for (const column of [6, 12]) {
      pixel('#81ac68', column, head - 4, 3, 3);
      pixel('#f4e3b2', column + 1, head - 3);
      pixel('#344739', column + 1, head - 2);
    }
    pixel('#84ab68', 6, head - 1, 9, 2);
    pixel('#587f55', 5, head + 1, 10);
  } else if (hat === 'mushroom') {
    pixel('#e88464', 7, head - 4, 5);
    pixel('#ba514d', 5, head - 3, 9, 2);
    pixel('#b34b49', 3, head - 1, 13, 2);
    pixel('#efc7a2', 4, head + 1, 11);
    pixel('#ffe2bb', 7, head - 3, 2);
    pixel('#ffe2bb', 12, head - 2);
    pixel('#ffe2bb', 5, head - 1);
  } else if (hat === 'santa') {
    pixel('#98364a', 5, head - 3, 5, 2);
    pixel('#df5557', 7, head - 4, 4, 2);
    pixel('#dd454d', 7, head - 2, 6, 2);
    pixel('#f6e8cd', 6, head, 8, 2);
    pixel('#fff4da', 4, head - 2, 2, 2);
  } else if (hat === 'angler') {
    pixel('#777e54', 7, head - 3, 5, 3);
    pixel('#a6aa74', 6, head - 2, 7, 2);
    pixel('#4c5844', 6, head - 1, 7);
    pixel('#919668', 4, head, 11);
    pixel('#69764e', 4, head + 1, 2);
    pixel('#dbc381', 12, head - 2);
  }
  if (blink) pixel(palette['#'],10,2+head,3,1);
  else pixel(lit||isStartled?'#f7d797':'#dcb97b',11,2+head,1,isStartled ? 2 : 1);
}

export function paintKiwiPreview(ctx, scarf, hat) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  bird(ctx, { x: 5, y: 4, facing: 1, retreat: 0, gentle: true }, true, 0, true, null, null, scarf, hat);
}

function lanternKiwi(x,w,time,reduced,watchX) {
  const cycle=14400, elapsed=time%cycle, repeat=Math.floor(time/cycle);
  const stride=Math.max(0,Math.min(1,(elapsed-6800)/7600));
  const eased=stride*stride*(3-2*stride);
  const angle=Math.PI*(1+repeat+eased);
  const range=Math.min(38,w*.16);
  const position=reduced ? x-range : x+Math.cos(angle)*range;
  const gaze=watchX!==null;
  const direction=(repeat%2===0 ? 1 : -1);
  const moving=!reduced && !gaze && stride>0 && stride<1;
  const facing=gaze ? (watchX<position?-1:1)
    : moving ? direction : position<x ? 1 : -1;
  return {
    x:position-10, y:landY(position,w)-16-(moving ? Math.abs(Math.sin(angle))*2 : 0),
    facing, retreat:0, walking:moving, gaze, gentle:true,
  };
}

function paintLandscape(w, { sky: skyLayer, mountains, forest, shore }) {
  const random = randomFrom(445);
  pixels(skyLayer,'#0b1421',0,0,w,SCENE_HEIGHT);
  pixels(skyLayer,'#101d2b',0,68,w,28);
  for (let y=62;y<105;y+=2) {
    for (let x=y%3;x<w;x+=3) {
      if (random() < (y-61)/86) pixels(skyLayer,'#182a36',x,y,1,1);
    }
  }
  const horizon = [
    [0,SCENE_HEIGHT],[0,89],[.08*w,81],[.17*w,86],[.26*w,74],[.35*w,85],[.43*w,81],[.51*w,93],
    [.58*w,86],[.63*w,78],[.69*w,86],[.76*w,73],[.81*w,74],[.9*w,88],[w,81],[w,SCENE_HEIGHT],
  ];
  poly(mountains,'#192b3b',horizon);
  poly(mountains,'#142833',[[0,105],[w*.15,98],[w*.33,101],[w*.47,96],[w*.62,102],[w*.8,94],[w,91],[w,SCENE_HEIGHT],[0,SCENE_HEIGHT]]);
  poly(forest,'#0b1a22',[[0,111],[w*.22,107],[w*.35,111],[w*.59,114],[w*.69,109],[w,103],[w,SCENE_HEIGHT],[0,SCENE_HEIGHT]]);
  for (let i=0;i<w/4;i++) {
    const x=random()*w;
    fir(forest,'#102029',x,113+Math.sin(x/w*8)*3,5+random()*13);
  }
  pixels(shore,'#10252d',0,118,w,67);
  pixels(shore,'#142e36',0,121,w,3);
  pixels(shore,'#132b32',0,142,w,4);
  for (let i=0;i<w*1.48;i++) {
    const x=random()*w, y=119+random()*62;
    const length=2+random()*(3+(y-119)*.32);
    pixels(shore,random()<.56?'#19383f':'#11262e',x,y,length,1);
  }
  for (let i=0;i<4;i++) {
    fir(shore,'#0b151d',i*9-3,176,47-i*7);
    fir(shore,'#0b151d',w-i*8+4,177,52-i*8);
  }
  for (let x=0;x<w;x+=2) {
    const top=landY(x,w);
    pixels(shore,'#1a2925',x,top,2,2);
    pixels(shore,'#141f20',x,top+2,2,SCENE_HEIGHT-top);
  }
  for (let i=0;i<w*2.2;i++) {
    const x=random()*w, y=landY(x,w)+random()*41;
    const color = random()<.35?'#24302a':random()<.7?'#1b2827':'#0f191b';
    pixels(shore,color,x,y,1+random()*4,1+random()*2);
  }
  for (const edge of [.055,.14,.84,.94]) {
    const x=w*edge, bank=landY(x,w);
    for(let i=0;i<6;i++){
      const root=x+i*3, tip=bank-8-random()*13;
      pixels(shore,'#283d35',root,tip,1,bank-tip+7);
      pixels(shore,'#423e31',root-1,tip,2,4);
      pixels(shore,'#344338',root-2,bank-3,4,1);
    }
    poly(shore,'#1d2a27',[[x-8,bank+10],[x-3,bank+5],[x+5,bank+5],[x+11,bank+10]]);
    pixels(shore,'#34423a',x-1,bank+5,6,1);
  }
  for (let i=0;i<30;i++) {
    const x=random()*w, y=187+random()*25;
    pixels(shore,'#29352d',x,y,1,1+random()*3);
    pixels(shore,'#29352d',x-1,y+2,3,1);
  }
}

function paintIslet(ctx,{x,y,width,depth,seed}) {
  const random=randomFrom(seed);
  const top=y-5;
  const vertices=[
    [x-width,y+3],[x-width*.92,y-1],[x-width*.78,y-2],[x-width*.67,top+3],
    [x-width*.38,top],[x-width*.07,top+2],[x+width*.24,top-2],[x+width*.55,top+2],
    [x+width*.77,y-3],[x+width*.91,y-1],[x+width,y+4],[x+width*.77,y+depth*.5],
    [x+width*.44,y+depth*.81],[x+width*.11,y+depth],[x-width*.22,y+depth*.87],
    [x-width*.48,y+depth*.69],[x-width*.78,y+depth*.55],
  ];
  poly(ctx,'#293738',vertices);
  ctx.save();
  ctx.clip();
  poly(ctx,'#182a29',[
    ...vertices.slice(0,11),[x+width*.69,y+5],[x+width*.38,y+depth*.49],
    [x-width*.27,y+depth*.55],[x-width*.7,y+depth*.32],
  ]);
  for (let i=0;i<width*5;i++) {
    const px=x+(random()*2-1)*width, py=top-3+random()*(y+depth-top+3);
    const hue=py>y+depth*.42
      ? (i%3===0?'#44514d':'#354341')
      : (i%3===0?'#3b4a37':i%3===1?'#233732':'#152621');
    pixels(ctx,hue,px,py,1+random()*4,i%5===0?2:1);
  }
  ctx.restore();
  const wings=[-.67,-.39,-.12,.3,.56];
  for (const side of wings) {
    const px=x+side*width, py=y-2+random()*6;
    fir(ctx,'#0b1b20',px,py,9+random()*13);
    fir(ctx,'#182e34',px+1,py-1,6+random()*13);
  }
}

const moonX = w => w * (w < 220 ? .83 : .84);
function moon(ctx,w,visible) {
  const x = moonX(w);
  const y = w < 220 ? 77 : 44;
  const half=visible(levels.stars), full=visible(levels.meteors), halo=visible(levels.milkyWay);
  const radius=Math.round(7+full*2);
  lightHalo(ctx,x-2,y,radius+21,'#8dbce7',.22+halo*.10);
  ctx.globalAlpha=.55;
  disc(ctx,'#22313d',x,y,radius+8+Math.round(halo*5),radius+8+Math.round(halo*5),3);
  ctx.globalAlpha=.3+halo*.15;
  disc(ctx,'#637682',x,y,radius+4,radius+4,3);
  ctx.globalAlpha=1;
  disc(ctx,full>.5?'#e4dfb7':'#bcbbb0',x,y,radius,radius);
  if(full<1) {
    ctx.globalAlpha=1-full;
    disc(ctx,'#0e1724',x+Math.round(3+half*4),y-2,radius,radius);
    ctx.globalAlpha=1;
  }
  if(full>.5) {
    pixels(ctx,'#c4c2a5',x-5,y-3,4,2);
    pixels(ctx,'#c9c7a4',x+1,y+2,5,2);
    pixels(ctx,'#d2ceaa',x+2,y-5,2,2);
    pixels(ctx,'#cbcca9',x-3,y+3,2,1);
  }
}

function sky(ctx, w, time, reduced, visible) {
  const haze = randomFrom(877);
  const drift = reduced ? 0 : time * .004;
  for (let i=0;i<11;i++) {
    const origin=haze()*(w+94), y=67+haze()*23, span=15+haze()*32;
    const x=(origin+drift*(.5+i%3*.25))%(w+94)-47;
    pixels(ctx,'#172734',x+5,y-1,span*.6,1);
    pixels(ctx,'#1c2c3b',x,y,span,1);
    pixels(ctx,'#142230',x+12,y+1,span*.76,1);
  }
  const stars = randomFrom(810), starCount = Math.round(w / 5.1);
  const farStars = visible(levels.firelight);
  for (let i=0;i<starCount;i++) {
    const x = 4 + stars()*(w-8), y = 7 + stars()*83;
    if (i<12) ctx.globalAlpha=visible(levels.stars);
    else ctx.globalAlpha=farStars;
    const lightY=i<12 && y<44 ? 45+y*.4 : y;
    const gleam=!reduced && Math.sin(time/670+i*1.91)>.84;
    pixels(ctx,i<12||gleam?'#dedcc0':i%8===0?'#e4e2bf':'#7e9aa6',x,lightY,1,1);
    if(i%6===0 && (gleam||reduced)) {
      const brightness=ctx.globalAlpha;
      ctx.globalAlpha*=.45;
      pixels(ctx,'#a1aab1',x-1,lightY,3,1);
      pixels(ctx,'#a1aab1',x,lightY-1,1,3);
      ctx.globalAlpha=brightness;
    }
  }
  const dust = randomFrom(634);
  ctx.globalAlpha=visible(levels.milkyWay);
  for(let i=0;i<w*1.35;i++){
    const x=dust()*w, y=66-x/w*46+(dust()+dust()-1)*25;
    pixels(ctx,i%6===0?'#7b91a0':i%3===0?'#40556a':'#2a4055',x,y,1,1);
  }
  const meteor = reduced ? .31 : (time%9400-1900)/1110;
  if (meteor>=0 && meteor<=1) {
    ctx.globalAlpha=visible(levels.meteors);
    const x=w*.82-meteor*w*.29, y=13+meteor*19;
    pixels(ctx,'#d2c7b6',x,y,2,1);
    for(let i=1;i<=6;i++) pixels(ctx,i<3?'#9baeb0':'#536e80',x+i*2,y-i*.58,2,1);
  }
  const aura=visible(levels.aurora), full=visible(levels.fullAurora);
  const wave = reduced ? 0 : Math.sin(time/3700)*3.5;
  if (aura > 0) {
    for (let x=0;x<w;x+=2) {
      const ratio=x/w, root=48+Math.sin(ratio*7+.5)*10+Math.sin(ratio*13)*4+wave;
      const flow=(.3+Math.sin(ratio*Math.PI*.94)*.7);
      ctx.globalAlpha=aura*flow;
      for(let y=0;y<9;y+=2) {
        pixels(ctx,y<3?'#327970':'#254d52',x,root+y-2,(x+y)%4===0?2:1,2);
      }
      ctx.globalAlpha=full*flow*(reduced?.92:.81+.19*Math.sin(ratio*9-time/2080));
      pixels(ctx,'#2e8580',x,root,2,2);
      pixels(ctx,'#60a28a',x,root+2,2,1);
      const upper = root-12+Math.sin(ratio*19)*3;
      pixels(ctx,'#27616b',x,upper,2,1);
      for(let column=0;column<4;column++){
        const screenY=upper-2-column*2;
        const threshold=.68-column*.15;
        if ((Math.sin(x*3.3+column*2.1)+1)*.5 < threshold) {
          pixels(ctx,column<2?'#2c626a':'#244954',x,screenY,1,2);
        }
      }
      if(x%6===0) pixels(ctx,'#4c8180',x,127+(root%9),3,1);
    }
  }
  ctx.globalAlpha=1;
  moon(ctx,w,visible);
}
function water(ctx,w,time,reduced,visible) {
  const ripple=randomFrom(3261);
  const sheen=visible(levels.fullAurora);
  const brightness=visible(levels.firelight);
  for(let i=0;i<Math.max(30,w*.21);i++){
    const origin=ripple()*(w+40), y=122+ripple()*54, span=2+ripple()*(4+y*.039);
    const sway=reduced?0:Math.sin(time/750+i*1.21);
    const x=(origin+sway*3+w+40)%(w+40)-20;
    if (y>=landY(x,w)-1) continue;
    const bright=(i%4===0||sway>.63);
    const palette=sheen>.4?['#284951','#487171']:brightness>.4?['#203b43','#32525a']:['#19353e','#2a4147'];
    pixels(ctx,palette[Number(bright)],x-sway*2,y,span+sway*2,1);
  }
  const moonlight=randomFrom(229);
  const moonPhase=visible(levels.meteors);
  for(let i=0;i<Math.round(7+moonPhase*17);i++){
    const y=123+moonlight()*52, sway=reduced?0:Math.sin(time/850+i)*1.4;
    const x=moonX(w)+(moonlight()-.5)*(6+(y-120)*(.30+moonPhase*.26))+sway;
    if(y<landY(x,w)) pixels(ctx,i%4===0?'#6c8287':'#435e65',x,y,2+moonlight()*(4+moonPhase*6),1);
  }
}

function campsite(ctx, w, time, reduced, visible, flare, dim) {
  const x = w * FIRE.x, y = FIRE.y;
  const warm=visible(levels.firelight), large=visible(levels.meteors);
  const big=warm*4 + large*5;
  const flash=flare?Math.max(0, 1-flare.progress)*flare.force:0;
  const gold=visible(levels.goldFire);
  const litWater=visible(levels.fullAurora), glow=visible(levels.milkyWay);
  const light = randomFrom(325);
  const flicker = reduced ? 0 : Math.round(Math.sin(time/165)*1.4+Math.sin(time/277)*1.5);
  const radius=Math.round(22+big*1.8+glow*4+litWater*6+gold*5);
  lightHalo(ctx,x,y-13-big*.4,32+big*.7,'#ff974b',(.45+gold*.12+flicker*.014)*dim);
  lightHalo(ctx,x,y-21,28+big,'#f0a557',(.24+litWater*.12)*dim,.34);
  if(flare) lightHalo(ctx,x,y-18,23+flare.force*1.6,flare.spark,flash*.052);
  ctx.globalAlpha=.37+warm*.10+gold*.08;
  disc(ctx,'#514034',x,y+1,radius+6,14,3);
  disc(ctx,glow>.5?'#76553c':'#5c4437',x,y+3,radius-3,10,2);
  ctx.globalAlpha=1;
  for (let i=0;i<76;i++) {
    const offset=(light()-.5)*radius*2;
    const px=x+offset, py=y+light()*21-7, length=1+light()*1.5;
    if (py>=landY(px,w) && (offset/radius)**2+((py-y)/14)**2<1) {
      const fringe=litWater>.45?'#725737':'#4b4431';
      pixels(ctx,i%6===0?(gold>.45?'#a3764b':'#806747'):fringe,px,py,length,1);
    }
  }
  const reflections = randomFrom(371);
  const reflectionCount = Math.round(7+warm*6+large*7+litWater*11+gold*5);
  const shimmer = reduced ? 0 : Math.sin(time/1390);
  ctx.globalAlpha=.22;
  for(let index=0;index<reflectionCount;index++){
    const yOffset=reflections();
    const py=177-yOffset*(20+large*7+litWater*14);
    const px=x+(reflections()-.5)*(9+yOffset*(30+litWater*61))+shimmer*yOffset;
    const length=(1+reflections()*4)*(1+warm*.7+litWater*.8);
    if(py<landY(px,w)) {
      const hue=index%4===0 ? gold>.5?'#bd8c59':litWater>.5?'#a67b55':'#806047'
        : large>.5?'#826648':'#54453b';
      pixels(ctx,hue,px,py,length,1);
    }
  }
  ctx.globalAlpha=1;
  disc(ctx,'#261e1c',x,y+4,15,4);
  for(const [dx,dy] of [[-13,0],[-9,3],[-3,5],[5,5],[11,3],[15,0]]){
    pixels(ctx,'#686151',x+dx-2,y+dy,4,2);
    pixels(ctx,'#a29068',x+dx-1,y+dy-1,2,1);
  }
  for(let i=0;i<10;i++) {
    pixels(ctx,'#684530',x-9+i*2,y-5+(i%3),5,2);
    pixels(ctx,'#a46b43',x-8+i*2,y-6+(i%3),3,1);
  }
  const height=Math.round((13+big+flash*1.4+flicker)*dim);
  const width=Math.round(11+big*.5+flash*.7);
  const outer=gold>.48?'#e8a34f':'#b96038';
  const middle=gold>.48?'#ffc86e':'#ef9c50';
  const flameX=x+flicker*.6;
  poly(ctx,outer,[[x-width/2,y-5],[x-width/2-2,y-10],[x-width/4,y-height+2],
    [flameX-2,y-height+4],[flameX+2,y-height-4],[x+width/2-1,y-height+6],[x+width/2+2,y-8],[x+width/3,y-5]]);
  poly(ctx,middle,[[x-width/3,y-5],[x-width/4,y-10],[flameX+1,y-height+1],[flameX+1,y-height+5],
    [x+width/3,y-11],[x+width/2-1,y-7],[x+width/4,y-4]]);
  poly(ctx,'#ffe2a0',[[x-3,y-5],[x-2,y-9],[x+1,y-height*.72],[x+3,y-11],[x+2,y-8],[x+5,y-6],[x+3,y-4]]);
  pixels(ctx,'#fff2cd',x,y-8,2,3);
  if(flare){
    const burn=Math.max(0,1-flare.progress*2.4);
    const tip=y-height*.73;
    ctx.globalAlpha=burn*.78;
    poly(ctx,flare.spark,[[x-7,y-7],[x-5,tip+3],[x-3,tip-2],[x,tip+1],
      [x+2,tip-5],[x+4,tip+1],[x+7,y-7]]);
    pixels(ctx,flare.color,x-1,y-11,3,3);
    ctx.globalAlpha=1;
  }
  const embers = randomFrom(843);
  const emberHeight = 13+big;
  const count=Math.round(4+warm*3+large*3+gold*3);
  for(let i=0;i<count;i++){
    const phase=embers();
    const p=reduced?phase:(time*.00053+phase)%1;
    const direction=embers()-.5, rise=(emberHeight+8+embers()*16)*p;
    const px=x+direction*(14+p*8), py=y-emberHeight*.6-rise;
    const opacity = reduced ? 1 : Math.min(p*6,1,(1-p)*3.2);
    if(i%3===0) lightHalo(ctx,px,py,4,'#ffaa59',.32*opacity);
    ctx.globalAlpha=opacity;
    pixels(ctx,i%3===0?'#fbdca0':'#d09060',px,py,i%5===0?2:1,1);
  }
  ctx.globalAlpha=1;
}

function drawLanternReflections(ctx,w,wave,awards,lanterns) {
  for (const [index, lantern] of lanterns.entries()) {
    const softness = .055+.20*awards.milkyWay;
    for (let i=0;i<7;i++) {
      const y = 138+i*2.7+Math.sin(index*1.6+i*2.3)*2.1;
      const x = lantern.x + Math.sin(wave+i*.8+index)*(2+i*.55);
      if (y >= landY(x,w)-12) continue;
      const span = (1+(i%3)*1.8+lantern.width*.30)*(1+awards.milkyWay*.22-i*.065);
      ctx.globalAlpha = softness*(1-i*.105)*(lantern.dim ? .38 : 1);
      pixels(ctx,lantern.color,x-span/2,y,span,1);
      if (i%2===0) pixels(ctx,lantern.color,x+span*.85,y+1,span*.24,1);
    }
  }
  ctx.globalAlpha=1;
}

function drawIslandAndAurora(ctx,w,wave,awards) {
  const islandLight = awards.island;
  if (islandLight <= .002) return;
  for (let x=0;x<w;x+=2) {
    const t=x/w;
    const foot=51+Math.sin(t*7.7+1.6+wave*.15)*12+Math.sin(t*17)*3;
    const height=7+Math.sin(t*19+wave*.33)*5+awards.fullAurora*13;
    const strength=Math.sin(t*Math.PI)*islandLight;
    ctx.globalAlpha=strength*.40;
    pixels(ctx,'#556ba3',x,foot-height,1,height+2);
    ctx.globalAlpha=strength*.82;
    pixels(ctx,'#8faad0',x,foot-1,2,1);
    if (x%6===0) pixels(ctx,'#997cae',x,foot-height+3,1,height*.36);
    if (awards.fullAurora>.005) {
      ctx.globalAlpha=strength*awards.fullAurora*.51;
      pixels(ctx,'#66c5a4',x,foot-9-Math.cos(t*14)*4,2,1);
    }
  }

  const x=w*.72, y=131, span=Math.min(34,w*.12);
  for (let i=0;i<18;i++) {
    const t=i/17;
    const px=x+(w*.63-x)*t+Math.sin(i*1.43+wave*.65)*span*.31;
    const py=y+10+t*(10+awards.fullAurora*11);
    const reach=2+t*(8+awards.fullAurora*6)+(i%4)*1.8;
    ctx.globalAlpha=islandLight*(.12+(i%4)*.06)*(1-t*.58);
    pixels(ctx,i%5===0?'#aaa0cd':i%3===0?'#8accba':'#497d8c',px-reach*.45,py,reach,1);
  }

  ctx.globalAlpha=islandLight;
  paintIslet(ctx,{x,y,width:span,depth:9,seed:217});
  const lamps = [[-.37,.76],[.04,1],[.43,.88]];
  for (const [index,[position,brightness]] of lamps.entries()) {
    const lx=x+span*position, ly=y-(index===1?4:2);
    lightHalo(ctx,lx,ly,5,'#ffb65f',islandLight*brightness*.44,.82);
    ctx.globalAlpha=islandLight*brightness;
    pixels(ctx,'#836546',lx-1,ly,3,2);
    pixels(ctx,index===1?'#ffe4a2':'#eec582',lx,ly,1,index===1?2:1);
    ctx.globalAlpha=islandLight*brightness*.23;
    pixels(ctx,'#cb9e64',lx-1+Math.sin(wave+index),y+9+index%2,3,1);
  }
  ctx.globalAlpha=1;
}

function drawHorizonLights(ctx,w,time,reduced,awards) {
  if (awards.fullAurora<=.002) return;
  const villages = [
    {x:.15, lights:[[0,0],[4,-1],[9,1],[12,0]]},
    {x:.39, lights:[[0,0],[5,1],[10,-1]]},
    {x:.86, lights:[[0,0],[4,-1],[9,0],[14,1]]},
    {x:.29, lights:[[0,0],[4,-1]]},
    {x:.94, lights:[[0,1],[5,0],[10,1]]},
  ];
  for (const [index, village] of villages.entries()) {
    const fade = index<3 ? awards.fullAurora : awards.goldenWake;
    const y = 113+Math.sin(village.x*8)*3;
    for (const [light,[dx,dy]] of village.lights.entries()) {
      const x=w*village.x+dx;
      const brightness=(reduced?.86:.80+.16*Math.sin(time/1150+light+index))*fade;
      lightHalo(ctx,x,y+dy,3,'#eeb565',brightness*.44,.72);
      ctx.globalAlpha=brightness;
      pixels(ctx,light%3===0?'#f6d69d':'#bc9156',x,y+dy,1,1);
      if (light%3===0) {
        ctx.globalAlpha=brightness*.21;
        pixels(ctx,'#af8352',x-1,y+dy+10,3,1);
      }
    }
  }
  ctx.globalAlpha=1;
}

function createNightLife(w) {
  const starRandom=randomFrom(6135), flyRandom=randomFrom(8122);
  const stars=Array.from({length:Math.min(190,Math.round(w*.43))},(_,i)=>({
    x:3+starRandom()*(w-6), y:5+starRandom()*77, phase:starRandom()*Math.PI*2,
    layer:i%5, gleam:i%13===0, warm:i%7===0,
  }));
  const flies=Array.from({length:32},(_,i)=>{
    const side=i%2===0 ? -1 : 1;
    const x=w*(.5+side*(.21+flyRandom()*.26));
    return { x, y:158+flyRandom()*38, phase:flyRandom()*Math.PI*2, near:i%5===0 };
  });
  return (ctx,time,reduced,awards)=>{
    const starLayers=[.18,.24+.26*awards.milkyWay,awards.milkyWay,awards.island,awards.fullAurora];
    for (const star of stars) {
      const density=starLayers[star.layer];
      if (density<.01) continue;
      const pulse=reduced ? .78 : .73+.27*Math.sin(time/1200+star.phase);
      ctx.globalAlpha=density*pulse;
      pixels(ctx,star.warm?'#efdeb2':'#b8ceda',star.x,star.y,1,1);
      if (star.gleam && density>.34) {
        ctx.globalAlpha=density*pulse*.37;
        pixels(ctx,'#aec6d6',star.x-1,star.y,3,1);
        pixels(ctx,'#aec6d6',star.x,star.y-1,1,3);
      }
    }
    for (const [i,fly] of flies.entries()) {
      const presence=i<6?awards.milkyWay:i<14?awards.island:i<25?awards.fullAurora:awards.goldenWake;
      if (presence<.01) continue;
      const t=reduced ? 0 : time/1420+fly.phase;
      const flicker=reduced ? .78 : .31+.69*((1+Math.sin(time/510+fly.phase))/2);
      const x=fly.x+Math.sin(t+fly.phase)*6;
      const y=fly.y+Math.cos(t*1.18+fly.phase)*5;
      const color=i%4===0?'#f0ca78':'#c6da88';
      const opacity=presence*flicker*(fly.near ? .96 : .74);
      if (fly.near || opacity>.62) lightHalo(ctx,x,y,fly.near?5:3,color,opacity*.54,.90);
      ctx.globalAlpha=opacity;
      pixels(ctx,color,x,y,1,1);
      if (fly.near && opacity>.69) pixels(ctx,'#fff0bb',x,y,1,1);
    }
    ctx.globalAlpha=1;
  };
}
const silverFish = [
  '.......sb...',
  '.s...sbbb...',
  'sdsSBBBBBs..',
  '.dBSSSSSBSB.',
  '..sBSSSBdBss',
  '....ssssss..',
  '......s.....',
];
const fishColors = { d:'#294956', s:'#627d87', b:'#829aa2', B:'#b5cbd0', S:'#d8e6e1' };

const dolphin = [
  '...........bs..........',
  '..........bbs..........',
  '.........bBBs..........',
  '.......sBBBBBss........',
  's.....sBBSSBBBBs.......',
  'ss...sBBSSSSSBBBs......',
  'sbs.sBBSSSSSSSBdBBsss..',
  '.sBBBBSSSSSSSSBBBBBBBs.',
  '..sBBSSSSSSSSss........',
  '...sBBBSSSsbs..........',
  '..ss.....sbs...........',
  '.ss......ss............',
];

export function drawLakeReward(ctx, width, points, age, direction) {
  if (points === 85) {
    drawWaterJump(ctx, width, (age - 240) / 1400, direction, silverFish);
  } else if (points === 100) {
    drawWaterJump(ctx, width, (age - 240) / 1640, direction, dolphin);
    drawWaterJump(ctx, width, (age - 550) / 1530, direction, dolphin, true);
  }
}

function drawWaterJump(ctx, width, progress, side, sprite, trailing = false) {
  if (progress < 0 || progress >= 1) return;
  const isDolphin = sprite === dolphin;
  const flight = Math.max(0, Math.min(1, (progress - .12) / .65));
  const separation = trailing ? .09 : 0;
  const startX = width * (side > 0 ? .19 - separation : .85 + separation);
  const distance = Math.min(width * (isDolphin ? .20 : .15), isDolphin ? 66 : 48);
  const endX = startX + distance * side;
  const waterY = (side > 0 ? 155 : 161) + (trailing ? 5 : 0);
  function ripple(x,amount) {
    if (amount<0 || amount>=1) return;
    const span=2+amount*11;
    ctx.globalAlpha=(1-amount)*.65;
    pixels(ctx,'#90b2b6',x-span,waterY+1,span*.65,1);
    pixels(ctx,'#bdd6d3',x-span*.22,waterY+3,span*.71,1);
    pixels(ctx,'#90b2b6',x+span*.43,waterY+1,span*.54,1);
    for (let i=0;i<5;i++) {
      const spread=(i-2)*(1+amount*2.7);
      const rise=Math.sin(amount*Math.PI)*(3+i%3*2);
      ctx.globalAlpha=(1-amount)*.73;
      pixels(ctx,'#bbcfd0',x+spread,waterY-rise,1,1);
      if (i%2===0) pixels(ctx,'#6d9098',x+spread*.86,waterY-rise+2,1,1);
    }
  }
  ripple(startX,progress/.47);
  ripple(endX,(progress-.72)/.28);
  if (flight>0 && flight<1) {
    const x=startX+distance*flight*side;
    const height = isDolphin ? (trailing ? 28 : 36) : 14;
    const y = waterY - height * (4 * flight * (1 - flight));
    const angle=(flight-.5)*1.6, cos=Math.cos(angle), sin=Math.sin(angle);
    ctx.globalAlpha=Math.min(1,flight*14,(1-flight)*15);
    for (const [row,line] of sprite.entries()) {
      for (const [col,ink] of Array.from(line).entries()) {
        if (!fishColors[ink]) continue;
        const dx = col - sprite[0].length / 2, dy = row - sprite.length / 2;
        pixels(ctx,fishColors[ink],x+side*(dx*cos-dy*sin),
          y+dx*sin+dy*cos,1,1);
      }
    }
  }
  ctx.globalAlpha=1;
}
// Shared artwork for the lantern prototype. Physics and scoring stay in the caller.
export function createLanternBackdrop(w) {
  const ground = surface(w, SCENE_HEIGHT);
  const illuminated = surface(w, SCENE_HEIGHT);
  const layers = {
    sky: surface(w, SCENE_HEIGHT),
    mountains: surface(w, SCENE_HEIGHT),
    forest: surface(w, SCENE_HEIGHT),
    shore: surface(w, SCENE_HEIGHT),
  };
  paintLandscape(w, layers);
  for (const layer of Object.values(layers)) ground.drawImage(layer.canvas, 0, 0);
  const dark = ground.canvas, lit = illuminated.canvas;
  illuminated.drawImage(dark, 0, 0);
  const image = illuminated.getImageData(0, 0, w, SCENE_HEIGHT);
  const { data } = image;
  for (let i=0;i<data.length;i+=4) {
    const row = Math.floor(i / 4 / w);
    if (row < 71) continue;
    const inClearing = row>174 && data[i+1]>=data[i+2];
    data[i] = Math.min(255, data[i] * 1.27 + (inClearing ? 12 : 4));
    data[i+1] = Math.min(255, data[i+1] * 1.43 + (inClearing ? 19 : 6));
    data[i+2] = Math.min(255, data[i+2] * 1.23 + (inClearing ? 3 : 6));
  }
  illuminated.putImageData(image, 0, 0);
  const nightLife = createNightLife(w);
  const distant = {};
  const faintSky = threshold => threshold === levels.aurora ? .22 : 0;
  sky(layers.sky, w, 1000, true, faintSky);
  water(layers.shore, w, 1000, true, faintSky);
  for (const [name, layer] of Object.entries(layers)) {
    layer.save();
    layer.globalCompositeOperation = 'source-atop';
    layer.globalAlpha = .49;
    pixels(layer, '#050b14', 0, 0, w, SCENE_HEIGHT);
    layer.restore();
    distant[name] = layer.canvas;
  }
  nightLife(layers.sky, 1000, true, { milkyWay: 0, island: 0, fullAurora: 0, goldenWake: 0 });
  campsite(layers.shore, w, 1000, true, faintSky, null, .58);
  return {
    dark, lit, distant,
    atmosphere(ctx,time,points,reduced,awards) {
      const visibility = threshold => {
        if (threshold === levels.aurora) return .22 + Math.min(.78, points / levels.aurora * .78);
        if (threshold === levels.milkyWay) return awards.milkyWay;
        if (threshold === levels.fullAurora) return awards.fullAurora;
        return points >= threshold ? 1 : 0;
      };
      water(ctx,w,time,reduced,visibility);
      sky(ctx,w,time,reduced,visibility);
    },
    finale(ctx,time,reduced,awards,lanterns) {
      const wave = reduced ? 0 : time/1900;
      drawLanternReflections(ctx,w,wave,awards,lanterns);
      drawIslandAndAurora(ctx,w,wave,awards);
      drawHorizonLights(ctx,w,time,reduced,awards);
      nightLife(ctx,time,reduced,awards);
    },
    camp(ctx,time,points,reduced,flare,dim) {
      const visible = threshold => points < threshold ? 0 : 1;
      campsite(ctx,w,time,reduced,visible,flare,dim);
    },
    kiwi(ctx, time, walkTime, reduced, { points = 0, watchX = null, flash = null, reaction = null } = {}, scarf, hat) {
      const pose = lanternKiwi(w * FIRE.x, w, walkTime, reduced, watchX);
      bird(ctx, pose, points >= levels.firelight, pose.walking ? walkTime : time, reduced, flash, reaction, scarf, hat);
    },
  };
}
