// Favoris : entreprises enregistrées dans le navigateur (localStorage), toutes villes confondues.
const FAVORITES_KEY = "listing-enterprise:favoris";
const favoriteListeners = [];

function getFavorites() {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY)) ?? []; } catch { return []; }
}

function isFavorite(id) {
  return getFavorites().some(f => f.id === id);
}

function toggleFavorite(business) {
  const favorites = getFavorites();
  const index = favorites.findIndex(f => f.id === business.id);
  if (index >= 0) favorites.splice(index, 1);
  else favorites.unshift({ ...business, savedAt: Date.now() });
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  favoriteListeners.forEach(fn => fn(favorites));
  return index < 0;
}

function onFavoritesChange(fn) {
  favoriteListeners.push(fn);
}
