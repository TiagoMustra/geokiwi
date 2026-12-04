function scopeOf(filter) {
  const { scope, type, value } = filter.definition;
  return { ...scope, ...(type === 'continent' ? { region: value } : {}) };
}

export function hasContext(filter) {
  const { region, country_id: country } = scopeOf(filter);
  return Boolean(region || country);
}

function familyOf(filter) {
  if (filter.family === 'geography') return 'physical-geography';
  if (filter.family === 'society') return 'politics';
  return filter.family;
}

export function compatible(a, b) {
  const x = scopeOf(a), y = scopeOf(b);
  const regional = [a, b].some(filter => filter.definition.type === 'continent');
  return a.answer_kind === b.answer_kind && a.theme_id !== b.theme_id &&
    (regional || Boolean(a.family && b.family && familyOf(a) !== familyOf(b))) &&
    ['region', 'country_id'].every(key => !x[key] || !y[key] || x[key] === y[key]) &&
    (!a.definition.language || !b.definition.language || a.definition.language === b.definition.language);
}

function territoryGeography(filter) {
  const d = filter.definition;
  return d.type === 'continent' || ['ocean_coasts', 'island'].includes(d.attribute) ||
    (d.attribute === 'geography' && ['north', 'south', 'east', 'west'].includes(d.key));
}

export function allowedShape(a, b) {
  const filters = b ? [a, b] : [a];
  if (a.answer_kind === 'territory') {
    return Boolean(b && filters.some(f => f.definition.attribute === 'administrator_iso3') && filters.some(territoryGeography));
  }
  return a.answer_kind !== 'city' || filters.some(hasContext);
}
