export const reviewedMethods=new Set(['objective','manual','llm_reviewed']);
export function usableAssociation(row) {
  return row.matches===true&&row.override?.value!==false&&reviewedMethods.has(row.association_method)
    &&Number.isFinite(Number(row.association))&&row.association!==null&&Number(row.association)>=0&&Number(row.association)<=1
    &&(row.association_method==='objective'||Boolean(row.reviewed_at));
}
export function validateAssociationResponse(value,validIds) {
  const input=Array.isArray(value)?value:value?.associations;
  if(!Array.isArray(input))throw Error('Gemini response is not an associations array');
  const allowed=new Set(validIds),seen=new Set(),rows=[],ignored=[];
  for(const row of input) {
    if(!row||!allowed.has(row.entity_id)){ignored.push({entity_id:row?.entity_id,reason:'not an allowed match'});continue;}
    if(seen.has(row.entity_id)||typeof row.association!=='number'||!Number.isFinite(row.association)||row.association<0||row.association>1){ignored.push({entity_id:row.entity_id,reason:'duplicate or invalid association'});continue;}
    seen.add(row.entity_id);rows.push({entity_id:row.entity_id,association:row.association});
  }
  return {rows,ignored,missing:[...allowed].filter(id=>!seen.has(id))};
}
export function validateReviewedOverrides(rows,validPairs) {
  const seen=new Set();
  return rows.map(row=>{
    const key=`${row.entity_id}:${row.filter_id}`;
    if(!validPairs.has(key)||seen.has(key)||!['manual','llm_reviewed'].includes(row.method)||typeof row.association!=='number'||!Number.isFinite(row.association)||row.association<0||row.association>1||typeof row.reason!=='string'||!row.reason.trim()||!/^\d{4}-\d{2}-\d{2}/.test(row.reviewed_at||''))throw Error(`Invalid reviewed association override: ${key}`);
    seen.add(key);return row;
  });
}
export function describeFilter(filter,labels={}) {
  const d=filter.definition;
  if(d.description)return d.description;
  const scope=d.scope?.region?` within ${d.scope.region}`:d.scope?.country_id?` within country ${d.scope.country_id}`:'';
  const entity=filter.answer_kind==='country'?'countries':filter.answer_kind==='city'?'cities':'territories';
  if(d.type.startsWith('name_'))return `${entity} whose common ${d.language==='pt'?'Portuguese':'English'} name satisfies ${d.type.replaceAll('_',' ')} ${d.value??''}; ignore accents, spaces and hyphens for letter counts; multiple words means whitespace-separated words.`;
  const val=labels[d.value]||d.value;
  if(d.type==='attribute_contains')return `${entity}${scope} with ${d.attribute.replaceAll('_',' ')} = ${val}`;
  if(d.type==='attribute_boolean')return `${entity}${scope} with ${d.attribute.replaceAll('_',' ')}${d.key?'.'+d.key:''} = ${d.value}`;
  return `${entity}${scope}: ${JSON.stringify(d)}`;
}
export function associationPrompt(filter,entities,labels={}) {
  return `You estimate cognitive association for a geography game, NOT factual validity.
All entities below have ALREADY been verified as valid answers by source data.
For EACH listed entity estimate 0..1: how likely is someone to think of this entity when asked for [${describeFilter(filter,labels)}]?
This is an independent salience estimate, not a probability distribution: values need not sum to one.
Never decide whether an entity qualifies. Never add an entity, suggest a different entity, or omit a listed entity.
Return JSON only: {"associations":[{"entity_id":"...","association":0.0}]}.
Entities: ${JSON.stringify(entities.map(e=>({entity_id:e.id,name:e.names.en,portuguese_name:e.names.pt})))}`;
}
