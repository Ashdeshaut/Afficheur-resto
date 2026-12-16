// =============================================================
//  STORE — état partagé entre l'iPhone du chef et l'afficheur
//  Deux moteurs avec la même interface :
//   - Firebase Realtime Database (au resto)
//   - localStorage (démo, même navigateur)
//
//  État : { tickets:    { id: {table, status: "prep"|"pret", createdAt, readyAt} },
//           historique: { id: {table, at} }   ← tables servies (les 10 dernières) }
// =============================================================

var Store = (function () {
  var listeners = [];
  var connListeners = [];
  var state = { tickets: {}, historique: {}, reglages: {} };
  var HISTO_MAX = 10;
  var connected = false;
  var offset = 0; // décalage horloge serveur (Firebase)
  var engine = null;

  function emit() {
    for (var i = 0; i < listeners.length; i++) listeners[i](state);
  }
  function emitConn() {
    for (var i = 0; i < connListeners.length; i++) connListeners[i](connected, engine ? engine.name : "");
  }
  function normalize(v) {
    v = v || {};
    return { tickets: v.tickets || {}, historique: v.historique || {}, reglages: v.reglages || {} };
  }
  // clés de l'historique, de la plus ancienne à la plus récente
  function oldest(h) {
    return Object.keys(h).sort(function (a, b) { return (h[a].at || 0) - (h[b].at || 0); });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---------- Moteur démo (localStorage) ----------
  var LocalEngine = {
    name: "démo",
    key: "passeplat-" + SALLE,
    start: function () {
      var self = this;
      this.read();
      window.addEventListener("storage", function (e) {
        if (e.key === self.key) { self.read(); emit(); }
      });
      connected = true; emitConn(); emit();
    },
    read: function () {
      try { state = normalize(JSON.parse(localStorage.getItem(this.key))); }
      catch (e) { state = normalize(null); }
    },
    write: function () {
      try { localStorage.setItem(this.key, JSON.stringify(state)); } catch (e) {}
      emit();
    },
    add: function (table, status, emporter, type) {
      var now = Date.now();
      state.tickets[uid()] = { table: table, emporter: !!emporter, type: type || "plat", status: status, createdAt: now, readyAt: status === "pret" ? now : 0 };
      this.write();
    },
    setStatus: function (id, status) {
      var t = state.tickets[id]; if (!t) return;
      t.status = status; t.readyAt = status === "pret" ? Date.now() : 0;
      this.write();
    },
    remove: function (id, servie) {
      var t = state.tickets[id]; if (!t) return null;
      delete state.tickets[id];
      var hk = null;
      if (servie) {
        hk = uid();
        state.historique[hk] = { table: t.table, emporter: !!t.emporter, type: t.type || "plat", at: Date.now() };
        var keys = oldest(state.historique);
        while (keys.length > HISTO_MAX) delete state.historique[keys.shift()];
      }
      this.write();
      return hk;
    },
    setReglages: function (r) {
      for (var k in r) if (r.hasOwnProperty(k)) state.reglages[k] = r[k];
      this.write();
    },
    restore: function (id, ticket, hk) {
      state.tickets[id] = ticket;
      if (hk) delete state.historique[hk];
      this.write();
    }
  };

  // ---------- Moteur Firebase ----------
  var FirebaseEngine = {
    name: "Firebase",
    start: function () {
      firebase.initializeApp(FIREBASE_CONFIG);
      var db = firebase.database();
      var base = db.ref("salles/" + SALLE);
      this.base = base;
      var TS = firebase.database.ServerValue.TIMESTAMP;
      this.TS = TS;

      db.ref(".info/serverTimeOffset").on("value", function (s) { offset = s.val() || 0; });
      db.ref(".info/connected").on("value", function (s) { connected = !!s.val(); emitConn(); });

      firebase.auth().signInAnonymously().catch(function (e) {
        console.error(e);
        alertBanner("Connexion Firebase refusée : active la connexion « Anonyme » dans la console Firebase.");
      });
      firebase.auth().onAuthStateChanged(function (user) {
        if (!user) return;
        base.on("value", function (snap) { state = normalize(snap.val()); emit(); });
      });
    },
    add: function (table, status, emporter, type) {
      this.base.child("tickets").push({ table: table, emporter: !!emporter, type: type || "plat", status: status, createdAt: this.TS, readyAt: status === "pret" ? this.TS : 0 });
    },
    setStatus: function (id, status) {
      this.base.child("tickets/" + id).update({ status: status, readyAt: status === "pret" ? this.TS : 0 });
    },
    remove: function (id, servie) {
      var t = state.tickets[id]; if (!t) return null;
      var up = {}, hk = null;
      up["tickets/" + id] = null;
      if (servie) {
        hk = this.base.child("historique").push().key;
        up["historique/" + hk] = { table: t.table, emporter: !!t.emporter, type: t.type || "plat", at: this.TS };
        var keys = oldest(state.historique);
        while (keys.length >= HISTO_MAX) up["historique/" + keys.shift()] = null;
      }
      this.base.update(up);
      return hk;
    },
    setReglages: function (r) {
      this.base.child("reglages").update(r);
    },
    restore: function (id, ticket, hk) {
      var up = {};
      up["tickets/" + id] = ticket;
      if (hk) up["historique/" + hk] = null;
      this.base.update(up);
    }
  };

  function alertBanner(msg) {
    var b = document.createElement("div");
    b.className = "banner";
    b.textContent = msg;
    document.body.appendChild(b);
  }

  function loadScript(src) {
    return new Promise(function (ok, ko) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = ko;
      document.head.appendChild(s);
    });
  }

  function start() {
    if (FIREBASE_CONFIG) {
      var v = "10.12.2", root = "https://www.gstatic.com/firebasejs/" + v + "/";
      loadScript(root + "firebase-app-compat.js")
        .then(function () { return loadScript(root + "firebase-auth-compat.js"); })
        .then(function () { return loadScript(root + "firebase-database-compat.js"); })
        .then(function () { engine = FirebaseEngine; engine.start(); })
        .catch(function () {
          alertBanner("Impossible de charger Firebase (pas d'internet ?). Mode démo activé.");
          engine = LocalEngine; engine.start();
        });
    } else {
      engine = LocalEngine; engine.start();
    }
  }

  return {
    start: start,
    onChange: function (fn) { listeners.push(fn); fn(state); },
    onConnection: function (fn) { connListeners.push(fn); fn(connected, engine ? engine.name : ""); },
    now: function () { return Date.now() + offset; },
    add: function (table, status, emporter, type) { if (engine) engine.add(table, status, emporter, type); },
    setStatus: function (id, status) { if (engine) engine.setStatus(id, status); },
    remove: function (id, servie) { return engine ? engine.remove(id, servie) : null; },
    restore: function (id, ticket, hk) { if (engine) engine.restore(id, ticket, hk); },
    setReglages: function (r) { if (engine) engine.setReglages(r); },
    reglages: function () {
      var r = state.reglages || {};
      return { sonnerie: r.sonnerie || "dingdong", repetitions: r.repetitions || 2, test: r.test || 0 };
    },
    // Tables servies, la plus récente d'abord
    servies: function () {
      var h = state.historique;
      return oldest(h).reverse().map(function (k) { return { table: h[k].table, emporter: !!h[k].emporter, type: h[k].type || "plat", at: h[k].at || 0 }; });
    },
    get: function () { return state; },
    // Liste triée : les plus anciens d'abord
    list: function (status) {
      var out = [], t = state.tickets;
      for (var id in t) {
        if (!t.hasOwnProperty(id)) continue;
        if (status && t[id].status !== status) continue;
        out.push({ id: id, table: t[id].table, emporter: !!t[id].emporter, type: t[id].type || "plat", status: t[id].status, createdAt: t[id].createdAt || 0, readyAt: t[id].readyAt || 0 });
      }
      out.sort(function (a, b) {
        var ka = a.status === "pret" ? a.readyAt : a.createdAt;
        var kb = b.status === "pret" ? b.readyAt : b.createdAt;
        return ka - kb;
      });
      return out;
    }
  };
})();

