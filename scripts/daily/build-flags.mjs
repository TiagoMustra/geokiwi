import { readFile,writeFile } from 'node:fs/promises';
import { parse,stringify } from 'yaml';
import { root } from './io.mjs';
import { flagMeasurements } from './flags.mjs';
import { digest } from './catalog.mjs';
const file=new URL('data/daily/phase2/catalogue.json',root);
const compiled=JSON.parse(await readFile(file,'utf8'));
const masks=parse(await readFile(new URL('data/curated/flag-symbols.yaml',root),'utf8'));
const measured={};
for(const entity of compiled.catalogue.entities.filter(e=>['country','territory'].includes(e.kind))) {
  const iso3=entity.codes.iso3||entity.codes.local_iso3;
  const url=entity.attributes.flag_url.value;
  if(!/^\/flags\/[a-z]{2}\.svg$/.test(url))throw Error(`Unexpected flag path for ${entity.id}`);
  const svg=await readFile(new URL(`public${url}`,root),'utf8');
  const result=flagMeasurements(svg,masks.regions[iso3]);
  if(masks.regions[iso3]&&result.star_fraction<=0)throw Error(`Empty curated star mask: ${iso3}`);
  measured[entity.id]=result;
  entity.attributes.flag_colors={value:result.colors,status:'svg_raster_measurement'};
  entity.attributes.flag_symbols={value:result.star_fraction!==null?{star:true}:{},status:'partial_positive_set_unknown_elsewhere'};
  entity.provenance.attributes.flag_colors={source:url,sha256:result.svg_sha256,definition:'HSV shade groups; neutral/other retained outside the named colors. Presence filters explicitly require at least 0.1% area.'};
  entity.provenance.attributes.flag_symbols={source:'data/curated/flag-symbols.yaml',sha256:result.svg_sha256};
}
compiled.inputs['data/curated/flag-symbols.yaml']=digest(await readFile(new URL('data/curated/flag-symbols.yaml',root)));
await writeFile(file,JSON.stringify(compiled));
await writeFile(new URL('data/daily/phase2/flag-measurements.json',root),JSON.stringify(measured));
const filters=['red','white','blue','green','yellow','black'].map(color=>({id:`flag-color-${color}-area-001`,theme_id:'flag-colors',family:'flags',answer_kind:'country',enabled:false,definition:{type:'attribute_number',attribute:'flag_colors',key:color,min:0.001,description:`Countries whose supplied national flag SVG has ${color} covering at least 0.1% of the flag area, including symbols.`}}));
filters.push({id:'flag-star-reviewed-masks',theme_id:'flag-symbols',family:'flags',answer_kind:'country',enabled:false,definition:{type:'attribute_boolean',attribute:'flag_symbols',key:'star',value:true,description:'Countries with a star, including in coats of arms; positive coverage only for explicitly annotated SVG masks, other countries unknown.'}});
await writeFile(new URL('filters/flags.yaml',root),stringify({schema_version:1,themes:{'flag-colors':{min_answers:15},'flag-symbols':{min_answers:15}},filters}));
console.log(JSON.stringify({flags:Object.keys(measured).length,star_masks:Object.keys(masks.regions).length,croatia:measured['191'].star_fraction}));
