(function () {
  var AREAS = {
    east: {
      name: "East Parking",
      zone: "A",
      walk: 3,
      rows: 6,
      cols: 8,
      seed: 7,
    },
    west: {
      name: "West Parking",
      zone: "B",
      walk: 8,
      rows: 4,
      cols: 8,
      seed: 3,
    },
  };
  var S, timer, walkT;
  var NAV = [
    "go-park",
    "open-map",
    "back-areas",
    "navigate",
    "map-back",
    "arrive",
    "remember",
    "logout",
  ];
  var FX = {};
  var PLATE_RE = /^([A-Z]{1,2})(\d{1,4})([A-Z]{1,3})$/;
  var EMAIL_RE = /^[a-z0-9._%+-]+@(binus\.ac\.id|binus\.edu)$/i;
  function load(k, d) {
    try {
      var v = localStorage.getItem("bp_" + k);
      return v === null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem("bp_" + k, JSON.stringify(v));
    } catch (e) {}
  }
  function fmtPlate(v) {
    var m = PLATE_RE.exec(String(v).toUpperCase().replace(/\s+/g, ""));
    return m ? m[1] + " " + m[2] + " " + m[3] : null;
  }
  function plateErr(v) {
    var s = String(v).toUpperCase().replace(/\s+/g, "");
    if (!s) return "Enter your plate number.";
    var m = /^([A-Z]*)(\d*)([A-Z]*)(.*)$/.exec(s);
    if (!m[1] || m[1].length > 2)
      return "Start with 1–2 region letters, e.g. B or AB.";
    if (!m[2]) return "Add 1–4 digits after the region code.";
    if (m[2].length > 4) return "Use at most 4 digits.";
    if (!m[3]) return "End with 1–3 series letters, e.g. BIN.";
    if (m[3].length > 3 || m[4])
      return "Use at most 3 series letters and no other characters.";
    return "Invalid plate format.";
  }
  function nameFrom(e) {
    return (
      e
        .split("@")[0]
        .split(/[._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (w) {
          return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        })
        .join(" ") || "Student"
    );
  }
  function checkPlate() {
    var i = document.getElementById("pl");
    if (!i) return;
    var f = fmtPlate(i.value),
      m = document.getElementById("plmsg"),
      b = document.getElementById("plsave");
    m.className = "err" + (f ? " ok" : "");
    m.textContent = f ? "Valid plate: " + f : plateErr(i.value);
    i.setAttribute("aria-invalid", f ? "false" : "true");
    b.disabled = !f;
    b.style.opacity = f ? 1 : 0.5;
  }
  function rnd(n) {
    var x = Math.sin(n) * 10000;
    return x - Math.floor(x);
  }
  function init() {
    S = {
      tab: "home",
      scr: "main",
      area: "east",
      sel: null,
      car: null,
      plate: load("plate", "B 1234 BIN"),
      user: load("user", null),
      loginErr: {},
      draft: "",
      toast: "",
      navPct: 0,
      back: false,
      slots: {},
    };
    Object.keys(AREAS).forEach(function (k) {
      var a = AREAS[k],
        arr = [];
      for (var i = 0; i < a.rows * a.cols; i++) {
        var r = rnd(a.seed * 31 + i * 7.3);
        arr.push(r < 0.52 ? "o" : r < 0.62 ? "u" : "a");
      }
      S.slots[k] = arr;
    });
    render({ enter: true });
  }
  function cnt(k) {
    var c = { a: 0, o: 0, u: 0 };
    S.slots[k].forEach(function (v) {
      c[v]++;
    });
    return c;
  }
  function dist(k, i) {
    var a = AREAS[k];
    return 40 + (i % a.cols) * 8 + Math.floor(i / a.cols) * 6 + a.walk * 6;
  }
  function sid(k, i) {
    return AREAS[k].zone + "-" + (i + 1);
  }
  function best() {
    var b = "east",
      m = -1;
    Object.keys(AREAS).forEach(function (k) {
      var c = cnt(k);
      if (c.a > m) {
        m = c.a;
        b = k;
      }
    });
    return b;
  }
  function ico(n) {
    var p = {
      home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
      park: '<circle cx="12" cy="12" r="9"/><path d="M10 16V8h3a2.5 2.5 0 010 5h-3"/>',
      car: '<path d="M5 16l1.5-5a2 2 0 011.9-1.4h7.2a2 2 0 011.9 1.4L19 16M4 16h16v3H4zM7 19v1.5M17 19v1.5"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    };
    return '<svg viewBox="0 0 24 24">' + p[n] + "</svg>";
  }
  var LOGO =
    '<span class="logo"><svg viewBox="0 0 24 24"><path d="M5 15l1.4-4.4A2 2 0 018.3 9.2h7.4a2 2 0 011.9 1.4L19 15v4h-2v-1.5H7V19H5zM7.5 14a1 1 0 100 2 1 1 0 000-2zm9 0a1 1 0 100 2 1 1 0 000-2z"/></svg><i></i></span>';
  function brand() {
    return '<div class="brand">' + LOGO + "BINUS PARK</div>";
  }
  function areaCard(k, pick) {
    var a = AREAS[k],
      c = cnt(k),
      tot = a.rows * a.cols,
      pct = Math.round((c.a / (c.a + c.o || 1)) * 100);
    var b =
      k === best()
        ? '<span class="badge">Best choice</span>'
        : c.a / tot < 0.25
          ? '<span class="badge w">Filling fast</span>'
          : "";
    return (
      '<button class="card' +
      (pick && S.area === k ? " pick" : "") +
      '" data-act="area" data-k="' +
      k +
      '"><div class="row"><div><div class="ttl">' +
      a.name +
      '</div><div class="meta">' +
      a.walk +
      " min walk from your drop-off</div></div>" +
      b +
      '</div><div class="stats"><div><b style="color:var(--ok)">' +
      c.a +
      '</b><span>Available</span></div><div><b style="color:var(--bad)">' +
      c.o +
      "</b><span>Occupied</span></div><div><b>" +
      tot +
      '</b><span>Total</span></div></div><div class="bar"><i style="width:' +
      pct +
      '%"></i></div></button>'
    );
  }
  function login() {
    var e = S.loginErr;
    return (
      '<div class="login">' +
      brand() +
      '<h2>Sign in</h2><p class="sub">Use your BINUS campus email to find and save your parking spot.</p><form id="lf" novalidate><label for="em">BINUS email</label><input id="em" type="email" inputmode="email" autocomplete="username" spellcheck="false" placeholder="firstname.lastname@binus.ac.id" value="' +
      esc(S.draft) +
      '" aria-invalid="' +
      (e.em ? "true" : "false") +
      '"><div class="err">' +
      (e.em || "") +
      '</div><label for="pw">Password (Don`t Use Real Password)</label><div class="pw"><input id="pw" type="password" autocomplete="current-password" placeholder="At least 8 characters" aria-invalid="' +
      (e.pw ? "true" : "false") +
      '"><button type="button" class="eye" data-act="togglepw" aria-label="Show password">Show</button></div><div class="err">' +
      (e.pw || "") +
      '</div><button class="cta" type="submit" style="margin-top:14px">Sign in</button></form><p class="meta center" style="margin-top:14px;line-height:1.5">Prototype only: no real authentication. Your password is never stored.</p></div>'
    );
  }
  function home() {
    var t = 0;
    Object.keys(AREAS).forEach(function (k) {
      t += cnt(k).a;
    });
    return (
      brand() +
      '<div class="hgrid"><div class="hero"><span class="live"><i></i>Live counter</span><div class="big">' +
      t +
      "</div><small>free spaces across campus right now</small></div><div><h2>Hi, " +
      esc(S.user.name.split(" ")[0]) +
      '.<br>Running late?</h2><p class="sub">See where there’s space before you get to the gate.</p>' +
      areaCard(best()) +
      '<button class="cta" data-act="go-park">Find parking</button></div></div>'
    );
  }
  function park() {
    if (S.scr === "map") return mapScr();
    if (S.scr === "nav") return navScr();
    if (S.scr === "done") return doneScr();
    return (
      brand() +
      '<div class="step">Step 1 of 3</div><h2>Choose a parking area</h2><p class="sub">Pick the best option based on live availability and walking distance.</p>' +
      '<div class="agrid">' +
      Object.keys(AREAS)
        .map(function (k) {
          return areaCard(k, true);
        })
        .join("") +
      '</div><button class="cta" data-act="open-map">Continue to ' +
      AREAS[S.area].name +
      "</button>"
    );
  }
  function mapScr() {
    var a = AREAS[S.area],
      c = cnt(S.area),
      sl = S.slots[S.area],
      cells = "";
    sl.forEach(function (v, i) {
      var me = S.car && S.car.k === S.area && S.car.i === i;
      cells +=
        '<button class="s ' +
        (me ? "me" : v) +
        (S.sel === i ? " sel" : "") +
        '" ' +
        (v === "a" ? 'data-act="slot" data-i="' + i + '"' : "disabled") +
        ' aria-label="Spot ' +
        sid(S.area, i) +
        (v === "a" ? " available" : v === "o" ? " occupied" : " unavailable") +
        '">' +
        (i + 1) +
        "</button>";
    });
    var sh = "";
    if (S.sel !== null)
      sh =
        '<div class="sheet' +
        (FX.pop ? " pop" : "") +
        '"><div class="row"><div class="ttl" style="font-size:17px">Parking Spot ' +
        sid(S.area, S.sel) +
        '</div><span class="badge">Available</span></div><div class="kv"><div>Parking area<b>' +
        a.name +
        "</b></div><div>Zone<b>Zone " +
        a.zone +
        "</b></div><div>Distance<b>≈ " +
        dist(S.area, S.sel) +
        " m away</b></div><div>Walk to class<b>" +
        a.walk +
        ' min</b></div></div><button class="cta" data-act="navigate">Navigate to spot</button><button class="cta alt" data-act="clear" style="margin-top:8px">Choose another spot</button></div>';
    return (
      '<button class="meta" data-act="back-areas" style="margin-bottom:8px;font-weight:600">‹ Areas</button><div class="step">Step 2 of 3</div><h2>' +
      a.name +
      '</h2><p class="sub">' +
      c.a +
      ' spaces available. Tap a green spot.</p><div class="legend"><span style="--c:var(--ok)">Available</span><span style="--c:var(--bad)">Occupied</span><span style="--c:var(--off)">Unavailable</span></div><div class="lot"><div class="entry">ENTRY</div><div class="grid" style="grid-template-columns:repeat(' +
      a.cols +
      ',1fr)">' +
      cells +
      "</div></div>" +
      (S.sel !== null
        ? '<div class="spacer" style="height:240px"></div>'
        : "") +
      sh
    );
  }
  function navScr() {
    var d = dist(S.area, S.sel),
      left = Math.max(0, Math.round(d * (1 - S.navPct / 100)));
    return (
      '<div class="step">Step 3 of 3</div><h2>Heading to ' +
      sid(S.area, S.sel) +
      '</h2><p class="sub">' +
      AREAS[S.area].name +
      ", Zone " +
      AREAS[S.area].zone +
      '. Follow the lane markers.</p><div class="nav"><div class="d">' +
      left +
      ' m</div><div class="meta">to your spot</div><div class="track"><i style="width:' +
      S.navPct +
      '%"></i></div><div class="meta">' +
      (S.navPct >= 100 ? "You have arrived" : "Driving in…") +
      '</div></div><button class="cta" data-act="arrive"' +
      (S.navPct < 100 ? ' disabled style="opacity:.5"' : "") +
      '>I’ve parked here</button><button class="cta alt" data-act="map-back" style="margin-top:8px">Cancel</button>'
    );
  }
  function doneScr() {
    var c = S.car;
    return (
      '<div class="center"><div class="ico">✓</div><div class="step">Parking complete</div><h2>Your car is parked!</h2><p class="sub">We’ll keep your parking details safe so you can easily find your way back.</p></div><div class="card"><div class="kv" style="grid-template-columns:1fr 1fr 1fr"><div>Spot<b>' +
      sid(c.k, c.i) +
      "</b></div><div>Zone<b>" +
      AREAS[c.k].zone +
      "</b></div><div>Parked at<b>" +
      c.t +
      '</b></div></div><div class="meta">' +
      AREAS[c.k].name +
      '</div></div><button class="cta" data-act="remember">Remember my spot</button><button class="cta alt" data-act="find" style="margin-top:8px">Navigate back to my car</button>'
    );
  }
  function mycar() {
    if (!S.car)
      return (
        brand() +
        '<h2>No car parked</h2><p class="sub">Park through BINUS PARK and your spot will show up here.</p><button class="cta" data-act="go-park">Find parking</button>'
      );
    var c = S.car,
      sh = "";
    if (S.back)
      sh =
        '<div class="sheet' +
        (FX.pop ? " pop" : "") +
        '"><div class="ttl" style="font-size:17px">Walking to ' +
        sid(c.k, c.i) +
        '</div><div class="kv"><div>Distance<b>≈ ' +
        dist(c.k, c.i) +
        " m</b></div><div>Walking time<b>≈ " +
        Math.ceil(dist(c.k, c.i) / 70) +
        ' min</b></div></div><p class="meta">From the building exit, head to ' +
        AREAS[c.k].name +
        ", Zone " +
        AREAS[c.k].zone +
        ", then follow the numbers to " +
        (c.i + 1) +
        '.</p><button class="cta alt" data-act="closeback" style="margin-top:12px">Close</button></div>';
    return (
      brand() +
      '<div class="center"><div class="ico" style="background:var(--card);color:var(--blue)">' +
      ico("car").replace("<svg", '<svg style="width:32px;height:32px"') +
      '</div><h2>Your car is parked</h2><p class="sub">Your latest saved parking location is ready whenever you need it.</p></div><div class="card"><div class="meta">Your parking spot</div><div class="ttl" style="font-size:22px;margin:2px 0 10px">Spot ' +
      sid(c.k, c.i) +
      '</div><div class="kv" style="margin:0"><div>Parking area<b>' +
      AREAS[c.k].name +
      "</b></div><div>Zone<b>" +
      AREAS[c.k].zone +
      "</b></div><div>Parked at<b>" +
      c.t +
      "</b></div><div>Registered vehicle<b>" +
      esc(S.plate) +
      '</b></div></div></div><button class="cta" data-act="find">Navigate back to my car</button><button class="cta alt" data-act="leave" style="margin-top:8px">I’m leaving, free this spot</button>' +
      sh
    );
  }
  function profile() {
    var u = S.user;
    return (
      brand() +
      '<h2>Profile</h2><p class="sub">' +
      esc(u.name) +
      " · " +
      esc(u.email) +
      '</p><div class="card"><label for="pl" style="margin-top:0">Registered plate</label><input id="pl" value="' +
      esc(S.plate) +
      '" maxlength="12" autocomplete="off" spellcheck="false" placeholder="B 1234 BIN" aria-describedby="plmsg"><div id="plmsg" class="err" role="status"></div><button class="cta" id="plsave" data-act="saveplate" style="margin-top:6px">Save plate</button><p class="meta" style="margin-top:10px;line-height:1.5">Format: 1–2 letters (region), 1–4 digits (number), 1–3 letters (series). Examples: B 1234 BIN, AB 56 CD.</p></div><div class="card"><div class="row"><div class="ttl">Dark mode</div><button class="badge" data-act="theme" style="cursor:pointer">Toggle</button></div></div><button class="cta alt" data-act="logout">Sign out</button>'
    );
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function render(o) {
    FX = o || {};
    FX.tin = S.tin;
    S.tin = false;
    var tb = document.getElementById("tabs");
    if (!S.user) {
      tb.style.display = "none";
      document.getElementById("app").innerHTML =
        '<div class="pg' +
        (FX.enter ? " enter" : "") +
        '">' +
        login() +
        "</div>";
      return;
    }
    tb.style.display = "";
    var h =
      S.tab === "home"
        ? home()
        : S.tab === "park"
          ? park()
          : S.tab === "car"
            ? mycar()
            : profile();
    var app = document.getElementById("app"),
      top = app.scrollTop;
    app.innerHTML =
      '<div class="pg' +
      (FX.enter ? " enter" : "") +
      '">' +
      h +
      "</div>" +
      (S.toast
        ? '<div class="toast' +
          (FX.tin ? " tin" : "") +
          '">' +
          esc(S.toast) +
          "</div>"
        : "");
    app.scrollTop = FX.enter ? 0 : top;
    var T = [
        ["home", "Home"],
        ["park", "Parking"],
        ["car", "My Car"],
        ["user", "Profile"],
      ],
      map = { home: "home", park: "park", car: "car", user: "user" };
    document.getElementById("tabs").innerHTML =
      '<div class="sb-brand">' +
      LOGO +
      "BINUS PARK</div>" +
      T.map(function (t) {
        var key = t[0] === "user" ? "profile" : t[0];
        return (
          '<button data-tab="' +
          key +
          '" class="' +
          (S.tab === key ? "on" : "") +
          '" aria-label="' +
          t[1] +
          '">' +
          ico(map[t[0]]) +
          t[1] +
          "</button>"
        );
      }).join("");
    if (S.tab === "profile") checkPlate();
  }
  function toast(m, defer) {
    S.toast = m;
    S.tin = true;
    if (!defer) render();
    setTimeout(function () {
      S.toast = "";
      var t = document.querySelector(".toast");
      if (t) t.remove();
    }, 2200);
  }
  function nowT() {
    var d = new Date();
    return d.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  document.addEventListener("click", function (e) {
    var tb = e.target.closest("[data-tab]");
    if (tb) {
      S.tab = tb.dataset.tab;
      if (S.tab === "park" && S.scr === "nav") {
      }
      S.back = false;
      render({ enter: true });
      return;
    }
    var b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    var a = b.dataset.act;
    if (a === "togglepw") {
      var p = document.getElementById("pw"),
        sh = p.type === "password";
      p.type = sh ? "text" : "password";
      b.textContent = sh ? "Hide" : "Show";
      b.setAttribute("aria-label", sh ? "Hide password" : "Show password");
      return;
    }
    var pt = S.tab;
    if (a === "go-park") {
      S.tab = "park";
      S.scr = "main";
    } else if (a === "area") {
      S.area = b.dataset.k;
    } else if (a === "open-map") {
      S.scr = "map";
      S.sel = null;
    } else if (a === "back-areas") {
      S.scr = "main";
      S.sel = null;
    } else if (a === "slot") {
      S.sel = +b.dataset.i;
    } else if (a === "clear") {
      S.sel = null;
    } else if (a === "navigate") {
      S.scr = "nav";
      S.navPct = 0;
      clearInterval(walkT);
      walkT = setInterval(function () {
        S.navPct = Math.min(100, S.navPct + 10);
        if (S.navPct >= 100) clearInterval(walkT);
        if (S.scr === "nav") render();
      }, 400);
    } else if (a === "map-back") {
      clearInterval(walkT);
      S.scr = "map";
    } else if (a === "arrive") {
      S.slots[S.area][S.sel] = "o";
      S.car = { k: S.area, i: S.sel, t: nowT() };
      S.sel = null;
      S.scr = "done";
    } else if (a === "remember") {
      S.tab = "car";
      S.scr = "main";
      toast("Spot saved to My Car", 1);
    } else if (a === "find") {
      S.tab = "car";
      S.back = true;
    } else if (a === "closeback") {
      S.back = false;
    } else if (a === "saveplate") {
      var f = fmtPlate(document.getElementById("pl").value);
      if (!f) return;
      S.plate = f;
      save("plate", f);
      toast("Plate saved: " + f);
      return;
    } else if (a === "logout") {
      S.user = null;
      save("user", null);
      S.car = null;
      S.tab = "home";
      S.scr = "main";
      S.sel = null;
      S.back = false;
      S.loginErr = {};
    } else if (a === "leave") {
      S.slots[S.car.k][S.car.i] = "a";
      S.car = null;
      S.back = false;
      toast("Spot is free again", 1);
    } else if (a === "theme") {
      var r = document.documentElement,
        dk =
          r.dataset.theme === "dark" ||
          (!r.dataset.theme &&
            matchMedia("(prefers-color-scheme:dark)").matches);
      r.dataset.theme = dk ? "light" : "dark";
    }
    render({
      enter: NAV.indexOf(a) > -1 || S.tab !== pt,
      pop: a === "slot" || a === "find",
    });
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "pl") {
      e.target.value = e.target.value.toUpperCase();
      checkPlate();
    }
  });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "lf") return;
    e.preventDefault();
    var em = document.getElementById("em").value.trim(),
      pw = document.getElementById("pw").value,
      err = {};
    S.draft = em;
    if (!em) err.em = "Enter your BINUS email.";
    else if (!EMAIL_RE.test(em))
      err.em = "Use your campus email ending in @binus.ac.id.";
    if (!pw) err.pw = "Enter your password.";
    else if (pw.length < 8) err.pw = "Password must be at least 8 characters.";
    S.loginErr = err;
    if (!Object.keys(err).length) {
      S.user = { email: em.toLowerCase(), name: nameFrom(em) };
      save("user", S.user);
      S.draft = "";
      S.tab = "home";
      S.scr = "main";
    }
    render({ enter: !Object.keys(err).length });
  });
  timer = setInterval(function () {
    if (!S.user || S.tab === "profile") return;
    var ks = Object.keys(AREAS),
      k = ks[Math.floor(Math.random() * ks.length)],
      sl = S.slots[k],
      i = Math.floor(Math.random() * sl.length);
    if (S.car && S.car.k === k && S.car.i === i) return;
    if (S.sel !== null && S.area === k && S.sel === i) return;
    if (sl[i] === "a") sl[i] = "o";
    else if (sl[i] === "o") sl[i] = "a";
    else return;
    var ae = document.activeElement;
    if (ae && ae.id === "pl") return;
    if (S.scr === "nav") return;
    render();
  }, 3500);
  init();
})();
