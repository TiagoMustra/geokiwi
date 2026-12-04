import { loadInputs, databaseClient, allRows, canonical, fail } from './io.mjs';
try {
  const { filters, allowedFilterIds } = await loadInputs();
  if (!process.argv.includes('--write')) console.log(JSON.stringify(filters, null, 2));
  else {
    const client = databaseClient();
    const existing = new Map((await allRows(client, 'daily_filters')).map(f => [f.id, f]));
    // Validate the entire plan before writing anything.
    for (const f of filters) {
      const old = existing.get(f.id);
      const changed = old && ['definition','theme_id','family','answer_kind'].some(k => canonical(old[k]) !== canonical(f[k]));
      if (changed && (old.enabled || old.frozen_at)) throw Error(`Frozen filter ${f.id}: use a new ID`);
    }
    for (const f of filters) {
      const old = existing.get(f.id);
      if (!old) {
        const { error } = await client.from('daily_filters').insert(f);
        if (error) throw Error(error.message);
      } else {
        const patch = Object.fromEntries(['definition','theme_id','family','answer_kind'].filter(k => canonical(old[k]) !== canonical(f[k])).map(k => [k,f[k]]));
        if (Object.keys(patch).length) {
          const { error } = await client.from('daily_filters').update(patch).eq('id', f.id);
          if (error) throw Error(error.message);
        }
      }
    }
    const allowed = new Set(allowedFilterIds);
    const retired = [...existing.values()].filter(f => f.enabled && !allowed.has(f.id));
    if (retired.length) {
      const { error } = await client.from('daily_filters').update({ enabled: false }).in('id', retired.map(f => f.id));
      if (error) throw Error(error.message);
    }
    console.log(`Imported ${filters.length} filters; disabled ${retired.length} outside the Daily scope.`);
  }
} catch (error) { fail(error); }
