const cityInput = document.getElementById("city");
const optionsEl = document.getElementById("city-options");
const typeInput = document.getElementById("type");
const typeOptionsEl = document.getElementById("type-options");
const errorEl = document.getElementById("error");
const selectedEl = document.getElementById("selected");
const selectedName = document.getElementById("selected-name");
const selectedDetail = document.getElementById("selected-detail");
const resultsEl = document.getElementById("results");
const statusEl = document.getElementById("status");
const emptyEl = document.getElementById("empty");
const resetButton = document.getElementById("reset");
const googleBox = document.getElementById("google-autocomplete");

let PlaceClass = null; // défini en mode Google
let PlaceAutocomplete = null;
let selectedCity = null;
let selectedType = null; // type Google choisi dans le champ « Type d'entreprise »

const label = c => `${c.name}, ${c.country}`;

for (const c of CITIES) optionsEl.append(new Option(label(c), label(c)));
for (const [, name] of TYPE_OPTIONS) typeOptionsEl.append(new Option(name, name));

// ---- Ville ----

function selectCity(city) {
  selectedCity = city;
  resultsEl.replaceChildren();
  emptyEl.hidden = true;
  selectedEl.hidden = !city;
  statusEl.hidden = true;
  if (!city) return;
  selectedName.textContent = city.name;
  selectedDetail.textContent = [city.region, city.country].filter(Boolean).join(", ");
  loadBusinesses();
}

cityInput.addEventListener("input", () => {
  const value = cityInput.value.trim().toLowerCase();
  const match = CITIES.find(c => label(c).toLowerCase() === value);
  errorEl.hidden = true;
  if (match) {
    selectCity(match);
  } else {
    selectCity(null);
    if (value.length > 2 && !CITIES.some(c => label(c).toLowerCase().includes(value))) {
      errorEl.textContent = "Ville inconnue. Choisissez une ville dans la liste.";
      errorEl.hidden = false;
    }
  }
});

// ---- Type d'entreprise ----
// Un type de la liste relance la recherche Google sur ce type. Un autre texte filtre
// simplement les cartes déjà affichées (nom, activité, adresse).

function typeFromInput() {
  const value = typeInput.value.trim().toLowerCase();
  return TYPE_OPTIONS.find(([, name]) => name.toLowerCase() === value)?.[0] ?? null;
}

typeInput.addEventListener("input", () => {
  const type = typeFromInput();
  if (type !== selectedType) {
    selectedType = type;
    if (selectedCity) { loadBusinesses(); return; }
  }
  applyTextFilter();
});

function applyTextFilter() {
  const q = selectedType ? "" : typeInput.value.trim().toLowerCase();
  let shown = 0;
  for (const li of resultsEl.children) {
    if (li.classList.contains("skeleton")) continue;
    li.hidden = !!q && !li.dataset.search.includes(q);
    if (!li.hidden) shown++;
  }
  emptyEl.hidden = !(q && resultsEl.children.length && shown === 0);
}

// ---- Recherche ----

let loadToken = 0;
async function loadBusinesses() {
  const city = selectedCity;
  const type = selectedType;
  const token = ++loadToken;
  statusEl.hidden = false;
  statusEl.classList.remove("loading");
  emptyEl.hidden = true;
  if (!PlaceClass || !city.box) {
    statusEl.textContent = "Recherche des entreprises disponible en mode Google uniquement (ajoutez votre clé dans config.js).";
    return;
  }
  statusEl.classList.add("loading");
  statusEl.textContent = "Recherche…";
  renderSkeleton(resultsEl);
  try {
    const result = await listBusinesses(PlaceClass, city.box, p => {
      if (token === loadToken) statusEl.textContent = p.waiting
        ? `Quota Google atteint, reprise dans ${p.waiting} s… (${p.found} entreprises déjà trouvées)`
        : `Recherche… ${p.found} entreprises`;
    }, type);
    if (token !== loadToken) return;
    statusEl.classList.remove("loading");
    const what = type ? TYPE_OPTIONS.find(([t]) => t === type)[1].toLowerCase() : "entreprises";
    statusEl.textContent = `${result.businesses.length} résultats · ${what}` +
      (result.truncated ? " · résultat incomplet (limite atteinte)" : "");
    renderBusinesses(resultsEl, result.businesses);
    applyTextFilter();
    emptyEl.hidden = result.businesses.length > 0 ? emptyEl.hidden : false;
  } catch (e) {
    if (token !== loadToken) return;
    statusEl.classList.remove("loading");
    statusEl.textContent = `Erreur de recherche : ${e.message}`;
    resultsEl.replaceChildren();
  }
}

