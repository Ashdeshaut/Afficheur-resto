// =============================================================
//  ÉCRAN CHEF
// =============================================================
(function () {
  var MAX = 3;
  var saisie = "";
  var emporter = false;
  var type = "plat";
  var bPlat = document.getElementById("btn-plat");
  var bDessert = document.getElementById("btn-dessert");
  var bEmp = document.getElementById("btn-emp");
  var lblSaisie = document.getElementById("lbl-saisie");
  var out = document.getElementById("saisie");
  var bPrep = document.getElementById("btn-prep");
  var bPret = document.getElementById("btn-pret");
  var liste = document.getElementById("liste");
  var servie = document.getElementById("servie");

  bindConnection(document.getElementById("conn"));

  function vibre() { if (navigator.vibrate) navigator.vibrate(15); }

  function majSaisie() {
    out.textContent = saisie || (emporter ? "" : "--");
    out.className = saisie ? "" : "vide";
    lblSaisie.textContent = emporter ? "À EMPORTER" : "TABLE";
    lblSaisie.className = emporter ? "emp" : "";
    bEmp.className = "emp-key" + (emporter ? " on" : "");
    bEmp.setAttribute("aria-pressed", emporter ? "true" : "false");
    bPrep.disabled = bPret.disabled = !(saisie || emporter);
    bPlat.className = "type-plat" + (type === "plat" ? " on" : "");
    bDessert.className = "type-dessert" + (type === "dessert" ? " on" : "");
    bPlat.setAttribute("aria-pressed", type === "plat" ? "true" : "false");
    bDessert.setAttribute("aria-pressed", type === "dessert" ? "true" : "false");
  }
  bPlat.addEventListener("click", function () { type = "plat"; vibre(); majSaisie(); });
  bDessert.addEventListener("click", function () { type = "dessert"; vibre(); majSaisie(); });
  function basculeEmporter() { emporter = !emporter; vibre(); majSaisie(); }
  bEmp.addEventListener("click", basculeEmporter);

  // Pavé numérique
  var touches = document.querySelectorAll(".pave [data-k]");
  for (var i = 0; i < touches.length; i++) {
    touches[i].addEventListener("click", function () {
      var k = this.getAttribute("data-k");
      vibre();
      if (k === "del") saisie = saisie.slice(0, -1);
      else if (saisie.length < MAX && !(saisie === "" && k === "0")) saisie += k;
      majSaisie();
    });
  }

  function envoyer(status) {
    if (!saisie && !emporter) return;
    var t = { table: saisie, emporter: emporter, type: type };
    Store.add(saisie, status, emporter, type);
    Toast.show((status === "pret" ? "Envoyé en VERT : " : "En préparation : ") + nomTicket(t));
    saisie = "";
    emporter = false;
    type = "plat";
    majSaisie();
  }
  bPrep.addEventListener("click", function () { envoyer("prep"); });
  bPret.addEventListener("click", function () { envoyer("pret"); });

  // Clavier physique (pratique pour tester sur ordi)
  document.addEventListener("keydown", function (e) {
    if (/^[0-9]$/.test(e.key)) { if (saisie.length < MAX && !(saisie === "" && e.key === "0")) saisie += e.key; majSaisie(); }
    else if (e.key === "Backspace") { saisie = saisie.slice(0, -1); majSaisie(); }
    else if (e.key === "Enter") envoyer("pret");
    else if (e.key === "e" || e.key === "E") basculeEmporter();
    else if (e.key === "d" || e.key === "D") { type = type === "dessert" ? "plat" : "dessert"; majSaisie(); }
  });

  // Liste des tickets en cours
  var timers = [];
  function majServie() {
    var h = Store.servies();
    servie.innerHTML = "";
    var l = document.createElement("span"); l.className = "lbl"; l.textContent = "Dernière servie";
    servie.appendChild(l);
    var v = document.createElement("b");
    v.textContent = h.length ? courtTicket(h[0]) + "  ·  il y a " + formatDuree(Store.now() - h[0].at) : "aucune";
    servie.appendChild(v);
    if (h.length > 1) {
      var av = document.createElement("span"); av.className = "avant";
      av.textContent = "avant : " + h.slice(1, 4).map(courtTicket).join(" · ");
      servie.appendChild(av);
    }
  }
  function majTemps() {
    majServie();
    var now = Store.now();
    timers.forEach(function (x) { x.el.textContent = formatDuree(now - x.since); });
  }
  function rendu() {
    var tickets = Store.list().sort(function (a, b) { return a.createdAt - b.createdAt; });
    timers = [];
    liste.innerHTML = "";
    var h = document.createElement("h2");
    h.textContent = "En cours (" + tickets.length + ")";
    liste.appendChild(h);
    if (!tickets.length) {
      var v = document.createElement("div"); v.className = "vide-liste";
      v.textContent = "Aucun ticket. Tape un numéro de table.";
      liste.appendChild(v);
      return;
    }
    var now = Store.now();
    tickets.forEach(function (t) {
      var row = document.createElement("div");
      row.className = "ligne " + t.status;

      var num = document.createElement("div"); num.className = "t" + (t.emporter ? " emp" : "");
      if (t.emporter) {
        var e1 = document.createElement("small"); e1.textContent = "EMP";
        num.appendChild(e1);
        if (t.table) num.appendChild(document.createTextNode(t.table));
      } else num.textContent = t.table;
      var st = document.createElement("div"); st.className = "s";
      var b = document.createElement("b");
      b.textContent = (t.status === "pret" ? "Prêt, au passe" : "En préparation");
      if (t.type === "dessert") { var tg = document.createElement("span"); tg.className = "tag-dessert"; tg.textContent = "Dessert"; b.appendChild(tg); }
      st.appendChild(b);
      var tm = document.createElement("span"); tm.className = "chrono";
      st.appendChild(tm);
      timers.push({ el: tm, since: t.status === "pret" ? t.readyAt : t.createdAt });

      var action = document.createElement("button"); action.type = "button";
      if (t.status === "prep") {
        action.className = "go"; action.textContent = "Prêt ✓";
        action.addEventListener("click", function () { vibre(); Store.setStatus(t.id, "pret"); });
      } else {
        action.className = "back"; action.textContent = "↩ Prépa";
        action.addEventListener("click", function () { Store.setStatus(t.id, "prep"); });
      }

      var x = document.createElement("button"); x.type = "button"; x.className = "x";
      x.setAttribute("aria-label", "Supprimer : " + nomTicket(t)); x.textContent = "✕";
      x.addEventListener("click", function () {
        var copie = JSON.parse(JSON.stringify(Store.get().tickets[t.id]));
        Store.remove(t.id, false);
        Toast.show("Supprimé : " + nomTicket(t), function () { Store.restore(t.id, copie, null); });
      });

      row.appendChild(num); row.appendChild(st); row.appendChild(action); row.appendChild(x);
      liste.appendChild(row);
    });
    majTemps();
  }

  // ---------- Réglages de la sonnerie ----------
  var panneau = document.getElementById("reglages");
  var listeSons = document.getElementById("liste-sons");
  var segRep = document.getElementById("seg-rep");

  function renduReglages() {
    var r = Store.reglages();
    listeSons.innerHTML = "";
    Sons.liste().forEach(function (s) {
      var ligne = document.createElement("div");
      ligne.className = "son-ligne" + (s.id === r.sonnerie ? " on" : "");
      var choix = document.createElement("button"); choix.type = "button"; choix.className = "son-choix";
      choix.setAttribute("aria-pressed", s.id === r.sonnerie ? "true" : "false");
      var b = document.createElement("b"); b.textContent = s.nom;
      var d = document.createElement("span"); d.textContent = s.desc;
      choix.appendChild(b); choix.appendChild(d);
      choix.addEventListener("click", function () {
        Store.setReglages({ sonnerie: s.id });
        Sons.jouer(s.id, 1);
      });
      var ecoute = document.createElement("button"); ecoute.type = "button"; ecoute.className = "son-ecoute";
      ecoute.setAttribute("aria-label", "Écouter " + s.nom); ecoute.textContent = "▶";
      ecoute.addEventListener("click", function () { Sons.jouer(s.id, 1); });
      ligne.appendChild(choix); ligne.appendChild(ecoute);
      listeSons.appendChild(ligne);
    });
    var bs = segRep.querySelectorAll("button");
    for (var i = 0; i < bs.length; i++) {
      var on = +bs[i].getAttribute("data-rep") === r.repetitions;
      bs[i].className = on ? "on" : "";
      bs[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  segRep.addEventListener("click", function (e) {
    var n = e.target.getAttribute && e.target.getAttribute("data-rep");
    if (n) Store.setReglages({ repetitions: +n });
  });
  document.getElementById("btn-reglages").addEventListener("click", function () {
    panneau.hidden = false; renduReglages();
  });
  document.getElementById("fermer-reglages").addEventListener("click", function () { panneau.hidden = true; });
  panneau.addEventListener("click", function (e) { if (e.target === panneau) panneau.hidden = true; });
  document.getElementById("tester-aff").addEventListener("click", function () {
    Store.setReglages({ test: Date.now() });
    Toast.show("L'afficheur va sonner (s'il a été démarré)");
  });

  Store.onChange(function () { if (!panneau.hidden) renduReglages(); });
  Store.onChange(rendu);
  setInterval(majTemps, 1000);
  majSaisie();
  Store.start();
})();
