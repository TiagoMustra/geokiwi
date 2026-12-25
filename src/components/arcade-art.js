// One illustration per family. These indices are independent of game IDs.
const scenes = {1:5,2:5,13:5,3:6,4:6,6:6,5:3,11:3,7:4,12:4,9:0,8:1,10:2};
const dark = ['#170e29','#0c192f','#081e1e','#211323','#1c112e'];
export const cardNight = () => '#0c1922';
export function drawCard(canvas,mode){
 const id=scenes[mode];
 const ctx=canvas.getContext('2d'), ink='#090f23', white='#fff4d1', night=dark[id]
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
 function line(x,y,X,Y,c,w=1){
  const n=Math.max(Math.abs(X-x),Math.abs(Y-y))
  for(let i=0;i<=n;i++)rect(x+(X-x)*i/n,y+(Y-y)*i/n,w,w,c)
 }
 function disc(x,y,r,c){for(let i=-r;i<=r;i++){let a=Math.floor(Math.sqrt(r*r-i*i));rect(x-a,y+i,a*2+1,1,c)}}
 function hill(c,...p){for(let i=2;i<p.length;i+=2){for(let x=p[i-2];x<p[i];x++){let y=p[i-1]+(p[i+1]-p[i-1])*(x-p[i-2])/(p[i]-p[i-2]);rect(x,y,1,55,c)}}}
 function sky(...cs){cs.forEach((c,i)=>rect(0,[0,10,19,26,31,36][i],112,55,c))}
 function glints(c){for(const [x,y] of [[8,14],[18,6],[27,21],[38,10],[79,5],[90,18],[101,10],[71,24],[48,4],[12,27],[95,29],[30,4]])rect(x,y,1,1,c)}
 function star(x,y,c){rect(x-1,y,3,1,c);rect(x,y-2,1,5,c);rect(x,y,1,1,white)}
 function cloud(x,y,c){rect(x,y,21,1,c);rect(x+4,y-1,12,1,c);rect(x+7,y-2,6,1,c)}
 function dots(x,y,c){rect(x-1,y-1,3,3,c)}
 if(id===5 || id===6){
  const gold='#efbe78', haze='#345168', shadow='#0c1922'
  sky('#0b1528','#102039','#192d46','#253e55','#40566a','#26384b')
  glints('#678799')
  star(16,12,'#7c9fb7');star(90,8,'#94b9bc')
  if(id===5){
   // Orthographic coastlines sampled from world.json, centred on the Atlantic.
   const land=[
    '',
    '.................##......#',
    '...........##...###.......##',
    '.........#..#..##......##.####',
    '........#.#...#........#.######',
    '.......#####............########',
    '......#####.........##.##########',
    '.....####.............#######.####',
    '....####..............#######..#.##',
    '...###..............###....#.#######',
    '...##...............###...#..#######',
    '..#..................#.###.....######',
    '.....................######.#######',
    '.#..................############.###.#',
    '.#.#...............#################',
    '.#..#..............##############.##',
    '..................################.#',
    '...#..............#################',
    '..###.............##################',
    '..####.............#################',
    '..#####.............################',
    '..######.............#.....########',
    '..######...................########',
    '..########.................#######',
    '...#########................######',
    '...#########................######',
    '....########................######.#',
    '....#######................######',
    '.....######................######.#',
    '.....######.................####',
    '......####.................####',
    '......###...................###',
    '.......##',
    '.......##',
    '........#',
   ]
   sky('#0a1326','#11223a','#1c364d','#315263','#705767','#d38b61')
   glints('#648698')
   star(23,9,'#b8ced3');star(86,15,'#edc78d')
   line(11,17,23,13,'#46617a');line(20,14,24,13,'#98b9c9')
   rect(24,13,1,1,white)
   for(let y=-20;y<=20;y++)for(let x=-20;x<=20;x++){
    const r=Math.hypot(x,y)
    if(r>20.3)continue
    const light=x+y*.7
    const ground=land[y+19]?.[x+19]==='#'
    const sea=light<-13?'#367b94':light<0?'#235979':light<13?'#193958':'#132743'
    const earth=light<-13?'#80b7a5':light<0?'#579886':light<13?'#387673':'#25515a'
    const rim=light<-5?'#a1d9d4':light<12?'#5e9fb2':'#375b78'
    rect(56+x,23+y,1,1,r>=19?rim:ground?earth:sea)
   }
   for(const [x,y] of [[57,14],[59,11],[61,12],[64,13],[68,14],[63,16],[70,20],[46,28],[45,31],[66,32]])rect(x,y,1,1,gold)
   cloud(6,23,'#2d495d');cloud(82,25,'#38566a')
   hill('#213049',0,24,12,30,26,26,39,36,55,43,78,32,89,29,100,32,112,22)
   hill('#102337',0,25,20,36,32,32,45,39,62,41,84,34,90,35,112,27)
   rect(0,40,112,15,'#142d40')
   for(let i=0;i<7;i++){
    rect(42+i*2,40+2*i,29-4*i,1,i%2?'#376277':'#507d84')
    rect(50+i%3*3,40+2*i,8-i,1,'#da9f6b')
   }
   for(const [x,y,h] of [[14,22,18],[24,29,13],[92,25,17],[99,19,24],[4,12,32],[106,10,35]]){
    const c=h>24?'#081522':'#0c1c2a'
    rect(x,y,1,h,c)
    for(let i=1;i<h-2;i++){
     const w=Math.floor(i*.29*(.7+(i%5)/10))
     rect(x-w,y+i,2*w+1,1,c)
    }
   }
   hill(shadow,0,39,17,40,42,49,66,51,95,41,112,38)
  }else{
   // Paris skyline and the Seine.
   for(let y=8;y<=22;y++)for(let x=69;x<=83;x++){
    if(Math.hypot(x-76,y-15)<=7 && Math.hypot(x-79,y-13)>6)rect(x,y,1,1,'#e1bd89')
   }
   cloud(8,21,haze);cloud(82,24,haze)
   for(let x=0;x<112;x+=5){
    const y=27+(x*7%8)
    rect(x,y,5,14,'#172337');rect(x+1,y-2,2,2,'#172337')
    for(let i=0;i<3;i++)rect(x+1+(i%2)*2,y+2+i*3,1,1,(i+x)%3?'#825e4c':gold)
   }
   for(const sign of [-1,1]){
    for(let y=8;y<=39;y++){
     const w=Math.round(1+12*((y-8)/31)**2)
     rect(55+sign*w,y,2,1,gold)
     rect(55+sign*(w-1),y,1,1,'#915442')
    }
    line(56,21,56+sign*7,30,'#ae6f4a')
    line(56+sign*4,32,56+sign*10,37,'#a76645',2)
   }
   rect(55,3,1,8,gold);rect(54,7,3,2,'#ffe5ab')
   for(const [y,w] of [[20,5],[29,9],[32,10]]){
    rect(56-w,y,2*w,2,'#894437');rect(56-w,y,2*w,1,gold)
   }
   rect(0,39,112,16,'#102134');rect(0,38,112,1,'#714d47')
   for(let i=0;i<6;i++)rect(46+i%2*4,40+i*2,19-i*3,1,i%2?'#966248':'#cc925b')
   for(const x of [0,8,17,88,96,106]){
    const y=16+x%9
    rect(x,y,8,30,shadow);rect(x+2,y-2,4,2,shadow)
    for(let j=0;j<4;j++)rect(x+2+j%2*3,y+3+j*4,2,2,j%2?'#765249':'#cc925b')
   }
  }
  return
 }
 rect(0,0,112,55,night)
 if(id===0){
 sky('#18133a','#211649','#2a1c56','#362263','#412971')
 glints('#916cce');star(25,15,'#cb9aff');star(83,27,'#cb9aff')
 hill('#26194a',0,22,18,32,55,41,97,28,112,24)
 hill(night,0,32,25,40,87,40,112,32)
 for(let i=0;i<3;i++){rect(35+i*4,46-i*3,42-i*8,3,'#39275b');rect(35+i*4,46-i*3,42-i*8,1,'#7550ae')}
 rect(43,11,26,24,ink);rect(45,9,22,28,ink);rect(45,11,22,24,'#7a44bc');rect(46,10,20,22,'#bb7aff');rect(45,11,22,20,'#a064ee');rect(46,11,20,1,'#f1cbff');rect(45,12,1,16,'#deb1ff')
 for(const x of [47,63])for(const y of [13,28])rect(x,y,2,2,'#67369e')
 ;['01110','11011','00011','00110','00100','00000','00100'].forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1'){rect(51+x*2,15+y*2,2,2,'#582a98');rect(51+x*2,14+y*2,2,2,white)}}))
 }else if(id===1){
 sky('#182657','#344589','#6e62ac','#ed8393','#ffad79')
 cloud(10,21,'#a782c0');cloud(81,14,'#5662a7')
 hill('#464380',0,25,15,32,22,29,42,37,77,36,95,24,112,30)
 rect(0,36,112,19,'#345489');for(let i=0;i<5;i++)rect(47+i%2*4,36+i*2,17-i*2,1,'#ba809f')
 hill(night,0,32,18,39,42,45,68,46,87,39,112,31)
 cityLights(ctx,id)
 for(let i=0;i<20;i++){let w=[5,8,10,11,12,12,13,13,13,13,13,13,12,12,11,10,9,8,7,6][i]
 rect(56-w,4+i,2*w,1,'#89394d');rect(56-w,4+i,w,1,'#b35643')
 for(let j of [-1,1])rect(56+(j===-1?-.7:.3)*w,4+i,Math.ceil(w*.36),1,j<0?'#e6bf7e':'#ac885c')}
 rect(51,24,10,2,'#a13853');line(52,26,54,30,ink);line(59,26,57,30,ink);rect(53,29,6,4,ink);rect(54,30,3,2,'#c58248')
 return
 }else if(id===2){
 sky('#081d32','#0c2b40','#103b47','#145049');glints('#428483')
 for(const x of [12,95]){rect(x+2,12,2,19,ink);rect(x-6,7,19,8,ink);rect(x-5,8,17,6,'#68bdad');for(let i=0;i<4;i++)for(let j=0;j<2;j++)rect(x-4+i*4,9+j*3,3,2,white)}
 hill('#081f2c',0,19,30,28,82,28,112,19)
 for(let x=0;x<112;x+=3)rect(x,25+Math.min(6,x/4,(112-x)/4),2,1,x%2?'#267476':'#4caba0')
 rect(0,34,112,21,'#28835a');rect(0,36,112,2,'#42a861');rect(0,40,112,15,'#155741')
 cityLights(ctx,id)
 disc(56,26,15,ink);disc(56,26,14,'#547884');disc(54,24,12,'#8ebbc0')
 ctx.save();ctx.beginPath();for(let i=-15;i<=15;i++){let w=Math.floor(Math.sqrt(225-i*i));ctx.rect(56-w,26+i,2*w+1,1)}ctx.clip();for(const [x,y] of [[55,13],[43,23],[48,36],[64,35],[69,22]]){line(55,25,x,y,'#486976');disc(x,y,3,ink)}
 disc(55,25,4,ink);rect(52,23,7,6,ink);ctx.restore()
 return
 }else if(id===3){
 // Lisboa, o 28 visto de lado
 sky('#393768','#88507b','#e87c6c','#ffbe71')
 disc(87,15,7,'#ffe598')
 cloud(58,8,'#a85e7a')
 hill('#8d4258',0,22,33,16,65,30,87,22,112,25)
 // Rooftops recede behind the tram.
 for(const [x,y,w] of [[22,18,14],[80,25,15],[92,21,11],[102,15,12]]){
  rect(x,y,w,40-y,'#613152')
  rect(x-1,y,w+2,2,'#b95652')
  rect(x+2,y-2,w-4,2,'#e37a54')
  for(let u=x+2;u<x+w-1;u+=4)for(let v=y+4;v<37;v+=6)
   rect(u,v,2,3,(u+v)%3?'#392141':'#ffb65c')
 }
 rect(0,39,112,16,night)
 // Blue glazed tiles on a single Lisbon house, behind the line.
 rect(0,0,29,39,'#233052')
 for(let x=-2;x<26;x+=5)for(let y=1;y<36;y+=5){
  rect(x,y,5,5,'#728ab4')
  rect(x+1,y+1,3,3,'#385589')
  rect(x+2,y+2,1,1,'#c7c7cd')
  rect(x,y,1,1,'#bdc1cd')
 }
 rect(26,0,2,37,'#ba7973')
 rect(0,36,28,3,'#3a2745')
 for(const x of [1,15]){
  rect(x,4,9,13,ink);rect(x+1,5,7,10,'#f59657')
  rect(x+1,5,7,3,'#ffe3a2');rect(x+4,5,1,11,ink)
  rect(x-1,3,11,1,'#d7ad94')
  rect(x,25,9,14,ink);rect(x+1,26,7,12,'#442744')
  rect(x+1,26,7,3,'#fbb465')
  rect(x-1,24,11,1,'#d7ad94')
 }
 rect(0,13,26,1,ink);rect(0,18,27,2,ink)
 for(let x=1;x<26;x+=3)rect(x,14,1,4,ink)
 rect(0,17,27,1,'#df9777')
 rect(0,39,112,1,'#966073')
 rect(99,23,1,17,ink);rect(97,20,5,5,ink);rect(98,21,3,3,'#ffe599')
 rect(96,19,7,1,ink);rect(98,18,3,1,ink)
 rect(0,41,112,1,'#976178');rect(0,44,112,1,'#593349')
 line(0,3,46,6,ink);line(46,6,111,2,ink);line(46,6,60,14,ink,2)
 rect(43,5,6,2,ink)
 for(const x of [37,73]){disc(x,38,3,ink);disc(x,38,1,'#735162')}
 rect(24,16,63,22,ink);rect(22,16,67,2,ink);rect(28,14,55,2,ink)
 rect(30,14,51,2,'#ffe6b1');rect(24,16,63,1,'#fffae1')
 rect(25,18,61,18,'#ffbc32');rect(25,18,61,10,'#ffe6b1')
 rect(25,28,61,1,'#b64423');rect(25,35,61,1,'#cd601e')
 for(let x=27;x<83;x+=8){
  rect(x,19,6,8,'#251d3c');rect(x,20,6,2,'#564165')
  line(x,25,x+4,21,'#856078')
 }
 rect(82,19,3,8,ink)
 for(const x of [34,74]){
  rect(x,18,7,19,'#713433')
  for(const a of [x+1,x+4]){rect(a,19,2,9,'#261e37');rect(a,29,2,6,'#dd822a')}
  rect(x,36,7,1,'#c9b396')
 }
 rect(86,30,2,3,white);rect(24,31,2,2,'#ff5a47')
 ;['1110111','0010101','1110111','1000101','1110111'].forEach((r,y)=>[...r].forEach((p,x)=>{if(p==='1')rect(54+x,30+y,1,1,'#743735')}))
 }else if(id===4){
 // Golden Gate vista de Marin, com a segunda torre em perspetiva
 sky('#302452','#64427c','#b65b89','#f88b7c','#ffc488')
 disc(65,24,8,'#ffe296')
 cloud(4,12,'#805180');cloud(74,8,'#553968')
 hill('#734270',0,26,21,32,55,36,93,29,103,30,112,26)
 rect(0,34,112,21,'#443773')
 for(let j=0;j<6;j++)rect(59+j%2*4,35+2*j,14-2*j,1,'#ed8984')
 for(const [x,h] of [[89,3],[94,6],[97,4],[101,8],[104,5],[109,6]])rect(x,34-h,3,h,'#4e3460')
 line(101,22,101,28,'#4e3460')
 const red='#e94932',lit='#ff8050',shade='#84233b'
 function cable(x,y,end,v,bow,offset){
  for(let i=x;i<=end;i++){
   const t=(i-x)/(end-x),k=y+(v-y)*t+4*bow*t*(1-t)
   const deck=35-i*.055
   if((i-x)%4===0&&k<deck)rect(i,k,1,Math.ceil(deck-k),'#bc3b48')
   rect(i,k,1,offset?1:2,offset?lit:red)
  }
 }
 for(const s of [0,1]){
  const a=26+s*12,b=80+s*5
  cable(-5,31,a,6,4,s);cable(a,6,b,17,14,s);cable(b,17,114,31,5,s)
 }
 function tower(x,y,w,h,t){
  rect(x-2,y+h,w+4,2,'#31203f')
  for(const a of [x,x+w-t]){
   rect(a,y,t,h,shade);rect(a,y,t-1,h-1,red);rect(a,y,1,h-1,lit)
   rect(a,y-1,t-1,1,lit)
  }
  for(const z of [2,8,14,20,26,32]){
   if(z>=h-2)continue
   rect(x+t-1,y+z,w-2*t+1,t-1,shade)
   rect(x+t-1,y+z,w-2*t+1,1,red)
  }
 }
 tower(79,16,8,21,2)
 for(let x=0;x<112;x++){
  const y=35-x*.055
  rect(x,y,1,x<48?4:3,'#70253d');rect(x,y,1,1,'#ff9461')
  if(x%5===0)rect(x,y-1,1,1,white)
 }
 tower(24,5,16,38,4)
 hill(night,0,31,14,37,29,48,57,51,93,44,112,36)
 }

 cityLights(ctx,id)
}

