# Passe-plat — Chef ↔ Afficheur

Deux pages web qui communiquent :

- **`chef.html`** (iPhone du chef) : il tape la table, puis **En prépa** (orange) ou **PRÊT · Envoyer** (vert). Dans la liste, **Prêt ✓** fait passer une table orange au vert. La touche **À emp.** marque une commande à emporter (numéro facultatif) : elle apparaît en bleu rayé sur l'afficheur. Les boutons **Plat / Dessert** précisent ce qui part (Plat par défaut) : une pastille rose « DESSERT » s'affiche sur la tuile.
- **`afficheur.html`** (vieil iPhone au passe) : les tables vertes en très gros, la plus ancienne d'abord, avec un chrono. La tuile est verte pendant 1 min 30, orange jusqu'à 3 min, puis rouge clignotant (réglable dans `js/config.js`). Le serveur la touche quand il part avec les plats. Les tables en préparation sont listées en bas.
- **Dernière servie** : en haut de l'afficheur et sur l'écran du chef, avec le temps écoulé et les 3 précédentes (en cas de trou de mémoire).
- **`demo.html`** : les deux écrans côte à côte sur un ordinateur.

Chaque action a un bouton **Annuler** pendant 5 secondes.

**Sonnerie** : sur l'écran du chef, la cloche 🔔 en haut ouvre les réglages. On y choisit parmi 6 sonneries (Ding-dong, Cloche de comptoir, Bip bip bip, Carillon, Alarme, Klaxon), le nombre de répétitions (1 à 3), et on peut faire sonner l'afficheur pour tester. Le choix est partagé : l'afficheur l'applique tout seul.

---

## 1. Tester tout de suite (mode démo)

Ouvre `demo.html` dans Chrome ou Firefox. Tu peux aussi ouvrir `chef.html` et `afficheur.html` dans deux onglets du même navigateur.
En mode démo, les écrans ne communiquent que **dans le même navigateur**. Pour deux téléphones, il faut Firebase (étape 2).

## 2. Créer la base Firebase (gratuit, ~10 min)

1. Va sur <https://console.firebase.google.com> → **Ajouter un projet** (tu peux désactiver Google Analytics).
2. Menu **Build → Realtime Database → Créer une base de données**. Choisis la région **Europe (europe-west1)** et le **mode verrouillé**.
3. Onglet **Règles** : remplace tout par ce bloc, puis clique sur **Publier** :
   ```json
   {
     "rules": {
       "salles": {
         "$salle": {
           ".read": "auth != null",
           ".write": "auth != null"
         }
       }
     }
   }
   ```
4. Menu **Build → Authentication → Commencer** → onglet **Mode de connexion** → **Anonyme** → Activer.
5. Roue dentée **Paramètres du projet** → **Vos applications** → icône **`</>`** (Web) → donne un nom → **Enregistrer**.
6. Copie l'objet `firebaseConfig` affiché et colle-le dans **`js/config.js`** à la place de `null` :
   ```js
   var FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", databaseURL: "...", projectId: "...", appId: "..." };
   ```
   ⚠️ Vérifie que `databaseURL` est présent. Sinon, copie l'URL affichée en haut de la page Realtime Database.

> La clé `apiKey` n'est pas un secret : c'est normal qu'elle soit visible. La protection vient des règles de l'étape 3.

## 3. Mettre en ligne (GitHub Pages, gratuit)

1. Sur GitHub, crée un dépôt **public**, par exemple `passe-plat`.
2. Envoie tout le contenu de ce dossier à la racine du dépôt.
3. Dans **Settings → Pages → Build and deployment**, choisis **Deploy from a branch**, puis `main`, `/ (root)`, et **Save**.
4. Après environ 1 minute, l'appli est en ligne sur `https://TON-PSEUDO.github.io/passe-plat/`.
5. Dans Firebase, va dans **Authentication → Paramètres → Domaines autorisés** et ajoute `TON-PSEUDO.github.io`.

## 4. Installer sur les iPhones

**iPhone du chef** : dans Safari, ouvre `…/passe-plat/chef.html` → bouton **Partager** → **Sur l'écran d'accueil**. L'icône orange « Chef » apparaît.

**Vieil iPhone (afficheur)** : même chose avec `…/passe-plat/afficheur.html`, ce qui donne l'icône verte « Passe ». Ensuite :
- **Réglages → Luminosité et affichage → Verrouillage auto. → Jamais**, et laisse-le branché sur secteur.
- Mets le **volume au maximum**. La sonnerie passe normalement même en mode silencieux, mais le volume de l'iPhone compte.
- À chaque ouverture, touche **Démarrer l'afficheur** : iOS exige un toucher pour autoriser le son.
- Optionnel : **Réglages → Accessibilité → Accès guidé** bloque l'iPhone dans l'appli, pour que personne ne la quitte par erreur.

## Réglages (`js/config.js`)

| Variable | Rôle |
|---|---|
| `FIREBASE_CONFIG` | `null` = mode démo ; l'objet Firebase = mode resto |
| `SALLE` | nom du « salon » partagé (change-le si tu fais plusieurs installations) |
| `ORANGE_SECONDES` | délai avant qu'une tuile passe à l'orange (90 par défaut) |
| `ALERTE_SECONDES` | délai avant qu'une tuile passe au rouge (180 par défaut) |

## Limites connues

- Il faut **Wi-Fi ou 4G** sur les deux téléphones. Si la connexion coupe, l'étiquette passe à « Hors ligne » et Firebase renvoie les changements dès le retour du réseau.
- Pas encore testé sur un très vieil iOS. Les versions iOS 13 et plus devraient fonctionner ; en dessous, ce n'est pas garanti.

## Fichiers

```
index.html            menu (choisir chef / afficheur / démo)
chef.html             écran du chef
afficheur.html        écran du passe
demo.html             les deux côte à côte
css/style.css         styles
js/config.js          ← la seule chose à modifier
js/store.js           synchronisation (Firebase ou démo)
js/chef.js            logique chef
js/afficheur.js       logique afficheur
icons/, manifest-*.json   icônes d'écran d'accueil
```
