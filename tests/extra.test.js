import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geoArea, geoPath, geoMercator, geoAlbersUsa, zoomIdentity } from 'd3';
import { capitalDistance, capitalPoints, scoreCapitalGuess, migrateCapitalGame, readCapitalRecord, readExtraRecord, saveExtraRecord, extraScope, extraQueueIds, readExtra, writeExtra } from '../src/lib/extra-game.js';
import { createGame, gameReducer, saveScore, readScores } from '../src/lib/game.js';
import { checkpoint, emptyActivity, restoreGame, readActivity, writeActivity, saveKey } from '../src/lib/activity.js';
import { toggleRegion, regionIncludes, validRegion } from '../src/lib/regions.js';
import { createFlatProjection, flatClickCoordinate } from '../src/lib/map.js';
const countries=JSON.parse(readFileSync(new URL('../src/data/countries.json',import.meta.url)));
const flags=JSON.parse(readFileSync(new URL('../src/data/flag-svgs.json',import.meta.url)));
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
test('all 308 municipalities and 50 states have unique, finite clickable geometry',()=>{
  for (const [kind,count] of [['municipios',308],['estados',50]]) {
    const features=JSON.parse(readFileSync(new URL(`../public/maps/${kind}.json`,import.meta.url))).features;
    assert.equal(features.length,count);assert.equal(new Set(features.map(f=>f.id)).size,count);
    const groups=kind==='municipios'?['continente','acores','madeira']:['all'];
    for(const group of groups){const list=group==='all'?features:features.filter(f=>f.properties.group===group);assert.ok(list.length);
      const fc={type:'FeatureCollection',features:list};const projection=kind==='estados'?geoAlbersUsa().fitExtent([[0,0],[1000,600]],fc):geoMercator().fitExtent([[0,0],[1000,600]],fc);const path=geoPath(projection);
      for(const f of list){assert.ok(f.properties.name);assert.ok(geoArea(f)>0&&geoArea(f)<Math.PI*2,f.properties.name);let d=path(f);assert.ok(d&&!/NaN|Infinity/.test(d),f.properties.name);}
    }
  }
});
test('flags used in questions are embedded in the bundle',()=>{for(const c of countries){assert.ok(flags[c.iso2]?.includes('<svg'),c.nome_pt);}});
test('multiple continents form a stable union with separate saved games and scores',()=>{
  let region=toggleRegion('mundo','europa');region=toggleRegion(region,'africa');assert.equal(region,'africa+europa');assert.equal(validRegion(region),true);assert.equal(regionIncludes(region,'asia'),false);
  const pool=countries.filter(c=>c.isCountry&&regionIncludes(region,c.continente));let game=createGame({mode:1,region,includeTerritories:false,pool});game=gameReducer(game,{type:'ANSWER',value:game.queue[0].id});const a=checkpoint(emptyActivity(),game), mem=storage();writeActivity(a,mem);assert.equal(readActivity(countries,mem).saves[saveKey(1,region,false)].queue.length,pool.length);assert.equal(restoreGame(a.saves[saveKey(1,region,false)],countries).score,100);
  saveScore({},game,mem);assert.equal(Object.values(readScores(mem))[0],100);
  assert.equal(toggleRegion(toggleRegion(region,'africa'),'europa'),'mundo');
});
test('retry games persist only the mistaken destinations without affecting full-run records',()=>{
  const pool=countries.filter(c=>c.isCountry&&c.continente==='europa').slice(0,3);const game=createGame({mode:2,region:'europa',includeTerritories:false,pool,practice:true});const saved=checkpoint(emptyActivity(),game).saves[saveKey(2,'europa',false)];const restored=restoreGame(saved,countries);assert.equal(restored.practice,true);assert.equal(restored.queue.length,3);
});
test('capital distances and points behave geographically',()=>{
  assert.ok(capitalDistance([0,0],[0,0])<.001);assert.equal(capitalPoints(0),100);assert.ok(Math.abs(capitalDistance([0,0],[1,0])-111.2)<1);assert.ok(capitalPoints(100)>capitalPoints(1000));assert.ok(capitalPoints(1000)>capitalPoints(10000));assert.equal(capitalPoints(0,false),25);assert.equal(scoreCapitalGuess(3,'040','756').points,25);assert.equal(scoreCapitalGuess(3,'756','756').points,99);assert.equal(scoreCapitalGuess(3,null,'756').points,99);assert.equal(scoreCapitalGuess(6,null,'756').points,25);
  const mem=storage();writeExtra('capitais','europa:paises',{queue:['1'],answers:[]},mem);assert.equal(readExtra('capitais','europa:paises',mem).queue[0],'1');assert.equal(readExtra('capitais','europa:territorios',mem),null);
});
test('capital map click inverts pan and zoom including repeated worlds',()=>{
  const p=createFlatProjection(1100,590);const t=zoomIdentity.translate(65,-20).scale(2);const period=2*Math.PI*p.scale();const source=[-9.14,38.72];const point=p(source);for(const offset of [-2,-1,0,1,2]){const result=flatClickCoordinate(t.apply([point[0]+period*offset,point[1]]),t,p);assert.ok(Math.abs(result[0]-source[0])<1e-8);assert.ok(Math.abs(result[1]-source[1])<1e-8);}
});

