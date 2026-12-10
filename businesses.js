// Liste les entreprises dans une zone rectangulaire (viewport Google de la ville).
// Places API (New) renvoie au plus 20 résultats par requête : on découpe la zone en cellules
// et on subdivise toute cellule saturée (20 résultats), jusqu'à MAX_DEPTH.
const MAX_PER_QUERY = 20;
const MAX_BUSINESSES = 100; // on s'arrête dès que 100 entreprises sont trouvées
const INITIAL_GRID = 3;
const MAX_DEPTH = 5;
const MAX_REQUESTS = 10000; // garde-fou technique, pas un plafond de coût
const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 500;
const MAX_RETRIES = 6;

// Champs demandés à Google. Les champs « détaillés » (description, note, site, téléphone)
// font passer chaque requête dans une tranche de prix plus élevée de Places API (New)
// (Nearby Search Enterprise + Atmosphere). Mettez RICH_DETAILS à false pour revenir
// aux champs de base, moins chers : la description sera alors déduite de la catégorie.
const RICH_DETAILS = true;
const BASE_FIELDS = ["id", "displayName", "formattedAddress", "location", "businessStatus",
  "primaryType", "primaryTypeDisplayName", "googleMapsURI"];
const RICH_FIELDS = ["editorialSummary", "generativeSummary", "rating", "userRatingCount",
  "websiteURI", "nationalPhoneNumber"];
// Photo de l'entreprise : chaque image affichée est facturée par Google (Place Photo).
// Les images ne se chargent qu'au moment où la carte devient visible (loading="lazy").
const SHOW_PHOTOS = true;
const SEARCH_FIELDS = [...BASE_FIELDS, ...(RICH_DETAILS ? RICH_FIELDS : []), ...(SHOW_PHOTOS ? ["photos"] : [])];

const sleep = ms => new Promise(r => setTimeout(r, ms));
const isQuotaError = e => /RESOURCE_EXHAUSTED|Quota exceeded/i.test(e?.message ?? "");

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = d => (d * Math.PI) / 180;
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

function splitCell(cell, n, depth) {
  const dLat = (cell.north - cell.south) / n;
  const dLng = (cell.east - cell.west) / n;
  const cells = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      cells.push({
        south: cell.south + i * dLat, north: cell.south + (i + 1) * dLat,
        west: cell.west + j * dLng, east: cell.west + (j + 1) * dLng,
        depth,
      });
    }
  }
  return cells;
}

function inside(box, lat, lng) {
  return lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;
}

async function searchCell(Place, cell, onWait, includedType) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await searchCellOnce(Place, cell, includedType);
    } catch (e) {
      if (!isQuotaError(e) || attempt >= MAX_RETRIES) throw e;
      const seconds = 10 * 2 ** attempt; // quota par minute dépassé : on attend puis on réessaie
      for (let s = seconds; s > 0; s--) { onWait(s); await sleep(1000); }
      onWait(0);
    }
  }
}

async function searchCellOnce(Place, cell, includedType) {
  const lat = (cell.north + cell.south) / 2;
  const lng = (cell.east + cell.west) / 2;
  const radius = Math.min(50000, distanceMeters(lat, lng, cell.north, cell.east));
  const { places } = await Place.searchNearby({
    fields: SEARCH_FIELDS,
    language: "fr",
    ...(includedType ? { includedTypes: [includedType] } : {}),
    locationRestriction: { center: { lat, lng }, radius },
    maxResultCount: MAX_PER_QUERY,
  });
  return places;
}

function toBusiness(p, lat, lng) {
  const photo = p.photos?.[0];
  const author = photo?.authorAttributions?.[0];
  return {
    photoUrl: photo?.getURI({ maxWidth: 640 }),
    photoAuthor: author ? { name: author.displayName, url: author.uri } : null,
    id: p.id,
    name: p.displayName,
    address: p.formattedAddress,
    type: p.primaryType,
    typeLabel: p.primaryTypeDisplayName,
    lat, lng,
    mapsUrl: p.googleMapsURI,
    editorialSummary: p.editorialSummary,
    generativeSummary: p.generativeSummary?.overview,
    rating: p.rating,
    ratingCount: p.userRatingCount,
    website: p.websiteURI,
    phone: p.nationalPhoneNumber,
  };
}

// box : { south, west, north, east }. includedType (facultatif) : type Google, ex. "bakery". Retourne { businesses, requests, truncated }.
async function listBusinesses(Place, box, onProgress = () => {}, includedType = null) {
  const found = new Map();
  const queue = splitCell(box, INITIAL_GRID, 0);
  let requests = 0;
  let truncated = false;

  while (queue.length && found.size < MAX_BUSINESSES) {
    const batch = queue.splice(0, BATCH_SIZE);
    const results = await Promise.all(batch.map(async cell => {
      if (requests >= MAX_REQUESTS) { truncated = true; return null; }
      requests++;
      return { cell, places: await searchCell(Place, cell, waiting => onProgress({ requests, found: found.size, waiting }), includedType) };
    }));

    for (const r of results) {
      if (!r) continue;
      for (const p of r.places) {
        const lat = p.location.lat();
        const lng = p.location.lng();
        if (p.businessStatus?.startsWith("CLOSED") || !inside(box, lat, lng)) continue;
        found.set(p.id, toBusiness(p, lat, lng));
      }
      if (r.places.length >= MAX_PER_QUERY) {
        if (r.cell.depth < MAX_DEPTH) queue.push(...splitCell(r.cell, 2, r.cell.depth + 1));
        else truncated = true;
      }
    }
    onProgress({ requests, found: found.size });
    await sleep(BATCH_DELAY_MS);
  }
  const all = [...found.values()];
  return { businesses: all.slice(0, MAX_BUSINESSES), requests, truncated: truncated && all.length < MAX_BUSINESSES };
}
