import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { parse } from 'yaml';
import { loadInputs,root,databaseClient,allRows,fail } from './io.mjs';
import { areaAssociation } from './flags.mjs';
import { associationPrompt,validateAssociationResponse,validateReviewedOverrides,usableAssociation,describeFilter } from './association.mjs';
import { digest } from './catalog.mjs';
import { sleep } from './http.mjs';
import { fileURLToPath } from 'node:url';

try {
  try{process.loadEnvFile(fileURLToPath(new URL('../../.env.daily.remote',import.meta.url)));}catch(error){if(error.code!=='ENOENT')throw error;}
  const inputs=await loadInputs();
  const requested = new Set(process.argv.slice(2).filter(arg => arg.startsWith('--filter=')).map(arg => arg.slice(9)));
  const filters = inputs.filters.filter(filter => !requested.size || requested.has(filter.id));
  if (requested.size && filters.length !== requested.size) throw Error('Unknown ID in --filter selection');
  if (requested.size && process.argv.includes('--write')) throw Error('Stage a targeted run with daily:filter instead of --write');
  const byId=new Map(inputs.catalogue.entities.map(e=>[e.id,e]));
  const flags=JSON.parse(await readFile(new URL('data/daily/phase2/flag-measurements.json',root),'utf8'));
  const dictionary=JSON.parse(await readFile(new URL('data/daily/phase2/dictionaries.json',root),'utf8'));
  const labels=Object.fromEntries(Object.entries(dictionary).map(([id,e])=>[id,e.labels?.en?.value||id]));
  const rows=inputs.matches.filter(r=>r.matches===true),pairs=new Set(rows.map(r=>`${r.entity_id}:${r.filter_id}`));
  const objective=[],drafts=[],jobs=[],problems=[];
  const model=process.env.GEMINI_MODEL||'gemini-3.8-flash';
  const rpm=Number(process.env.GEMINI_RPM||2),dailyLimit=Number(process.env.GEMINI_DAILY_REQUEST_LIMIT||20);
  if(!Number.isFinite(rpm)||rpm<=0||!Number.isInteger(dailyLimit)||dailyLimit<1)throw Error('Invalid Gemini rate settings');
  const cacheDir=new URL('.tools/gemini/',root);await mkdir(cacheDir,{recursive:true});
  const day=new Date().toISOString().slice(0,10),usageFile=new URL(`usage-${day}.json`,cacheDir);
  let usage;try{usage=JSON.parse(await readFile(usageFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;usage={requests:0};}
  let lastCall=0;
  for(const filter of filters) {
    const matches=rows.filter(r=>r.filter_id===filter.id),entities=matches.map(r=>byId.get(r.entity_id));
    if(!matches.length)continue;
    if(filter.family==='flags') {
      for(const row of matches) {
        const measurement=flags[row.entity_id],d=filter.definition;
        const fraction=d.attribute==='flag_colors'?measurement?.colors[d.key]:measurement?.star_fraction;
        if(!Number.isFinite(fraction)){problems.push({filter_id:filter.id,entity_id:row.entity_id,reason:'No objective SVG measurement'});continue;}
        objective.push({entity_id:row.entity_id,filter_id:filter.id,association:areaAssociation(fraction),association_method:'objective',reviewed_at:null,evidence:{model:'svg-area-sqrt-v1',fraction,svg_sha256:measurement.svg_sha256,mask:measurement.mask}});
      }
      continue;
    }
    const prompt=associationPrompt(filter,entities,labels);
    const cacheKey=digest(JSON.stringify({model,prompt}));
    const job={filter_id:filter.id,entity_count:entities.length,model,cache_key:cacheKey,prompt};jobs.push(job);
    const cachedFile=new URL(`${cacheKey}.json`,cacheDir);
    let response;
    try{response=JSON.parse(await readFile(cachedFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    if(!response&&process.argv.includes('--run-llm')) {
      if(!process.env.GEMINI_API_KEY)throw Error('Missing GEMINI_API_KEY in ignored .env.daily.remote');
      for(let attempt=0;attempt<5;attempt++) {
        if(usage.requests>=dailyLimit){problems.push({filter_id:filter.id,reason:'Configured daily request limit reached; resume on another day'});break;}
        await sleep(Math.max(0,lastCall+60000/rpm-Date.now()));lastCall=Date.now();
        usage.requests++;await writeFile(usageFile,JSON.stringify(usage));
        let http;
        try{http=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.2,responseMimeType:'application/json',responseJsonSchema:{type:'object',properties:{associations:{type:'array',items:{type:'object',properties:{entity_id:{type:'string'},association:{type:'number',minimum:0,maximum:1}},required:['entity_id','association']}}},required:['associations']}}}),signal:AbortSignal.timeout(90000)});}catch(error){if(attempt===4)throw Error('Gemini network timeout after retries');await sleep(1000*2**attempt);continue;}
        if([429,500,502,503,504].includes(http.status)) {
          const retry=Number(http.headers.get('retry-after'));
          if(attempt===4)throw Error(`Gemini HTTP ${http.status} after retries`);
          await sleep(Math.max(Number.isFinite(retry)?retry*1000:0,1000*2**attempt));continue;
        }
        if(!http.ok)throw Error(`Gemini HTTP ${http.status}; inspect account/model availability without exposing API keys`);
        const payload=await http.json();
        const content=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
        if(!content)throw Error('Gemini returned no JSON content');
        response=JSON.parse(content);
        const check=validateAssociationResponse(response,entities.map(e=>e.id));
        if(!check.missing.length&&!check.ignored.length)await writeFile(cachedFile,JSON.stringify(response));
        break;
      }
    }
    if (!response && requested.has(filter.id) && !process.argv.includes('--run-llm')) {
      problems.push({filter_id:filter.id,reason:'No cached response'});
    }
    if(response) {
      const validated=validateAssociationResponse(response,entities.map(e=>e.id));
      drafts.push(...validated.rows.map(r=>({...r,filter_id:filter.id,association_method:'llm_draft',reviewed_at:null,evidence:{model,cache_key:cacheKey}})));
      if(validated.missing.length||validated.ignored.length)problems.push({filter_id:filter.id,...validated});
    }
  }
  const reviewed=parse(await readFile(new URL('data/curated/association-overrides.yaml',root),'utf8')).overrides;
  const overrides=validateReviewedOverrides(reviewed,pairs).filter(row => !requested.size || requested.has(row.filter_id));
  const combined=new Map([...objective,...drafts].map(r=>[`${r.entity_id}:${r.filter_id}`,r]));
  for(const row of overrides)combined.set(`${row.entity_id}:${row.filter_id}`,{entity_id:row.entity_id,filter_id:row.filter_id,association:row.association,association_method:row.method,reviewed_at:row.reviewed_at,evidence:{reason:row.reason}});
  let result=[...combined.values()];
  const output=new URL('data/daily/phase4/',root);await mkdir(output,{recursive:true});
  let savedProblems = problems, savedJobs = jobs;
  if (requested.size) {
    const readOptional = async (filename, fallback) => {
      try { return JSON.parse(await readFile(new URL(filename,output),'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw error; return fallback; }
    };
    const previous = await readOptional('associations.json', {rows:[],problems:[]});
    const previousJobs = await readOptional('prompts.json', []);
    // Preserve scores from every other filter and any rows omitted by a partial response.
    const merged = new Map(previous.rows.map(row => [`${row.entity_id}:${row.filter_id}`,row]));
    for (const row of result) {
      const pair = `${row.entity_id}:${row.filter_id}`;
      if (row.association_method === 'llm_draft' && ['manual','llm_reviewed','objective'].includes(merged.get(pair)?.association_method)) continue;
      merged.set(pair,row);
    }
    result = [...merged.values()];
    savedProblems = [...previous.problems.filter(row => !requested.has(row.filter_id)),...problems];
    savedJobs = [...previousJobs.filter(row => !requested.has(row.filter_id)),...jobs];
  }
  await writeFile(new URL('associations.json',output),JSON.stringify({rows:result,problems:savedProblems}));
  await writeFile(new URL('prompts.json',output),JSON.stringify(savedJobs,null,2));
  if(process.argv.includes('--write')) {
    const client=databaseClient();
    const stored=new Map((await allRows(client,'daily_entity_filters')).map(r=>[`${r.entity_id}:${r.filter_id}`,r]));
    // Validate all targets first; never let LLM output create a validity row.
    for(const row of result){const old=stored.get(`${row.entity_id}:${row.filter_id}`);if(!old?.matches||old.override?.value===false)throw Error(`Association target is not currently valid: ${row.entity_id}:${row.filter_id}`);}
    for(const row of result) {
      const old=stored.get(`${row.entity_id}:${row.filter_id}`);
      if(['manual','llm_reviewed'].includes(old.association_method)&&!overrides.some(r=>r.entity_id===row.entity_id&&r.filter_id===row.filter_id))continue;
      const {error}=await client.from('daily_entity_filters').update({association:row.association,association_method:row.association_method,reviewed_at:row.reviewed_at,evidence:{...old.evidence,association:row.evidence}}).eq('entity_id',row.entity_id).eq('filter_id',row.filter_id);
      if(error)throw Error(error.message);
    }
  }
  console.log(JSON.stringify({objective:objective.length,llm_drafts:drafts.length,reviewed:overrides.length,prepared_filter_requests:jobs.length,eligible:result.filter(r=>usableAssociation({...r,matches:true})).length,problems:problems.length},null,2));
}catch(error){fail(error);}