test('legacy capital saves preserve their order and migrate earlier points to the new scale',()=>{
  const country={id:'756',coordenadas_capital:[7.447,46.948]};
  const old={queue:['756'],answers:[{id:'756',guess:[7.447,46.948],points:5000,correct:true}],index:0,score:5000};
  const migrated=migrateCapitalGame(old,[country],[]);
  assert.deepEqual(migrated.queue,old.queue);assert.equal(migrated.answers[0].points,100);assert.equal(migrated.score,100);assert.equal(migrated.scoringVersion,2);
  assert.strictEqual(migrateCapitalGame(migrated,[country],[]),migrated);
});

test('district boundaries are a finite multi-line overlay, separate from municipality selection',()=>{
 const boundaries=JSON.parse(readFileSync(new URL('../public/maps/distritos.json',import.meta.url)));
 assert.equal(boundaries.geometry.type,'MultiLineString');assert.ok(boundaries.geometry.coordinates.length>18);
 const coordinates=boundaries.geometry.coordinates.flat();assert.ok(coordinates.length>10000);
 assert.ok(coordinates.every(([x,y])=>x>=-10&&x<=-6&&y>=36&&y<=43));
});

test('capital records remain visible after green answer colors are removed',()=>{
 const mem=storage(),scope='europa:paises';
 saveExtraRecord('capitais',`${scope}:normal:v2`,300,mem);
 saveExtraRecord('capitais',`${scope}:dificil:v2`,250,mem);
 saveExtraRecord('capitais',`${scope}:sem-verde:v2`,400,mem);
 assert.equal(readCapitalRecord(scope,mem),400);
});

test('municipality practice uses one valid target and saves separately from the full run',()=>{
 const features=JSON.parse(readFileSync(new URL('../public/maps/municipios.json',import.meta.url))).features;
 const index=JSON.parse(readFileSync(new URL('../src/data/municipios-index.json',import.meta.url)));
 assert.equal(index.length,308);assert.equal(new Set(index.map(x=>x.id)).size,308);
 const lagoas=index.filter(x=>x.label.startsWith('Lagoa ('));assert.equal(lagoas.length,2);assert.notEqual(lagoas[0].id,lagoas[1].id);
 assert.equal(extraQueueIds('municipios',features).length,308);assert.deepEqual(extraQueueIds('municipios',features,'08'),features.filter(f=>String(f.id).startsWith('08')).map(f=>String(f.id)));assert.deepEqual(extraQueueIds('municipios',features,'9999'),[]);
 const full=extraScope('municipios','mundo'),single=extraScope('municipios','mundo',false,'08');assert.notEqual(full,single);
 const mem=storage();writeExtra('municipios',full,{queue:['0101'],answers:[]},mem);writeExtra('municipios',single,{queue:['0806'],answers:[]},mem);
 assert.equal(readExtra('municipios',full,mem).queue[0],'0101');assert.equal(readExtra('municipios',single,mem).queue[0],'0806');
});

test('municipality typing has separate saves and records for the same district selection', () => {
  const selection = ['13', '11'];
  const mapScope = extraScope('municipios', 'mundo', false, selection);
  const typedScope = extraScope('municipios', 'mundo', false, selection, true);
  assert.notEqual(typedScope, mapScope);
  assert.equal(typedScope, extraScope('municipios', 'mundo', false, [...selection].reverse(), true));
  const memory = storage();
  writeExtra('municipios', typedScope, { queue: ['1101'], answers: [] }, memory);
  saveExtraRecord('municipios', typedScope, 100, memory);
  assert.equal(readExtra('municipios', mapScope, memory), null);
  assert.equal(readExtraRecord('municipios', mapScope, memory), 0);
});

