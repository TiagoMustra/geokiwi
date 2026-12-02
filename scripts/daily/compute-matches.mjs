import { buildMatches } from './catalog.mjs';
import { loadInputs, databaseClient, allRows, upsertBatches, writeReport, fail } from './io.mjs';
try {
  const inputs = await loadInputs();
  if (!process.argv.includes('--write')) await writeReport(inputs);
  else {
    const client = databaseClient();
    const entities = await allRows(client, 'daily_entities');
    const importedIds = new Set(inputs.filters.map(f => f.id));
    const filters = (await allRows(client, 'daily_filters')).filter(f => importedIds.has(f.id));
    const matches = buildMatches(entities, filters, inputs.manifest.mledoze.retrieved_at);
    const oldRows = (await allRows(client, 'daily_entity_filters')).filter(r => importedIds.has(r.filter_id));
    const oldMap=new Map(oldRows.map(r=>[`${r.entity_id}:${r.filter_id}`,r]));
    for(const row of matches) {
      const old=oldMap.get(`${row.entity_id}:${row.filter_id}`);
      if(row.matches&&old){row.association=old.association;row.association_method=old.association_method;row.reviewed_at=old.reviewed_at;if(old.evidence?.association)row.evidence.association=old.evidence.association;}
    }
    const nextKeys = new Set(matches.map(r => `${r.entity_id}:${r.filter_id}`));
    const stale = oldRows.filter(r => !nextKeys.has(`${r.entity_id}:${r.filter_id}`));
    if (stale.some(r => r.override != null||['manual','llm_reviewed'].includes(r.association_method))) throw Error('Uncomputable previous match has an override/reviewed association; resolve the source data before regenerating');
    // override is deliberately absent from the UPSERT payload. Preserve corrections.
    await upsertBatches(client, 'daily_entity_filters', matches, 'entity_id,filter_id');
    for (const r of stale) {
      const { error } = await client.from('daily_entity_filters').delete().eq('entity_id', r.entity_id).eq('filter_id', r.filter_id);
      if (error) throw Error(error.message);
    }
    const stored = (await allRows(client, 'daily_entity_filters')).filter(r => importedIds.has(r.filter_id));
    inputs.catalogue.entities = entities;
    await writeReport(inputs, stored, filters);
  }
} catch (error) { fail(error); }
