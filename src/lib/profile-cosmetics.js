import { ownerPrefix } from '../auth/game-storage.js';

export const COSMETIC_OPTIONS = {
  frame: [
    { id: 'plain', pt: 'Sem moldura', en: 'No frame' },
    { id: 'moonlight', pt: 'Luar', en: 'Moonlight', color: '#91d2df' },
    { id: 'ember', pt: 'Brasa', en: 'Ember', color: '#e5b171' },
  ],
  scarf: [
    { id: 'plain', pt: 'Sem cachecol', en: 'No scarf' },
    { id: 'fern', pt: 'Cachecol verde', en: 'Green scarf', color: '#7fa96d', shade: '#40634e', light: '#b5cf8c' },
    { id: 'ember', pt: 'Cachecol coral', en: 'Coral scarf', color: '#df856c', shade: '#975348', light: '#f3af8b' },
  ],
};

const storageKey = owner => `${ownerPrefix(owner)}geokiwi.profile-cosmetics.v1`;

export function cosmeticFor(slot, id) {
  const options = COSMETIC_OPTIONS[slot];
  return options.find(item => item.id === id) ?? options[0];
}

function selection(value) {
  return {
    frame: cosmeticFor('frame', value?.frame).id,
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