test('US state typing saves and records independently of the map game', () => {
  const mapScope = extraScope('estados');
  const typedScope = extraScope('estados', 'mundo', false, null, true);
  assert.notEqual(typedScope, mapScope);
  const memory = storage();
  writeExtra('estados', typedScope, { queue: ['02'], answers: [] }, memory);
  saveExtraRecord('estados', typedScope, 100, memory);
  assert.equal(readExtra('estados', mapScope, memory), null);
  assert.equal(readExtraRecord('estados', mapScope, memory), 0);
});

test('each mainland district selects all and only its own municipalities',()=>{
 const fs=JSON.parse(readFileSync(new URL('../public/maps/municipios.json',import.meta.url))).features;
 for(let n=1;n<=18;n++){
  const id=String(n).padStart(2,'0');const selected=extraQueueIds('municipios',fs,id);
  assert.ok(selected.length>0,id);assert.ok(selected.every(item=>item.startsWith(id)));
  assert.equal(selected.length,fs.filter(item=>String(item.id).startsWith(id)).length);
 }
 assert.notEqual(extraScope('municipios','mundo',false,'11'),extraScope('municipios','mundo',false,'13'));
});

test('district combinations use their union and can resume in either selection order', () => {
  const features = JSON.parse(readFileSync(new URL('../public/maps/municipios.json', import.meta.url))).features;
  const selection = ['13', '11'];
  const expected = features.filter(feature => selection.includes(feature.id.slice(0, 2))).map(feature => feature.id);
  assert.deepEqual(extraQueueIds('municipios', features, selection), expected);
  const scope = extraScope('municipios', 'mundo', false, selection);
  const reordered = extraScope('municipios', 'mundo', false, ['11', '13', '13']);
  const oneDistrict = extraScope('municipios', 'mundo', false, ['11']);
  assert.equal(scope, reordered);
  assert.equal(oneDistrict, 'mundo:distrito:11');
  assert.notEqual(scope, oneDistrict);

  const memory = storage();
  const save = { queue: expected, answers: [] };
  writeExtra('municipios', scope, save, memory);
  assert.deepEqual(readExtra('municipios', reordered, memory), save);
  assert.equal(readExtra('municipios', oneDistrict, memory), null);
});

test('selecting all mainland districts excludes the islands from the district run', () => {
  const features = JSON.parse(readFileSync(new URL('../public/maps/municipios.json', import.meta.url))).features;
  const selection = Array.from({ length: 18 }, (_, index) => String(index + 1).padStart(2, '0'));
  const mainland = features.filter(feature => feature.properties.group === 'continente').map(feature => feature.id);
  assert.deepEqual(extraQueueIds('municipios', features, selection), mainland);
  assert.equal(extraQueueIds('municipios', features).length, 308);
  assert.notEqual(extraScope('municipios', 'mundo', false, selection), 'mundo');
});

test('the Azores and Madeira use the same municipality selection on the menu and in the game', () => {
  const features = JSON.parse(readFileSync(new URL('../public/maps/municipios.json', import.meta.url))).features;
  const index = JSON.parse(readFileSync(new URL('../src/data/municipios-index.json', import.meta.url)));
  const azores = features.filter(feature => feature.properties.group === 'acores').map(feature => feature.id);
  const madeira = features.filter(feature => feature.properties.group === 'madeira').map(feature => feature.id);
  assert.equal(azores.length, 19);
  assert.equal(madeira.length, 11);
  assert.deepEqual(extraQueueIds('municipios', features, ['acores']), azores);
  assert.deepEqual(extraQueueIds('municipios', features, ['madeira']), madeira);
  assert.ok(madeira.some(id => id.startsWith('32')));

  const selection = ['08', 'acores', 'madeira'];
  const expected = [...features.filter(feature => feature.id.startsWith('08')).map(feature => feature.id), ...azores, ...madeira].sort();
  assert.deepEqual(extraQueueIds('municipios', features, selection).sort(), expected);
  assert.deepEqual(extraQueueIds('municipios', index, selection).sort(), expected);
  assert.equal(extraScope('municipios', 'mundo', false, selection),
    extraScope('municipios', 'mundo', false, [...selection].reverse()));
  assert.equal(extraScope('municipios', 'mundo', false, ['08']), 'mundo:distrito:08');
});
