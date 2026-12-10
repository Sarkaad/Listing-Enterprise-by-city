// Affiche les entreprises sous forme de cartes numérotées, avec une courte description de leur activité.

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

function ratingBlock(b) {
  if (!b.rating) return null;
  const box = el("span", "rating");
  box.title = `${b.rating.toFixed(1)} sur 5`;
  box.append(el("span", "stars", "★".repeat(Math.round(b.rating)) + "☆".repeat(5 - Math.round(b.rating))));
  box.append(` ${b.rating.toFixed(1).replace(".", ",")}`);
  if (b.ratingCount) box.append(el("span", "muted", ` (${b.ratingCount.toLocaleString("fr-FR")} avis)`));
  return box;
}

// Couleur stable par entreprise, pour les cartes sans photo et les logos de secours.
function hue(text) {
  let h = 0;
  for (const c of text || "?") h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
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
    box.style.background = `hsl(${hue(b.name)} 55% 45%)`;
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

function coverBlock(b, index) {
  const cover = el("div", "cover");
  const h = hue(b.name);
  cover.style.background = `linear-gradient(135deg, hsl(${h} 60% 62%), hsl(${(h + 40) % 360} 55% 48%))`;
  if (b.photoUrl) {
    const img = el("img");
    img.src = b.photoUrl;
    img.alt = `Photo : ${b.name}`;
    img.loading = "lazy";
    img.onerror = () => img.remove();
    cover.append(img);
    if (b.photoAuthor?.name) {
      const credit = b.photoAuthor.url ? link(b.photoAuthor.url, `© ${b.photoAuthor.name}`, "credit") : el("span", "credit", `© ${b.photoAuthor.name}`);
      cover.append(credit);
    }
  }
  cover.append(el("span", "rank", String(index + 1)));
  cover.append(logoBlock(b));
  return cover;
}

function businessCard(b, index) {
  const li = el("li", "card");
  const description = describeBusiness(b);
  const category = categoryLabel(b);
  li.dataset.type = category;
  li.dataset.search = [b.name, category, description.text, b.address].join(" ").toLowerCase();

  li.append(coverBlock(b, index));
  const body = el("div", "card-body");
  body.append(el("h3", "name", b.name || "(sans nom)"));
  if (category) body.append(el("span", "chip", category));

  body.append(el("p", "description", description.text));
  body.append(el("span", `source source-${description.source}`, SOURCE_LABELS[description.source]));

  const meta = el("div", "meta");
  const rating = ratingBlock(b);
  if (rating) meta.append(rating);
  if (b.address) meta.append(el("address", "address", b.address));
  body.append(meta);

  const actions = el("div", "actions");
  const mapsUrl = b.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.address ?? ""}`)}&query_place_id=${encodeURIComponent(b.id)}`;
  actions.append(link(mapsUrl, "Voir sur la carte"));
  if (b.website) actions.append(link(b.website, "Site web"));
  if (b.phone) {
    const tel = el("a", "action", b.phone);
    tel.href = `tel:${b.phone.replace(/[^\d+]/g, "")}`;
    actions.append(tel);
  }
  body.append(actions);
  li.append(body);
  return li;
}

function renderBusinesses(listEl, businesses) {
  listEl.replaceChildren(...businesses.map(businessCard));
}

// Placeholders animés pendant la recherche.
function renderSkeleton(listEl, count = 6) {
  const items = Array.from({ length: count }, () => {
    const li = el("li", "card skeleton");
    li.setAttribute("aria-hidden", "true");
    const body = el("div", "card-body");
    body.append(el("div", "sk sk-title"), el("div", "sk sk-line"), el("div", "sk sk-line short"));
    li.append(el("div", "cover sk"), body);
    return li;
  });
  listEl.replaceChildren(...items);
}
