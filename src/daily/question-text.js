const regions = {
  africa: ['África', 'Africa'], asia: ['Ásia', 'Asia'], europa: ['Europa', 'Europe'],
  americas: ['as Américas', 'the Americas'], oceania: ['Oceania', 'Oceania'],
};
const geography = {
  north: ['Hemisfério Norte', 'Northern Hemisphere'], south: ['Hemisfério Sul', 'Southern Hemisphere'],
  east: ['Hemisfério Oriental', 'Eastern Hemisphere'], west: ['Hemisfério Ocidental', 'Western Hemisphere'],
  equator: ['Equador', 'Equator'], tropic_cancer: ['Trópico de Câncer', 'Tropic of Cancer'],
  tropic_capricorn: ['Trópico de Capricórnio', 'Tropic of Capricorn'], prime_meridian: ['meridiano de Greenwich', 'prime meridian'],
};
const organisations = {
  cplp: ['da CPLP', 'of the CPLP'], commonwealth: ['da Commonwealth', 'of the Commonwealth'], nato: ['da NATO', 'of NATO'],
  eu: ['da União Europeia', 'of the EU'], schengen: ['do Espaço Schengen', 'of the Schengen Area'],
  g20: ['do G20', 'of the G20'], opec: ['da OPEP', 'of OPEC'], brics: ['dos BRICS', 'of BRICS'],
  'arab-league': ['da Liga Árabe', 'of the Arab League'], 'antarctic-treaty': ['do Tratado da Antártida', 'to the Antarctic Treaty'],
};
const countries = { PRT: ['Portugal', 'Portugal'], ESP: ['Espanha', 'Spain'], GBR: ['Reino Unido', 'the UK'], FRA: ['França', 'France'],
  USA: ['EUA', 'the US'], NLD: ['Países Baixos', 'the Netherlands'], DNK: ['Dinamarca', 'Denmark'],
  NZL: ['Nova Zelândia', 'New Zealand'], AUS: ['Austrália', 'Australia'] };
const colours = { red: 'vermelho', white: 'branco', blue: 'azul', green: 'verde', yellow: 'amarelo', black: 'preto' };
const symbolNames = {
  star: ['uma estrela', 'a star'], sun: ['um sol', 'a sun'], crescent: ['uma lua crescente', 'a crescent'],
  cross: ['uma cruz', 'a cross'], animal: ['um animal', 'an animal'], weapon: ['uma arma', 'a weapon'],
  coat_of_arms: ['um brasão', 'a coat of arms'], horizontal_stripes: ['listas horizontais', 'horizontal stripes'],
  vertical_stripes: ['listas verticais', 'vertical stripes'],
};

function compact(value, locale) {
  for (const [threshold, unit] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) {
    if (Math.abs(value) >= threshold) return (value / threshold).toLocaleString(locale, { maximumFractionDigits: 3 }) + unit;
  }
  return value.toLocaleString(locale);
}

