// =============================================================
//  SONNERIES
//  Chaque sonnerie est synthétisée en JavaScript, convertie en
//  fichier WAV, puis jouée par un lecteur <audio>. Sur iPhone, un
//  lecteur <audio> sonne normalement même quand le bouton silencieux
//  est activé, contrairement à l'ancienne méthode (Web Audio).
//  Le volume final dépend quand même du volume de l'iPhone.
// =============================================================
var Sons = (function () {
  var SR = 22050;               // fréquence d'échantillonnage (suffisante, fichiers légers)
  var cache = {};
  var lecteur = null;

  // ---------- Briques de synthèse ----------
  function onde(type, phase) {
    var p = phase - Math.floor(phase);
    if (type === "square") return p < 0.5 ? 1 : -1;
    if (type === "saw") return 2 * p - 1;
    if (type === "tri") return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    return Math.sin(2 * Math.PI * p);
  }

  // note : {t: début (s), d: durée (s), f: fréquence, f2: fréquence de fin (glissando),
  //         w: forme d'onde, a: volume, dec: vitesse d'extinction, part: harmoniques [[mult, vol]]}
  function rendre(notes, duree) {
    var n = Math.ceil(duree * SR), buf = new Float32Array(n);
    notes.forEach(function (no) {
      var i0 = Math.floor(no.t * SR), len = Math.floor(no.d * SR);
      var parts = no.part || [[1, 1]];
      for (var k = 0; k < parts.length; k++) {
        var mult = parts[k][0], vol = parts[k][1], phase = 0;
        for (var i = 0; i < len && i0 + i < n; i++) {
          var x = i / len;
          var f = (no.f2 ? no.f + (no.f2 - no.f) * x : no.f) * mult;
          phase += f / SR;
          var att = Math.min(1, i / (0.004 * SR));                  // attaque 4 ms (pas de clic)
          var env = no.dec ? Math.exp(-no.dec * i / SR) : 1;
          var rel = Math.min(1, (len - i) / (0.01 * SR));            // fin 10 ms
          buf[i0 + i] += onde(no.w || "sine", phase) * vol * (no.a || 1) * att * env * rel;
        }
      }
    });
    return buf;
  }

  // Rend le son le plus fort possible sans grésiller : normalisation + légère saturation
  function fort(buf) {
    var max = 0, i;
    for (i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i]));
    if (!max) return buf;
    var drive = 2.2, k = Math.tanh(drive);
    for (i = 0; i < buf.length; i++) buf[i] = 0.98 * Math.tanh(drive * buf[i] / max) / k;
    return buf;
  }

  function repeter(buf, fois, pause) {
    if (fois <= 1) return buf;
    var p = Math.floor(pause * SR), out = new Float32Array(buf.length * fois + p * (fois - 1));
    for (var r = 0; r < fois; r++) out.set(buf, r * (buf.length + p));
    return out;
  }

  function wav(buf) {
    var n = buf.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
    str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, "data"); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, buf[i])) * 32767, true);
    return new Blob([ab], { type: "audio/wav" });
  }

  // ---------- Catalogue ----------
  var CLOCHE = [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]];
  var catalogue = {
    dingdong: {
      nom: "Ding-dong", desc: "Deux notes, classique",
      gen: function () { return rendre([
        { t: 0, d: 0.9, f: 1319, dec: 3, part: [[1, 1], [2, 0.35], [3, 0.15]] },
        { t: 0.4, d: 1.2, f: 1047, dec: 2.5, part: [[1, 1], [2, 0.35], [3, 0.15]] }
      ], 1.6); }
    },
    cloche: {
      nom: "Cloche de comptoir", desc: "La sonnette « service ! »",
      gen: function () { return rendre([
        { t: 0, d: 1.0, f: 2100, dec: 3.5, part: CLOCHE },
        { t: 0.22, d: 1.3, f: 2100, dec: 3, part: CLOCHE }
      ], 1.55); }
    },
    bips: {
      nom: "Bip bip bip", desc: "Trois bips aigus, perçants",
      gen: function () {
        var n = [];
        for (var i = 0; i < 3; i++) n.push({ t: i * 0.2, d: 0.13, f: 2600, w: "square", a: 0.6, part: [[1, 1], [0.5, 0.4]] });
        return rendre(n, 0.65);
      }
    },
    carillon: {
      nom: "Carillon", desc: "Petite mélodie montante",
      gen: function () {
        var fr = [1047, 1319, 1568, 2093], n = [];
        fr.forEach(function (f, i) { n.push({ t: i * 0.14, d: 0.7, f: f, w: "tri", dec: 4, part: [[1, 1], [2, 0.3]] }); });
        return rendre(n, 1.2);
      }
    },
    alarme: {
      nom: "Alarme", desc: "Sirène montante, très insistante",
      gen: function () {
        var n = [];
        for (var i = 0; i < 3; i++) n.push({ t: i * 0.42, d: 0.38, f: 700, f2: 1600, w: "saw", a: 0.7 });
        return rendre(n, 1.3);
      }
    },
    klaxon: {
      nom: "Klaxon", desc: "Deux coups graves et puissants",
      gen: function () { return rendre([
        { t: 0, d: 0.28, f: 440, w: "square", part: [[1, 1], [1.26, 0.8], [1.5, 0.6]] },
        { t: 0.36, d: 0.45, f: 440, w: "square", part: [[1, 1], [1.26, 0.8], [1.5, 0.6]] }
      ], 0.85); }
    }
  };

  function url(id, fois) {
    if (!catalogue[id]) id = "dingdong";
    fois = Math.max(1, Math.min(3, fois || 1));
    var key = id + "x" + fois;
    if (!cache[key]) cache[key] = URL.createObjectURL(wav(repeter(fort(catalogue[id].gen()), fois, 0.35)));
    return cache[key];
  }

  function getLecteur() {
    if (!lecteur) {
      lecteur = new Audio();
      lecteur.preload = "auto";
      lecteur.setAttribute("playsinline", "");
      lecteur.volume = 1;
    }
    return lecteur;
  }

  return {
    liste: function () {
      return Object.keys(catalogue).map(function (k) { return { id: k, nom: catalogue[k].nom, desc: catalogue[k].desc }; });
    },
    // À appeler pendant un toucher (iOS) : autorise les lectures suivantes
    deverrouiller: function (id, fois) {
      var a = getLecteur();
      a.src = url(id, fois);
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    },
    jouer: function (id, fois) {
      var a = getLecteur();
      try {
        a.pause();
        a.src = url(id, fois);
        a.currentTime = 0;
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
  };
})();
