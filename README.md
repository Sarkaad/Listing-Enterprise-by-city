# Listing Enterprise by City

Page web simple (HTML, CSS, JavaScript sans framework), au style éditorial noir et blanc. On choisit une ville (autocomplétion Google) et, si on veut, un type d'entreprise (boulangerie, avocat, hôtel…). La page affiche jusqu'à 100 entreprises sous forme de cartes : photo, logo, une courte description de ce que fait l'entreprise, note, adresse, site web et téléphone. Chaque carte peut être mise en favori (♡) ; le bouton menu en haut à droite affiche la liste des favoris, conservée dans le navigateur. Le bouton « Réinitialiser » efface la recherche.

## Lancer le projet

1. Clonez le dépôt.
2. Copiez `config.example.js` en `config.js` et remplacez `VOTRE_CLE_ICI` par votre clé API Google Maps. `config.js` est ignoré par git : ne le commitez jamais.
3. Dans Google Cloud Console, activez **Maps JavaScript API** et **Places API (New)** pour cette clé, puis restreignez la clé (référents HTTP `http://127.0.0.1:5500/*` et `http://localhost:5500/*`, et ces deux API seulement).
4. Servez le dossier avec un serveur local, par exemple l'extension **Live Server** de VS Code (clic droit sur `index.html` → *Open with Live Server*) ou `python3 -m http.server 8000`. N'ouvrez pas `index.html` en `file://` : Google refuse les clés restreintes dans ce mode.

Sans `config.js`, la page fonctionne avec une courte liste de villes intégrée (`cities.js`) mais ne cherche pas d'entreprises.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css` | Page et styles |
| `app.js` | Sélection de la ville (Google Places Autocomplete), lance la recherche, affiche l'état |
| `businesses.js` | `listBusinesses` : recherche des entreprises par grille de cellules |
| `display.js` | `renderBusinesses` : affichage des cartes (photo, logo, description, actions) |
| `descriptions.js` | `describeBusiness` : courte description de l'activité de chaque entreprise ; `TYPE_OPTIONS` : types proposés dans la recherche |
| `favorites.js` | Favoris enregistrés dans le navigateur (`localStorage`) |
| `cities.js` | Liste de villes de secours |
| `config.example.js` | Modèle pour la clé API |

## Fonctionnement de la recherche

1. Google renvoie, pour la ville choisie, un rectangle englobant (le *viewport*).
2. `listBusinesses` le découpe en 3×3 cellules et interroge Places API (New) `searchNearby` pour chaque cellule (3 cellules à la fois, 20 résultats maximum par requête).
3. Une cellule qui renvoie 20 résultats est subdivisée en 4, jusqu'à 5 niveaux.
4. Les résultats sont dédoublonnés, les établissements fermés et ceux hors du rectangle sont retirés.
5. La recherche s'arrête dès que 100 entreprises sont trouvées (`MAX_BUSINESSES` dans `businesses.js`).

## Description, photo et logo de chaque entreprise

**Description** (`descriptions.js`), dans cet ordre :
1. le résumé rédigé par Google (`editorialSummary`), qui existe surtout pour les lieux connus ;
2. le résumé généré par l'IA de Google (`generativeSummary`), disponible seulement dans certains pays ;
3. sinon, une phrase écrite à partir de la catégorie Google de l'entreprise (par exemple *Boulangerie : fabrique et vend du pain, des viennoiseries et des pâtisseries.*).

Chaque carte indique d'où vient sa description.

**Photo** : la première photo Google du lieu, avec le crédit de son auteur. Sans photo, la carte affiche un dégradé de couleur.

**Logo** : Google ne fournit pas de logo d'entreprise. La page affiche l'icône du site web de l'entreprise (service d'icônes de Google), et à défaut ses initiales.

**Coût** : les champs description, note, site et téléphone font passer chaque recherche dans la tranche de prix la plus élevée de Places API (New), et chaque photo affichée est facturée. Les photos ne se chargent que lorsque la carte apparaît à l'écran. Pour réduire la facture, mettez `RICH_DETAILS` et/ou `SHOW_PHOTOS` à `false` dans `businesses.js`.

## Limites connues

- La zone de recherche est le rectangle Google de la ville, pas son contour exact : quelques entreprises de communes voisines peuvent apparaître.
- Les 100 entreprises sont celles que Google remonte en premier, pas un échantillon aléatoire.
- Places API (New) est une API payante avec un quota gratuit mensuel. Vérifiez votre facturation.

Les difficultés rencontrées et leurs solutions sont décrites dans [DIFFICULTES.md](DIFFICULTES.md).
