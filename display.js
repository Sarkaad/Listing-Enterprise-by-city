// Affiche les entreprises sous forme de cartes : photo, logo, description courte, favoris.

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function link(href, text, className = "action") {
  const a = el("a", className, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

const SOURCE_LABELS = {
  google: "Description Google",
  ia: "Résumé IA de Google",
  categorie: "D'après la catégorie",
};

function categoryLabel(b) {
  if (b.typeLabel) return b.typeLabel;
  return b.type ? b.type.replaceAll("_", " ") : "";
}

function initials(name) {
  const words = (name || "?").replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2)).toUpperCase();
}

// Logo : Google ne fournit pas de logo d'entreprise. On utilise l'icône (favicon) du site web
// de l'entreprise quand il existe, sinon ses initiales.
function logoBlock(b) {
  const box = el("div", "logo");
  const fallback = () => {
    box.replaceChildren(initials(b.name));
    box.classList.add("logo-initials");
  };
  let host = null;
  try { host = b.website ? new URL(b.website).hostname : null; } catch { /* URL invalide */ }
  if (!host) { fallback(); return box; }
  const img = el("img");
  img.alt = "";
  img.loading = "lazy";
  img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
  // Le service renvoie une petite icône générique quand le site n'en a pas : on la remplace par les initiales.
  img.onload = () => { if (img.naturalWidth < 32) fallback(); };
  img.onerror = fallback;
  box.append(img);
  return box;
}

function favoriteButton(b) {
  const btn = el("button", "fav-button");
  btn.type = "button";
  btn.dataset.favId = b.id;
  const sync = on => {
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? `Retirer ${b.name} des favoris` : `Ajouter ${b.name} aux favoris`);
    btn.textContent = on ? "♥" : "♡";
  };
  sync(isFavorite(b.id));
  btn.addEventListener("click", () => sync(toggleFavorite(b)));
  return btn;
}

function coverBlock(b, index) {
  const cover = el("div", "cover");
  if (b.photoUrl) {
    const img = el("img");
    img.src = b.photoUrl;
    img.alt = `Photo : ${b.name}`;
    img.loading = "lazy";
    img.onerror = () => img.remove();
    cover.append(img);
    if (b.photoAuthor?.name) {
      cover.append(b.photoAuthor.url
        ? link(b.photoAuthor.url, `© ${b.photoAuthor.name}`, "credit")
        : el("span", "credit", `© ${b.photoAuthor.name}`));
    }
  } else {
    cover.classList.add("cover-empty");
    cover.append(el("span", "cover-initials", initials(b.name)));
  }
  if (index != null) cover.append(el("span", "rank", String(index + 1).padStart(2, "0")));
  cover.append(favoriteButton(b));
  return cover;
}

function ratingText(b) {
  if (!b.rating) return null;
  const count = b.ratingCount ? ` · ${b.ratingCount.toLocaleString("fr-FR")} avis` : "";
  return `★ ${b.rating.toFixed(1).replace(".", ",")}${count}`;
}

// index : position dans la liste (null pour ne pas afficher de numéro).
function businessCard(b, index = null) {
  const li = el("li", "card");
  const description = describeBusiness(b);
  const category = categoryLabel(b);
  li.dataset.id = b.id;
  li.dataset.search = [b.name, category, description.text, b.address].join(" ").toLowerCase();

  li.append(coverBlock(b, index));

  const body = el("div", "card-body");
  body.append(logoBlock(b));

  const text = el("div", "card-text");
  if (category) text.append(el("span", "category", category));
  text.append(el("h3", "name", b.name || "(sans nom)"));
  text.append(el("p", "description", description.text));
  text.append(el("span", `source source-${description.source}`, SOURCE_LABELS[description.source]));
  body.append(text);
  li.append(body);

  const meta = el("div", "meta");
  const rating = ratingText(b);
  if (rating) meta.append(el("span", "rating", rating));
  if (b.address) meta.append(el("address", "address", b.address));
  li.append(meta);

  const actions = el("div", "actions");
  const mapsUrl = b.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.address ?? ""}`)}&query_place_id=${encodeURIComponent(b.id)}`;
  actions.append(link(mapsUrl, "Carte"));
  if (b.website) actions.append(link(b.website, "Site web"));
  if (b.phone) {
    const tel = el("a", "action", b.phone);
    tel.href = `tel:${b.phone.replace(/[^\d+]/g, "")}`;
    actions.append(tel);
  }
  li.append(actions);
  return li;
}

function renderBusinesses(listEl, businesses, numbered = true) {
  listEl.replaceChildren(...businesses.map((b, i) => businessCard(b, numbered ? i : null)));
}

// Met à jour les cœurs de toutes les cartes affichées après un changement de favoris.
function syncFavoriteButtons(root = document) {
  for (const btn of root.querySelectorAll(".fav-button")) {
    const on = isFavorite(btn.dataset.favId);
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "♥" : "♡";
  }
}

// Placeholders animés pendant la recherche.
function renderSkeleton(listEl, count = 10) {
  const items = Array.from({ length: count }, () => {
    const li = el("li", "card skeleton");
    li.setAttribute("aria-hidden", "true");
    const body = el("div", "card-body");
    const text = el("div", "card-text");
    text.append(el("div", "sk sk-title"), el("div", "sk sk-line"), el("div", "sk sk-line short"));
    body.append(el("div", "logo sk"), text);
    li.append(el("div", "cover sk"), body);
    return li;
  });
  listEl.replaceChildren(...items);
}
