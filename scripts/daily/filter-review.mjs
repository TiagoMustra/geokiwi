import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { describeFilter, usableAssociation } from './association.mjs';
import { effectiveMatch } from './catalog.mjs';
import { allRows, databaseClient, fail, loadInputs, root } from './io.mjs';

try {
  const { values: options } = parseArgs({ options: {
    filter: { type: 'string' }, target: { type: 'string' }, action: { type: 'string' }, write: { type: 'boolean' }, 'all-rows': { type: 'boolean' },
  } });
  if (!options.filter) throw Error('Specify --filter=<id>');
  const action = options.action || 'review';
  if (!['review', 'stage', 'approve', 'activate', 'deactivate'].includes(action)) throw Error('Unknown action');
  const snapshot = await loadInputs();
  if (action === 'activate' && !snapshot.allowedFilterIds.includes(options.filter)) {
    throw Error('This filter is outside the current Daily scope or requires editorial review');
  }
  const read = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
  const draftData = await read('data/daily/phase4/associations.json');
  const localDrafts = draftData.rows.filter(row => row.filter_id === options.filter && row.association_method === 'llm_draft');
  const client = options.target ? databaseClient(undefined, { readOnly: action === 'review' }) : null;
  if (action !== 'review') {
    if (!client || !options.write) throw Error('Mutations require --target=local|remote and --write');
    if (action === 'stage' && !localDrafts.length) throw Error('No local drafts for this filter');
    const { data, error } = await client.rpc('review_daily_filter', {
      p_filter: options.filter, p_action: action,
      p_drafts: action === 'stage' ? localDrafts.map(({ entity_id, association, evidence }) => ({ entity_id, association, evidence })) : null,
    });
    if (error) throw Error(error.message);
    console.log(JSON.stringify(data, null, 2));
  } else {
    const filter = client
      ? (await allRows(client, 'daily_filters')).find(f => f.id === options.filter)
      : snapshot.filters.find(f => f.id === options.filter);
    if (!filter) throw Error('Unknown filter: ' + options.filter);
    let entities, matches;
    if (client) {
      [entities, matches] = await Promise.all([allRows(client, 'daily_entities', 'id,names,fame'), allRows(client, 'daily_entity_filters')]);
    } else {
      const fame = new Map((await read('data/daily/phase3/fame.json')).rows.map(row => [row.entity_id, row.fame]));
      const associations = new Map(draftData.rows.filter(row => row.filter_id === filter.id).map(row => [row.entity_id, row]));
      entities = snapshot.catalogue.entities.map(entity => ({ ...entity, fame: fame.get(entity.id) ?? null }));
      matches = snapshot.matches.filter(row => row.filter_id === filter.id)
        .map(row => ({ ...row, ...associations.get(row.entity_id) }));
    }
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    const valid = matches.filter(row => row.filter_id === filter.id && effectiveMatch(row) === true)
      .map(row => ({
        id: row.entity_id, name: byId.get(row.entity_id)?.names.en, fame: byId.get(row.entity_id)?.fame,
        association: row.association == null ? null : Number(row.association), method: row.association_method,
        approved: usableAssociation(row),
      }));
    const scored = valid.filter(row => row.association !== null).sort((a, b) => b.association - a.association || a.id.localeCompare(b.id));
    const suspicious = scored.filter(row => Number.isFinite(row.fame) && Math.abs(row.fame - row.association) > 0.4)
      .sort((a, b) => Math.abs(b.fame - b.association) - Math.abs(a.fame - a.association));
    console.log(JSON.stringify({
      id: filter.id, description: describeFilter(filter), enabled: filter.enabled, valid: valid.length,
      approved: valid.filter(row => row.approved).length, drafts: valid.filter(row => row.method === 'llm_draft').length,
      missing_scores: valid.filter(row => row.association === null).map(row => row.id),
      top10: scored.slice(0, 10), bottom10: scored.slice(-10).reverse(), suspicious,
      ...(options['all-rows'] ? { ranked: scored } : {}),
    }, null, 2));
  }
} catch (error) {
  fail(error);
}
