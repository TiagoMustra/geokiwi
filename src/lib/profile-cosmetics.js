import { ownerPrefix } from '../auth/game-storage.js';

export const COSMETIC_OPTIONS = {
  frame: [
    { id: 'plain', pt: 'Sem moldura', en: 'No frame' },
    { id: 'aurora', pt: 'Aurora', en: 'Aurora', color: '#b594ed' },
    { id: 'holly', pt: 'Azevinho', en: 'Holly', color: '#69ba91' },
    { id: 'rose', pt: 'Rosa do lago', en: 'Lake rose', color: '#ee92ad' },
    { id: 'moonlight', pt: 'Luar', en: 'Moonlight', color: '#91d2df' },
    { id: 'ember', pt: 'Brasa', en: 'Ember', color: '#e5b171' },
  ],
  hat: [
    { id: 'plain', pt: 'Sem chapéu', en: 'No hat' },
    { id: 'santa', pt: 'Gorro de Natal', en: 'Santa hat' },
    { id: 'beanie', pt: 'Gorro de lã', en: 'Knitted beanie' },
    { id: 'frog', pt: 'Chapéu de sapo', en: 'Frog hat' },
    { id: 'mushroom', pt: 'Cogumelo às pintas', en: 'Spotted mushroom' },
    { id: 'angler', pt: 'Chapéu de pescador', en: 'Fishing hat' },
  ],
  scarf: [
    { id: 'plain', pt: 'Sem acessório', en: 'No neckwear' },
    { id: 'striped', pt: 'Cachecol às riscas', en: 'Striped scarf', color: '#515d8e', shade: '#38416c', light: '#f4c679' },
    { id: 'bandana', pt: 'Lenço de explorador', en: 'Trail bandana', color: '#cf6b50', shade: '#97483f', light: '#ffd397' },
    { id: 'bow', pt: 'Laço de festa', en: 'Party bow tie', color: '#b67bbd', shade: '#784b87', light: '#f5b5d7' },
    { id: 'fern', pt: 'Cachecol verde', en: 'Green scarf', color: '#7fa96d', shade: '#40634e', light: '#b5cf8c' },
    { id: 'ember', pt: 'Cachecol coral', en: 'Coral scarf', color: '#df856c', shade: '#975348', light: '#f3af8b' },
  ],
};

const storageKey = owner => `${ownerPrefix(owner)}geokiwi.profile-cosmetics.v1`;

export function cosmeticFor(slot, id) {
  const options = COSMETIC_OPTIONS[slot];
  return options.find(item => item.id === id) ?? options[0];
}

export function selection(value) {
  return {
    frame: cosmeticFor('frame', value?.frame).id,
    hat: cosmeticFor('hat', value?.hat).id,
    scarf: cosmeticFor('scarf', value?.scarf).id,
  };
}

export function readCosmetics(owner, storage) {
  try {
    return selection(JSON.parse((storage ?? globalThis.localStorage).getItem(storageKey(owner))));
  } catch {
    return selection(null);
  }
}

export function saveCosmetics(owner, value, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(storageKey(owner), JSON.stringify(selection(value)));
    return true;
  } catch {
    return false;
  }
}
