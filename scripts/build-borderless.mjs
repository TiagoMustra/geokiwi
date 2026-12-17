// node scripts/build-borderless.mjs [directory containing ne_10m_*.geojson]
// Source: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
import { readFile, writeFile } from 'node:fs/promises';
import { geoBounds, geoDistance } from 'd3';
import { cleanCountryGeometry } from '../src/lib/geometry.js';

const levels = Array.from({length: 5}, () => new Map());

// Douglas-Peucker simplification in lon/lat degrees, keeping the endpoints.
function simplify(points, tolerance) {
  const keep = [points[0]];
  function visit(i, j) {
    const [x,y] = points[i], dx = points[j][0]-x, dy = points[j][1]-y;
    let max = tolerance ** 2, index;
    for (let k=i+1; k<j; k++) {
      const px=points[k][0]-x, py=points[k][1]-y;
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy || 1)));
      const error=(px-dx*t)**2+(py-dy*t)**2;
      if (error>max) { index=k; max=error; }
    }
    if (index) { visit(i,index); visit(index,j); }
    else keep.push(points[j]);
  }
  visit(0, points.length-1);
  return keep.map(point=>point.slice(0,2).map(n=>Math.round(n*1000)/1000));
}

function add(level, kind, coordinates) {
  const [x,y] = kind === 'lakes' ? coordinates[0][0] : coordinates[0];
  const key = [kind,Math.floor(x/5),Math.floor(y/5)].join(':');
  if (!levels[level].has(key)) levels[level].set(key, {kind, geometry:{
    type:kind==='lakes'?'MultiPolygon':'MultiLineString',coordinates:[]
  }});
  levels[level].get(key).geometry.coordinates.push(coordinates);
}

for (const name of ['lakes','rivers_lake_centerlines','roads']) {
  const filename = 'ne_10m_'+name+'.geojson';
  const data = process.argv[2] ? await readFile(process.argv[2]+'/'+filename,'utf8') :
    await (await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'+filename)).text();
  for (const {geometry,properties:p} of JSON.parse(data).features) {
    const parts = geometry.type.startsWith('Multi') ? geometry.coordinates : [geometry.coordinates];
    if (name==='lakes') {
      const cleaned = cleanCountryGeometry({geometry:{type:'MultiPolygon',coordinates:parts.map(poly=>poly.map(ring=>simplify(ring,.006)))}});
      for (const polygon of cleaned.geometry.coordinates) add(p.min_zoom<=3?0:p.min_zoom<=5?1:2,'lakes',polygon);
    } else if (p.featurecla==='River' || p.featurecla==='Road') {
      const road=name==='roads';
      const level=road ? (p.min_zoom<=5?3:4) : (p.min_zoom<=3?1:2);
      for (const line of parts) if (line.length>1) add(level,road?'roads':'rivers',simplify(line,road ? .009 : .006));
    }
  }
}

for (const [level,groups] of levels.entries()) {
  const cells = Array.from(groups.values(), ({kind,geometry})=>{
    const [[west,south],[east,north]] = geoBounds(geometry);
    const center=[(west+east)/2,(south+north)/2];
    const radius=west>east?Math.PI:Math.max(...[south,north].map(lat=>geoDistance(center,[west,lat])));
    return {kind,center,radius,geometry};
  });
  await writeFile(new URL('../public/maps/borderless-'+level+'.json',import.meta.url),JSON.stringify(cells));
}