// Map the small sprite to cool shadows, keeping warm light on the subject.
function cityLights(ctx,id){
 const image=ctx.getImageData(0,0,112,55), pixels=image.data
 for(let i=0;i<pixels.length;i+=4){
  const r=pixels[i], g=pixels[i+1], b=pixels[i+2]
  const x=i/4%112, y=Math.floor(i/448), light=(r*.28+g*.58+b*.14)/255
  const subject=(id===3 && x>=24 && x<87 && y>=14 && y<=36)
    || (id===4 && g<138 && b<90 && r>170)
    || (id===0 && x>=43 && x<=68 && y>=9 && y<36)
  if(id===2 && y>16) pixels.set([5+light*139,15+light*184,27+light*182],i)
  else if(id===3 && r>240 && g>140 && x<24) pixels.set([225,159,83],i)
  else if(id===4 && r>240 && g>115 && b<105) pixels.set([199,119,76],i)
  else if(r>230 && g>199 && b>132) pixels.set([230,191,126],i)
  else if(subject) pixels.set([r*.66+3,g*.68+8,b*.68+14],i)
  else pixels.set([6+light*61,14+light*94,25+light*117],i)
 }
 ctx.putImageData(image,0,0)
 if([1,3,4].includes(id)){
  ctx.fillStyle='#809eaa'
  for(const [x,y] of [[35,10],[67,3],[74,9],[41,2],[97,6],[9,9],[20,5],[81,4]])
   if(id!==3 || x>=29)ctx.fillRect(x,y,1,1)
 }
}