// ---- Réinitialiser ----

resetButton.addEventListener("click", () => {
  loadToken++; // ignore une recherche en cours
  cityInput.value = "";
  typeInput.value = "";
  selectedType = null;
  errorEl.hidden = true;
  if (PlaceAutocomplete) createAutocomplete();
  selectCity(null);
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// ---- Favoris ----

const drawer = document.getElementById("favorites");
const backdrop = document.getElementById("backdrop");
const openFavorites = document.getElementById("open-favorites");
const favoritesList = document.getElementById("favorites-list");
const favoritesEmpty = document.getElementById("favorites-empty");
const favoritesCount = document.getElementById("favorites-count");

function renderFavorites() {
  const favorites = getFavorites();
  favoritesCount.textContent = favorites.length;
  favoritesEmpty.hidden = favorites.length > 0;
  renderBusinesses(favoritesList, favorites, false);
}

function setDrawer(open) {
  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  openFavorites.setAttribute("aria-expanded", String(open));
  backdrop.hidden = !open;
  document.body.classList.toggle("no-scroll", open);
  if (open) document.getElementById("close-favorites").focus();
}

openFavorites.addEventListener("click", () => setDrawer(true));
document.getElementById("close-favorites").addEventListener("click", () => setDrawer(false));
backdrop.addEventListener("click", () => setDrawer(false));
document.addEventListener("keydown", e => { if (e.key === "Escape") setDrawer(false); });

onFavoritesChange(() => {
  renderFavorites();
  syncFavoriteButtons(resultsEl);
});
renderFavorites();

// ---- Mode Google : actif seulement si config.js définit GOOGLE_MAPS_API_KEY ----

function createAutocomplete() {
  const ac = new PlaceAutocomplete({ includedPrimaryTypes: ["locality"] });
  ac.setAttribute("placeholder", "Ville");
  googleBox.replaceChildren(ac);
  ac.addEventListener("gmp-select", async ({ placePrediction }) => {
    const place = placePrediction.toPlace();
    await place.fetchFields({ fields: ["displayName", "location", "addressComponents", "viewport"] });
    const part = type => place.addressComponents?.find(c => c.types.includes(type))?.longText ?? "";
    selectCity({
      name: place.displayName,
      region: part("administrative_area_level_1"),
      country: part("country"),
      lat: place.location.lat(),
      lng: place.location.lng(),
      box: toBox(place),
    });
  });
}

async function initGoogleAutocomplete(key) {
  await new Promise((resolve, reject) => {
    window.__gmapsReady = resolve;
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&libraries=places&v=weekly&callback=__gmapsReady`;
    s.onerror = () => reject(new Error("Chargement de Google Maps impossible."));
    document.head.append(s);
  });
  const { PlaceAutocompleteElement, Place } = await google.maps.importLibrary("places");
  PlaceClass = Place;
  PlaceAutocomplete = PlaceAutocompleteElement;
  createAutocomplete();
  googleBox.hidden = false;
  cityInput.hidden = true;
}

if (window.GOOGLE_MAPS_API_KEY) {
  initGoogleAutocomplete(window.GOOGLE_MAPS_API_KEY).catch(e => {
    errorEl.textContent = `${e.message} Liste intégrée utilisée à la place.`;
    errorEl.hidden = false;
  });
}

// Zone de recherche : viewport Google de la ville, sinon carré de ~11 km autour du centre.
function toBox(place) {
  const v = place.viewport;
  if (v) {
    return { south: v.getSouthWest().lat(), west: v.getSouthWest().lng(), north: v.getNorthEast().lat(), east: v.getNorthEast().lng() };
  }
  const lat = place.location.lat(), lng = place.location.lng();
  return { south: lat - 0.05, north: lat + 0.05, west: lng - 0.05, east: lng + 0.05 };
}
