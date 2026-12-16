import { sprite } from './trophySprite.jsx';

// One character per pixel on the shared 40 × 40 emblem grid.
const palette = {K:'#6892ab',N:'#101628',B:'#38526a',W:'#fff8df',R:'#f44343',D:'#9e2039',P:'#ff8070',Y:'#ffcc43',L:'#fff3a6',O:'#f18b30',C:'#ae4920',H:'#662d25',G:'#40c693',T:'#187365',A:'#66dbea',U:'#2761b5',I:'#183573',S:'#dfc48e',J:'#99704a',F:'#6097cf',M:'var(--metal)',V:'var(--light)',X:'var(--shade)'};

const rooster = sprite(10, 7, `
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
....XXXXXXXXXXX`, {
  ...palette, K:'var(--metal)', N:'#101622', B:'#303648', W:'#fff8e4',
  R:'#ff4149', D:'#ac1f39', P:'#ffab80', G:'#53df9c', A:'#53df9c',
  Y:'#ffbd48', O:'#ffbd48',
});

const custardTart = sprite(10, 10, `
...........W
......S...S
.......W...S
......S...W
.....VVVVVVVVVVV
...VMMMMMMMMMMMMVM
..VMLCCCCYYYYYYLLMM
.VMLCCHHCCYLLLOOLYMM
VMYLLCOCYLLLYCHHCLLYM
VMYLLYYLLLOLLLCCLLYMM
VMLLLLOLLCHHCLLLLYYMM
XMVLLLLLYLCCYLLLLVMMX
.XMVVVMMMMMMMMVVVMMX
.XVMXMMMVVVVMMMXMVMX
..XMVVMXXXXXXMVVMXX
..EXMXXMVVVVMXMXXE
...EXMMXXXXXXMMXE
....EEXMMMMMMXEE
......EEEEEEEE`, {
  W:'var(--light)', S:'var(--metal)', M:'var(--metal)', V:'var(--light)',
  X:'var(--shade)', E:'var(--edge)', Y:'#ffd369', L:'#ffebac',
  O:'#e89b35', C:'#b35824', H:'#70311b',
});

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
...TT...TTTT...TT`, palette);

// Keep the caravel available as an alternative.
const symbols = { rooster, custardTart, caravel };
export default function PortugalSymbol({ variant = 'rooster' }) {
  return symbols[variant];
}
