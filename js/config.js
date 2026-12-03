// =============================================================
//  CONFIGURATION
//  Tant que FIREBASE_CONFIG vaut null, l'appli tourne en MODE DÉMO :
//  les deux écrans communiquent seulement s'ils sont ouverts dans le
//  même navigateur (ex. demo.html sur ton ordi).
//
//  Pour le resto : crée un projet Firebase (voir README.md), puis colle
//  ici l'objet de configuration que Firebase te donne.
// =============================================================

var FIREBASE_CONFIG = {
  apiKey: "AIzaSyB6uVta2-7I4SunGqjFo6pX4BZb1PWxwng",
  authDomain: "afficheur-resto.firebaseapp.com",
  databaseURL: "https://afficheur-resto-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "afficheur-resto",
  storageBucket: "afficheur-resto.firebasestorage.app",
  messagingSenderId: "832124689988",
  appId: "1:832124689988:web:f4478a80e4c6ff4439e611"
};
/* Exemple :
var FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "passe-plat-xxxx.firebaseapp.com",
  databaseURL: "https://passe-plat-xxxx-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "passe-plat-xxxx",
  appId: "1:123:web:abc"
};
*/

// Nom du "salon" partagé par les deux téléphones. Change-le pour un
// mot à toi si tu veux (lettres, chiffres, tirets).
var SALLE = "chic-et-boheme";

// Couleur des tuiles selon le temps d'attente au passe :
//   vert  → de 0 à ORANGE_SECONDES
//   orange → de ORANGE_SECONDES à ALERTE_SECONDES
//   rouge (clignote) → au-delà de ALERTE_SECONDES
var ORANGE_SECONDES = 90;   // 1 min 30
var ALERTE_SECONDES = 180;  // 3 min
