// =============================================================
//  AFFICHEUR (vieil iPhone au passe-plat)
// =============================================================
(function () {
  var zone = document.getElementById("tuiles");
  var chips = document.getElementById("chips");
  var last = document.getElementById("last");
  var heure = document.getElementById("heure");
  var overlay = document.getElementById("son");
  var dejaVus = null;       // ids verts déjà affichés (pour détecter les nouveaux)
  var vivants = [];         // tuiles affichées, pour mettre à jour les chronos
  var chronosPrep = [];     // chronos des tables en préparation
  var audio = null;

  bindConnection(document.getElementById("conn"));

  // ---------- Son (iOS exige un premier toucher) ----------
  function bip(freq, dur, when) {
    if (!audio) return;
    var o = audio.createOscillator(), g = audio.createGain();
    o.type = "sine"; o.frequency.value = freq;
    var t = audio.currentTime + (when || 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function ding() { bip(880, 0.25, 0); bip(1320, 0.35, 0.18); }

  document.getElementById("btn-son").addEventListener("click", function () {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      audio = new AC();
      if (audio.resume) audio.resume();
      bip(660, 0.15, 0);
    } catch (e) {}
    overlay.style.display = "none";
    gardeEcranAllume();
  });

  // ---------- Écran toujours allumé (si l'iPhone le permet) ----------
  function gardeEcranAllume() {
    if (!("wakeLock" in navigator)) return;
    function demande() { navigator.wakeLock.request("screen").catch(function () {}); }
    demande();
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") demande(); });
  }

  // ---------- Horloge ----------
  function majHeure() {
    var d = new Date();
    heure.textContent = (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
  }

  // ---------- Rendu ----------
  // vert < 1:30 < orange < 3:00 < rouge
  function appliqueNiveau(el, attente) {
    var s = attente / 1000;
    el.classList.toggle("attente", s >= ORANGE_SECONDES && s < ALERTE_SECONDES);
    el.classList.toggle("retard", s >= ALERTE_SECONDES);
  }

  function majTemps() {
    var now = Store.now();
    var il = document.getElementById("ilya"), h = Store.servies();
    if (il && h.length) il.textContent = "il y a " + formatDuree(now - h[0].at);
    chronosPrep.forEach(function (c) { c.el.textContent = formatDuree(now - c.since); });
    vivants.forEach(function (v) {
      var attente = now - v.since;
      v.txt.textContent = "Prêt depuis " + formatDuree(attente);
      appliqueNiveau(v.el, attente);
    });
  }

  function rendu(fromChange) {
    vivants = [];
    var verts = Store.list("pret");
    var prep = Store.list("prep");
    var now = Store.now();

    // nouveaux verts → son + flash
    var ids = {};
    var nouveaux = {};
    verts.forEach(function (t) { ids[t.id] = 1; if (dejaVus && !dejaVus[t.id]) nouveaux[t.id] = 1; });
    if (fromChange === true && dejaVus && Object.keys(nouveaux).length) ding();
    if (fromChange === true || !dejaVus) dejaVus = ids;

    zone.innerHTML = "";
    zone.className = "tuiles " + (verts.length <= 1 ? "n1" : verts.length === 2 ? "n2" : "nN");

    if (!verts.length) {
      zone.className = "tuiles n1";
      var c = document.createElement("div"); c.className = "calme";
      var b = document.createElement("b"); b.textContent = "Rien à envoyer";
      var p = document.createElement("span"); p.textContent = "Les tables prêtes s'afficheront ici en vert.";
      c.appendChild(b); c.appendChild(p); zone.appendChild(c);
    }

    verts.forEach(function (t, i) {
      var attente = now - t.readyAt;
      var el = document.createElement("button"); el.type = "button";
      el.className = "tuile" + (nouveaux[t.id] ? " nouveau" : "");
      appliqueNiveau(el, attente);
      el.setAttribute("aria-label", nomTicket(t) + ", toucher quand les plats partent");
      if (t.emporter) el.className += " emp";

      var lbl = document.createElement("div"); lbl.className = "lbl"; lbl.textContent = t.emporter ? (i === 0 ? "À EMPORTER · AU COMPTOIR" : "À EMPORTER") : (i === 0 ? "À SERVIR" : "ENSUITE");
      var num = document.createElement("div"); num.className = "num";
      num.textContent = t.table || "EMP";
      var pied = document.createElement("div"); pied.className = "pied";
      var a = document.createElement("span"); a.textContent = "Prêt depuis " + formatDuree(attente);
      pied.appendChild(a);
      if (i === 0) { var z = document.createElement("small"); z.textContent = "Toucher quand les plats partent"; pied.appendChild(z); }
      vivants.push({ el: el, txt: a, since: t.readyAt });
      if (verts.length > 1) {
        var o = document.createElement("div"); o.className = "ordre"; o.textContent = "#" + (i + 1);
        el.appendChild(o);
      }
      var tp = document.createElement("div");
      tp.className = "type " + (t.type === "dessert" ? "dessert" : "plat");
      tp.textContent = nomType(t).toUpperCase();
      el.appendChild(lbl); el.appendChild(tp); el.appendChild(num); el.appendChild(pied);

      el.addEventListener("click", function () {
        var copie = JSON.parse(JSON.stringify(Store.get().tickets[t.id]));
        var hk = Store.remove(t.id, true);
        Toast.show("Parti : " + nomTicket(t), function () { Store.restore(t.id, copie, hk); });
      });
      zone.appendChild(el);
    });

    // En préparation
    chips.innerHTML = "";
    chronosPrep = [];
    if (!prep.length) {
      var r = document.createElement("span"); r.className = "rien"; r.textContent = "aucune";
      chips.appendChild(r);
    }
    prep.forEach(function (t) {
      var ch = document.createElement("span"); ch.className = "chip" + (t.emporter ? " emp" : ""); ch.textContent = t.emporter ? courtTicket(t) : t.table;
      if (t.type === "dessert") { var dd = document.createElement("small"); dd.textContent = " dessert"; ch.appendChild(dd); ch.className += " dessert"; }
      var cr = document.createElement("span"); cr.className = "chrono";
      cr.textContent = formatDuree(now - t.createdAt);
      ch.appendChild(cr);
      chronosPrep.push({ el: cr, since: t.createdAt });
      chips.appendChild(ch);
    });

    renduServies();
  }

  // Dernières tables servies (en haut, pour les trous de mémoire)
  function renduServies() {
    var h = Store.servies();
    last.innerHTML = "";
    var lbl = document.createElement("span"); lbl.className = "lbl"; lbl.textContent = "Dernière servie";
    last.appendChild(lbl);
    if (!h.length) {
      var r = document.createElement("span"); r.className = "rien"; r.textContent = "aucune pour l'instant";
      last.appendChild(r);
      return;
    }
    var main = document.createElement("span"); main.className = "der";
    var b = document.createElement("b"); b.textContent = courtTicket(h[0]);
    var il = document.createElement("span"); il.className = "ilya"; il.id = "ilya";
    il.textContent = "il y a " + formatDuree(Store.now() - h[0].at);
    main.appendChild(b); main.appendChild(il);
    last.appendChild(main);
    if (h.length > 1) {
      var av = document.createElement("span"); av.className = "avant";
      av.textContent = "avant : " + h.slice(1, 4).map(courtTicket).join(" · ");
      last.appendChild(av);
    }
  }

  Store.onChange(function () { rendu(true); });
  setInterval(function () { majTemps(); majHeure(); }, 1000);
  majHeure();
  Store.start();
})();