export function dailyQuestionText(question, locale) {
  const en = locale === 'en';
  const t = (pt, eng) => en ? eng : pt;
  const local = values => values?.[en ? 1 : 0];
  const label = names => names?.[locale] || names?.en || names?.pt;
  const criteria = question.criteria || [];
  const capital = criteria.some(({ definition: d }) => d.scope?.capital_only || ['capital_of', 'capital_country_ids'].includes(d.attribute));
  const kind = capital ? 'capital' : question.answer_kind;
  const noun = ({ capital: t('Capital', 'Capital'), city: t('Cidade', 'City'), territory: t('Território', 'Territory') })[kind] || t('País', 'Country');
  const join = t(' e ', ' and ');
  const number = value => compact(value, locale);
  const bounds = (d, unit = '') => {
    const min = d.min === undefined ? null : number(d.min);
    const max = d.max === undefined ? null : number(d.max);
    if (min === max && min !== null && d.min_inclusive !== false && d.max_inclusive !== false) return min + unit;
    if (min !== null && max !== null) return t(`${min}–${max}`, `${min}–${max}`) + unit;
    if (min !== null) return (d.min_inclusive === false ? t('mais de ', 'over ') : t('pelo menos ', 'at least ')) + min + unit;
    if (max !== null) return (d.max_inclusive === false ? t('menos de ', 'under ') : t('até ', 'up to ')) + max + unit;
    return '';
  };

  function condition({ definition: d, value_label }, legacyNegative) {
    const value = label(value_label) || local(countries[d.value]) || d.value;
    const language = d.language === 'pt' ? t('português', 'Portuguese') : t('inglês', 'English');
    const name = t(`com nome em ${language}`, `with a ${language} name`);
    const negative = d.value === false;
    if (legacyNegative && d.attribute === 'geography') {
      const zone = local(geography[d.key]);
      return d.key === 'north' || d.key === 'south' || d.key === 'east' || d.key === 'west'
        ? t(`sem território no ${zone}`, `with no territory in the ${zone}`)
        : t(`que não toca o ${zone}`, `that doesn't touch the ${zone}`);
    }
    if (legacyNegative) return t(`fora do critério «${condition({ definition: d, value_label }, false)}»`,
      `outside the criterion “${condition({ definition: d, value_label }, false)}”`);
    switch (d.type) {
      case 'continent': return '';
      case 'name_length': return t(`${name} de ${d.value} letras`, `${name} of ${d.value} letters`);
      case 'name_length_min': return t(`${name} de ${d.value}+ letras`, `${name} of ${d.value}+ letters`);
      case 'name_multiple_words': return t(`${name} de várias palavras`, `${name} of multiple words`);
      case 'name_starts_with': return t(`${name} começado por ${d.value.toUpperCase()}`, `${name} starting with ${d.value.toUpperCase()}`);
      case 'name_ends_with': return t(`${name} terminado em ${d.value.toUpperCase()}`, `${name} ending in ${d.value.toUpperCase()}`);
      case 'name_contains': return t(`${name} que contém ${d.value.toUpperCase()}`, `${name} containing ${d.value.toUpperCase()}`);
      case 'landlocked': return d.value ? t('sem litoral', 'with no coastline') : t('com litoral', 'with a coastline');
      case 'border_neighbor': return t(`com fronteira terrestre com ${value}`, `that shares a land border with ${value}`);
      case 'border_count':
        if (d.max === 0) return t('sem fronteiras terrestres com outros países', 'with no land borders with other countries');
        if (d.min === 1 && d.max === 1) return t('com um vizinho por terra', 'with one land neighbour');
        return t(`com ${d.min === 5 && d.max === undefined ? '5+' : bounds(d)} vizinhos por terra`, `with ${d.min === 5 && d.max === undefined ? '5+' : bounds(d)} land neighbours`);
      case 'area_km2': return t(`com área ${bounds(d, ' km²')}`, `with an area of ${bounds(d, ' km²')}`);
    }
    switch (d.attribute) {
      case 'capital_of':
      case 'capital_country_ids':
      case 'country_ids': return '';
      case 'population': {
        const count = bounds(d);
        return t(`com ${count}${/[MB]$/u.test(count) ? ' de' : ''} habitantes`, `with ${count} people`);
      }
      case 'altitude_m': return t(`a ${bounds(d, ' m de altitude')}`, `at ${bounds(d, ' m elevation')}`);
      case 'average_elevation_m': return t(`com altitude média ${bounds(d, ' m')}`, `with an average elevation of ${bounds(d, ' m')}`);
      case 'urban_percent': return t(`com população urbana ${bounds(d, '%')}`, `with an urban population of ${bounds(d, '%')}`);
      case 'life_expectancy_years': return t(`com esperança de vida ${bounds(d, ' anos')}`, `with a life expectancy of ${bounds(d, ' years')}`);
      case 'gdp_per_capita_usd': return t(`com PIB per capita ${bounds(d, ' USD')}`, `with GDP per capita of ${bounds(d, ' USD')}`);
      case 'hdi': return t(`com IDH ${bounds(d)}`, `with an HDI of ${bounds(d)}`);
      case 'density_rank': return d.key === 'top' ? t('entre os 20 mais densamente povoados', 'among the 20 most densely populated') : t('entre os 20 menos densamente povoados', 'among the 20 least densely populated');
      case 'organisations':
        if (d.value === 'former-ussr') return t('da antiga URSS', 'of the former USSR');
        if (d.value === 'antarctic-treaty') return t('signatário do Tratado da Antártida', 'party to the Antarctic Treaty');
        return t('membro ', 'member ') + (local(organisations[d.value]) || value);
      case 'former_colonies': return t(`ex-colónia de ${local(countries[d.key]) || d.key}`, `formerly colonised by ${local(countries[d.key]) || d.key}`);
      case 'official_languages': return t(`com ${value} como língua oficial`, `with ${value} as an official language`);
      case 'english_not_official': return t('onde o inglês não é língua oficial', 'where English is not an official language');
      case 'currency_qids': return t(`que usa ${value}`, `that uses ${value}`);
      case 'currency_groups': return t('que usa o franco CFA', 'that uses the CFA franc');
      case 'driving_side': return d.value === 'left' ? t('onde se conduz à esquerda', 'where people drive on the left') : t('onde se conduz à direita', 'where people drive on the right');
      case 'renamed': return t('que mudou de nome', 'that changed its name');
      case 'enclave': return t('inteiramente rodeado por outro país', 'entirely surrounded by another country');
      case 'exclave': return t('com um exclave', 'with an exclave');
      case 'geography': {
        const zone = local(geography[d.key]) || d.key;
        return ['north', 'south', 'east', 'west'].includes(d.key)
          ? t(`com território no ${zone}`, `with territory in the ${zone}`)
          : t(`atravessado pelo ${zone}`, `that touches the ${zone}`);
      }
      case 'coastal': return t('a 20 km ou menos da costa', 'within 20 km of the coast');
      case 'largest_city': return negative ? t('que não é a maior cidade do país', 'that isn’t its country’s largest city') : t('que é a maior cidade do país', 'that is its country’s largest city');
      case 'flag_colors': return t(`com ${colours[d.key] || d.key} na bandeira`, `with ${d.key} on its flag`);
      case 'flag_color_count': return t(`com ${bounds(d)} cores na bandeira`, `with ${bounds(d)} colours on its flag`);
      case 'flag_symbols': return t(`com ${local(symbolNames[d.key]) || d.key} na bandeira`, `with ${local(symbolNames[d.key]) || d.key} on its flag`);
      case 'administrator_iso3':
        if (d.value === 'NLD') return t('do Reino dos Países Baixos', 'in the Kingdom of the Netherlands');
        if (d.value === 'DNK') return t('do Reino da Dinamarca', 'in the Kingdom of Denmark');
        return t(`administrado por ${value}`, `administered by ${value}`);
      case 'island':
      case 'island_country': return t('insular', 'on an island or archipelago');
      case 'ocean_coasts': return t(d.prompt_pt, d.prompt_en);
      case 'government_type': return d.value === 'monarchy' ? t('com uma monarquia', 'with a monarchy') : t('que é uma república', 'that is a republic');
      default: return t(d.prompt_pt || d.description_pt || d.description, d.prompt_en || d.description) || '';
    }
  }

  const region = criteria.find(({ definition: d }, position) => d.scope?.region || (d.type === 'continent' && !(question.type === 'exclusion' && position === 1)))?.definition;
  const place = local(regions[region?.scope?.region || region?.value]);
  const scoped = criteria.find(({ definition: d }) => d.scope?.country_id);
  const country = label(scoped?.country_label);
  const countryPlace = ({ 'Estados Unidos': 'nos Estados Unidos', 'Reino Unido': 'no Reino Unido', 'Brasil': 'no Brasil',
    'Países Baixos': 'nos Países Baixos', 'Japão': 'no Japão', 'China': 'na China', 'Rússia': 'na Rússia' })[country] || 'em ' + country;
  const where = country ? t(` ${countryPlace}`, ` in ${country}`) : place
    ? t(`${place === 'as Américas' ? ' nas Américas' : place === 'África' ? ' em África' : ' na ' + place}`, ` in ${place}`) : '';
  const words = criteria.map((criterion, index) => condition(criterion, question.type === 'exclusion' && index === 1)).filter(Boolean);
  const sharedPrefix = en ? 'with ' : 'com ';
  if (words[0]?.startsWith(sharedPrefix) && words[1]?.startsWith(sharedPrefix)) {
    words[1] = words[1].slice(sharedPrefix.length);
  }
  const phrase = words.join(join);
  return noun + where + (phrase ? ' ' + phrase : '');
}
