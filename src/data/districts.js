export const districts = ['Aveiro','Beja','Braga','Bragança','Castelo Branco','Coimbra','Évora','Faro','Guarda','Leiria','Lisboa','Portalegre','Porto','Santarém','Setúbal','Viana do Castelo','Vila Real','Viseu'].map((label, index) => ({ id: String(index + 1).padStart(2, '0'), label }));

export const islandRegions = [
  { id: 'acores', label: 'Açores', prefixes: ['41', '42', '43', '44', '45', '46', '47', '48', '49'] },
  { id: 'madeira', label: 'Madeira', prefixes: ['31', '32'] },
];
