// One character per pixel on the shared 40 × 40 emblem grid.
const palette = {K:'#6892ab',N:'#101628',B:'#38526a',W:'#fff8df',R:'#f44343',D:'#9e2039',P:'#ff8070',Y:'#ffcc43',L:'#fff3a6',O:'#f18b30',C:'#ae4920',H:'#662d25',G:'#40c693',T:'#187365',A:'#66dbea',U:'#2761b5',I:'#183573',S:'#dfc48e',J:'#99704a',F:'#6097cf',M:'var(--metal)',V:'var(--light)',X:'var(--shade)'};

function sprite(x, y, grid) {
  const paths = {};
  grid.trim().split('\n').forEach((line, j) => {
    [...line].forEach((color, i) => {
      if (color === '.') return;
      paths[color] = (paths[color] || '') + `M${x+i} ${y+j}h1v1h-1z`;
    });
  });
  return Object.entries(paths).map(([color,d]) => <path key={color} fill={palette[color]} d={d}/>);
}

const rooster = sprite(7, 9, `
.....RR.RR
....RPRRRR.R
....RRRRRRRR
.....DDDDDD....KKKK
....KNNNNK...KBBNNNK
...YKWWNNNK.KNRRRYNNK
.OYYKWKNNNKKNRYYRKNBK
...KNNNNNNKNYRNNNNGNK
....RRNGNNNRNNNNGAANK
....RDNYGNNNNNNGNNGNK
.....KNRYYNNNNNNRYNNK
....KNNNRRNNNNNGNNNK
....KNNNNNNNNNNNNK
....KNPRRNRRPNGNK
....KNRRWRRRNYNK
.....KNRRRRNNNK
......KNRYNNNK
.......KKKKKK
........Y..Y
.......OO.OO
.....MMMMMMMMM
....XXXXXXXXXXX`);

const custardTart = sprite(6, 11, `
...........W
......S...S
.......W...S
......S...W
.....OOOOOOOOOOO
...OYLLLYYYYYYYYOO
..OYLCCCCYLLLLLLYYO
.OYLCCHHCCYLLLOOLYYO
OYLLLCOCYLLLYCHHCLLYO
OYLLLYYLLLOLLLCCLLYYO
OYLLLLOLLCHHCLLLLYYYO
COYLLLLLYLCCYLLLLYYOC
.COOYYYYLLLLYYYYYOOC
.CYOCOOOYYYYOOOCOYOC
..COYYOCCCCCCOYYOCC
..HCOCCOYYYYOCOCCH
...HCOOCCCCCCOOCH
....HHCOOOOOOCHH
......HHHHHHHH`);

const caravel = sprite(5, 9, `
..........YRRRR
..........YRRR
..........Y
....Y....WWWWWW
....Y...WWWWWWWW
...WWW.WWWRRWWWW
..WWWWSWWRRRWWWWW
.WWWWWSWWWRWWWWWW
WWWWWWSWRRRRRWWWW
WWWWWWSWWWRWWWWWWS
SWWWWWSWWRRRWWWWWS
.SWWWWSSWWWWWWWWWS
..SSSSJSSSSSSSSSSS
....Y.....Y......Y
OO..Y.....Y....OOOYY
.HOOOOOOOOOOOOOOOH
..HYYJYYJYYJYYJYH
...HCCCCCCCCCCCH
....HHHHHHHHHHH
..AAGGAAAAGGAAAA.GG
GGTTTTGGTTTTGGTTTT
...TT...TTTT...TT`);

// Switch both municipality modes here: rooster, custardTart or caravel.
const symbols = { rooster, custardTart, caravel };
export default function PortugalSymbol({ variant = 'rooster' }) {
  return symbols[variant];
}
