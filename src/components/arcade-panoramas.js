// Paint each scene once. The seven pixels between panels sit behind the card gaps.
const panels = [[1, 2, 13], [3, 4, 6]];
const panoramas = new Map();

export function drawPanorama(canvas, mode) {
  const scene = panels.findIndex(group => group.includes(mode));
  if (scene < 0) return;
  if (!panoramas.has(scene)) {
    const strip = document.createElement('canvas');
    strip.width = 350;
    strip.height = 55;
    paintPanorama(strip.getContext('2d'), scene);
    panoramas.set(scene, strip);
  }
  const offset = panels[scene].indexOf(mode) * 119;
  canvas.getContext('2d').drawImage(panoramas.get(scene), offset, 0, 112, 55, 0, 0, 112, 55);
}

function paintPanorama(ctx,scene){
  const paper='#fff4d1',gold='#efbe78', dusk='#192d46', ink='#0c1922', sky='#0a1326';
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
  function dot(x,y,c){rect(x,y,1,1,c)}
  function star(x,y,c){rect(x-1,y,3,1,c);rect(x,y-2,1,5,c);dot(x,y,paper)}
  function cloud(x,y){rect(x,y,21,1,'#345168');rect(x+4,y-1,12,1,'#345168');rect(x+7,y-2,6,1,'#345168')}
  function moon(x,y,r){
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)
      if(Math.hypot(i,j)<=r+.2 && Math.hypot(i-.39*r,j+.28*r)>r-.9)dot(x+i,y+j,'#e1bd89')
  }
  function line(x,y,X,Y,c,w=1){
    const n=Math.max(Math.abs(X-x),Math.abs(Y-y));
    for(let i=0;i<=n;i++)rect(x+(X-x)*i/n,y+(Y-y)*i/n,w,w,c)
  }
  function band(y,c){rect(0,y,350,55,c)}
  function stars(){
    for(const [x,y] of [[6,13],[16,5],[25,20],[34,10],[55,3],[74,17],[83,6],[103,14],
      [126,5],[144,13],[156,6],[192,10],[214,6],[227,13],[253,9],[264,17],[279,4],
      [310,8],[318,19],[322,5],[339,13]])dot(x,y,'#648698');
    star(18,13,'#9cc3c9');star(93,10,'#edc78d');star(134,9,'#94b9bc');
    star(222,6,'#7c9fb7');star(268,10,'#edc78d');star(332,17,'#94b9bc');
  }
  if(scene===0){
    band(0,sky);band(13,'#102039');band(22,'#142d40');band(31,'#1c364d');
    stars();moon(295,13,9);
    // Warm bands of first light.
    for(const [r,c] of [[23,'#1c2b43'],[17,'#354658'],[13,'#705767'],[10,'#d38b61'],[8,'#efbe78'],[6,'#fff4d1']]){
      for(let y=0;y<=r;y++){
        const w=Math.floor(Math.sqrt(r*r-y*y));
        rect(175-w,16-y,2*w+1,1,c)
      }
    }
    // A small satellite in the left panel, snapped to the same grid.
    ctx.save();ctx.translate(0,-2);
    for(let x=-18;x<=18;x++){
      const y=15-Math.round(x*.32);
      rect(53+x,y,1,2,'#86aebb');
      if(Math.abs(x)<7)continue;
      rect(53+x,y-4,1,10,'#5e9fb2');
      rect(53+x,y-3,1,8,'#235979');
      if(![7,12,18].includes(Math.abs(x))){
        rect(53+x,y-3,1,3,'#367b94');rect(53+x,y+1,1,3,'#193958')
      }
    }
    rect(49,12,9,8,'#375b78');rect(49,11,7,7,'#98b9c9');rect(51,11,5,4,'#e7e4c9');
    rect(53,16,5,3,'#d38b61');rect(54,16,4,2,gold);
    rect(54,20,2,2,'#98b9c9');rect(51,21,8,2,'#5e9fb2');rect(52,22,6,1,'#a1d9d4');dot(56,24,paper);ctx.restore();
    // A curved horizon. Coastlines are drawn in local offsets below it.
    const edge=x=>Math.round(15+(x-175)**2/1250);
    const land=Array.from({length:350},()=>new Set());
    function coast(...p){
      for(let y=0;y<40;y++){
        const xs=[];
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
          if((p[i+1]>y)!==(p[j+1]>y))xs.push(Math.round(p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])))
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2)for(let x=xs[i];x<xs[i+1];x++)land[x]?.add(y)
      }
    }
    coast(17,5,26,2,39,4,51,2,61,3,58,6,66,8,69,4,77,5,80,8,84,9,73,10,75,12,68,13,67,16,64,13,58,14,57,16,64,19,62,21,52,17,46,13,42,9,31,7,28,6,21,8);
    coast(88,1,117,1,111,5,104,7,99,10,95,6);
    coast(62,20,73,18,78,20,83,21,92,23,86,29,79,31,75,38,70,39,69,31,65,29,60,24);
    coast(146,15,151,12,160,12,164,15,168,13,177,15,182,20,189,20,181,25,180,30,174,35,170,35,165,29,164,23,149,23,143,20);
    coast(144,10,153,7,159,8,164,6,158,6,168,2,181,5,199,3,212,5,225,2,240,4,249,3,257,6,281,5,274,8,264,8,262,12,256,10,249,12,250,15,243,18,238,17,243,21,239,23,231,17,224,16,216,22,213,23,207,16,197,14,191,19,186,19,182,14,174,12,172,10,167,11,163,9,158,12,155,9,146,11);
    coast(144,6,142,3,147,3,149,6);
    coast(272,14,279,11,276,15,270,17);
    coast(253,24,265,24,273,27,269,29,260,27);
    coast(276,30,282,27,287,29,292,28,297,35,281,36,267,37,267,33);
    for(let x=0;x<350;x++){
      const h=edge(x);
      dot(x,h-1,'#375b78');rect(x,h,1,2,'#5e9fb2');
      dot(x,h,Math.abs(175-x)<14?paper:'#a1d9d4');
      for(let y=2;y+h<55;y++){
        const d=y+Math.abs(x-175)*.018;
        const tint=d<5?0:d<12?1:d<21?2:3;
        const colors=land[x].has(y)?['#80b7a5','#579886','#387673','#25515a']:['#367b94','#235979','#193958','#132743'];
        dot(x,h+y,colors[tint])
      }
    }
    for(const [x,y] of [[48,11],[59,13],[70,11],[74,9],[72,21],[144,5],[148,10],[154,8],[159,7],[165,9],[171,9],[178,14],[192,17],[217,16],[228,16],[244,13],[244,15],[274,14]])dot(x,edge(x)+y,gold)
    return
  }
  band(0,'#0b1528');band(10,'#102039');band(19,dusk);band(26,'#253e55');band(31,'#40566a');
  stars();moon(198,14,7);cloud(6,23);cloud(85,20);cloud(133,23);cloud(217,21);cloud(257,20);cloud(325,23);
  // A single bank and waterline passing through all three capitals.
  for(let x=0;x<350;x+=6){
    const y=26+((x/6)*3%7);
    rect(x,y,6,14,'#172337');rect(x+1,y-2,2,2,'#172337');
    for(let i=0;i<3;i++)dot(x+1+(i%2)*3,y+2+i*3,(i+x/6)%3?'#825e4c':gold)
  }
  const shade='#915442',lit='#ffe5ab',red='#b46546',roof='#102039';
  // Westminster.
  for(let x=20;x<85;x+=6){
    rect(x,29,6,10,'#704649');rect(x,27,2,12,'#a76645');rect(x+3,31,1,4,gold);
  }
  for(const x of [24,75]){
    rect(x,24,9,15,'#875145');rect(x,21,2,6,shade);rect(x+7,21,2,6,shade);
    rect(x-1,24,11,1,gold);rect(x+2,27,2,6,gold);rect(x+5,27,2,6,gold)
  }
  rect(50,14,12,25,shade);rect(51,18,8,21,'#c58754');rect(51,19,2,20,gold);
  for(const x of [54,57,60])rect(x,26,1,11,shade);
  rect(49,14,14,10,'#74453f');rect(50,14,12,10,'#ae6f4a');
  rect(53,15,6,8,lit);rect(52,16,8,6,lit);rect(55,16,1,4,roof);rect(55,19,3,1,roof);
  for(const y of [13,24])rect(49,y,14,1,gold);
  rect(55,3,1,6,gold);
  for(let i=0;i<7;i++){const w=Math.round(i*.75);rect(55-w,6+i,2*w+2,1,'#315263');rect(55-w,6+i,w+1,1,'#5e9fb2')}
  rect(51,11,10,2,shade);for(const x of [52,55,58])rect(x,11,2,2,gold);
  // Paris, same tower as the original.
  for(const sign of [-1,1]){
    for(let y=8;y<=39;y++){
      const w=Math.round(1+12*((y-8)/31)**2);
      rect(174+sign*w,y,2,1,gold);dot(174+sign*(w-1),y,shade)
    }
    line(175,21,175+sign*7,30,'#ae6f4a');
    line(175+sign*4,32,175+sign*10,37,'#a76645',2)
  }
  rect(174,3,1,8,gold);rect(173,7,3,2,lit);
  for(const [y,w] of [[20,5],[29,9],[32,10]]){
    rect(175-w,y,2*w,2,'#894437');rect(175-w,y,2*w,1,gold)
  }
  // Three tiers with upturned eaves.
  rect(294,3,1,9,gold);rect(293,6,3,1,gold);rect(293,8,3,1,gold);
  for(const [y,w] of [[10,11],[19,14],[28,17]]){
    rect(294-w+5,y+5,2*w-9,9,'#894437');
    for(let x=294-w+7;x<294+w-6;x+=4)rect(x,y+6,2,3,gold);
    for(let i=0;i<=5;i++){
      const r=2+Math.floor((w-2)*(i/5)**1.5);
      rect(294-r,y+i,2*r+1,1,i===5?red:'#0a1626');
      rect(294-r,y+i,2,1,i===5?gold:'#375b78')
    }
    for(const side of [-1,1]){
      rect(293+side*w,y+4,3,1,red);dot(294+side*(w+1),y+3,gold)
    }
  }
  band(39,'#102134');rect(0,38,350,1,'#714d47');
  for(const x of [56,175,294])for(let i=0;i<6;i++)rect(x-10+i%2*4,40+i*2,19-i*3,1,i%2?'#966248':'#cc925b')
  for(const x of [0,8,16,326,334,342]){
    const y=18+x%9;
    rect(x,y,8,30,ink);rect(x+2,y-2,4,2,ink);
    for(let j=0;j<4;j++)rect(x+2+j%2*3,y+3+j*4,2,2,j%2?'#765249':'#cc925b')
  }
}