// ---------- Petits outils communs ----------
// Noms affichés : "Table 12", "À emporter 3", "T12", "EMP 3"
function nomTicket(t) {
  var n = t.emporter ? "À emporter" + (t.table ? " " + t.table : "") : "Table " + t.table;
  return n + (t.type === "dessert" ? " · Dessert" : " · Plat");
}
function nomType(t) { return t.type === "dessert" ? "Dessert" : "Plat"; }
function courtTicket(t) {
  if (t.emporter) return "EMP" + (t.table ? " " + t.table : "");
  return "T" + t.table;
}
function formatDuree(ms) {
  var s = Math.max(0, Math.floor(ms / 1000));
  var m = Math.floor(s / 60);
  s = s % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

// Toast avec bouton Annuler
var Toast = (function () {
  var el, txt, btn, timer, undoFn;
  function ensure() {
    if (el) return;
    el = document.createElement("div"); el.className = "toast";
    txt = document.createElement("span");
    btn = document.createElement("button"); btn.type = "button"; btn.textContent = "Annuler";
    btn.addEventListener("click", function () { if (undoFn) undoFn(); hide(); });
    el.appendChild(txt); el.appendChild(btn);
    document.body.appendChild(el);
  }
  function hide() { if (el) el.classList.remove("show"); undoFn = null; }
  return {
    show: function (message, undo) {
      ensure();
      txt.textContent = message;
      undoFn = undo || null;
      btn.style.display = undo ? "" : "none";
      el.classList.add("show");
      clearTimeout(timer);
      timer = setTimeout(hide, 5000);
    }
  };
})();

// Statut de connexion dans un élément
function bindConnection(el) {
  Store.onConnection(function (ok, name) {
    el.className = "conn " + (ok ? "ok" : "ko");
    el.textContent = ok ? (name === "démo" ? "Mode démo" : "Connecté") : "Hors ligne";
  });
}
