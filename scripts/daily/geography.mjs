// Actual polygon/line intersections. Never substitutes a country centroid.
export function polygonRings(geometry) {
  if(geometry?.type==='Polygon')return [geometry.coordinates[0]];
  if(geometry?.type==='MultiPolygon')return geometry.coordinates.map(p=>p[0]);
  return [];
}
function crosses(a,b,line,axis) {
  let av=a[axis],bv=b[axis];
  if(axis===0) {
    if(bv-av>180)bv-=360;
    if(av-bv>180)bv+=360;
    return [line-360,line,line+360].some(x=>x>=Math.min(av,bv)&&x<=Math.max(av,bv));
  }
  return line>=Math.min(av,bv)&&line<=Math.max(av,bv);
}
export function geometryFacts(geometry) {
  const rings=polygonRings(geometry);
  if(!rings.length)return null;
  const points=rings.flat();
  const intersects=(line,axis)=>rings.some(r=>r.some((p,i)=>i>0&&crosses(r[i-1],p,line,axis)));
  return {
    north:points.some(p=>p[1]>0),south:points.some(p=>p[1]<0),
    east:points.some(p=>p[0]>0&&p[0]<180),west:points.some(p=>p[0]<0&&p[0]>-180),
    equator:intersects(0,1),tropic_cancer:intersects(23.436,1),
    tropic_capricorn:intersects(-23.436,1),prime_meridian:intersects(0,0),
  };
}
export function coastlineIndex(features) {
  const bins=new Map();
  for(const f of features)for(const line of f.geometry.type==='MultiLineString'?f.geometry.coordinates:[f.geometry.coordinates])for(let i=1;i<line.length;i++) {
    const a=line[i-1],b=line[i];
    for(let bin=Math.floor(Math.min(a[1],b[1]));bin<=Math.floor(Math.max(a[1],b[1]));bin++){
      if(!bins.has(bin))bins.set(bin,[]);bins.get(bin).push([a,b]);
    }
  }
  return bins;
}
export function coastalDistanceKm(point,index) {
  const [lng,lat]=point,cos=Math.cos(lat*Math.PI/180);
  const delta=x=>((x-lng+540)%360)-180;
  let best=Infinity;
  for(let bin=Math.floor(lat)-1;bin<=Math.floor(lat)+1;bin++)for(const [a,b] of index.get(bin)||[]) {
    const ax=delta(a[0])*cos,ay=a[1]-lat,bx=delta(b[0])*cos,by=b[1]-lat;
    if(Math.abs(ax)>2&&Math.abs(bx)>2)continue;
    if(Math.abs(bx-ax)>180)continue;
    const dx=bx-ax,dy=by-ay;
    const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
    best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy)*111.195);
  }
  return Number.isFinite(best)?best:null;
}
