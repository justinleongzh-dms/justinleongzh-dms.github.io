// The hairpin you can run the experiment on: a 3D model, a flat drawing and a bar for each position.
// All numbers in it are made up for teaching.
const H = {};
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  H.el = function (tag, attrs, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) { if (attrs[k] !== undefined && attrs[k] !== null) { e.setAttribute(k, attrs[k]); } }
    if (text !== undefined) { e.textContent = text; }
    return e;
  };
  H.h = function (tag, attrs, html) {
    var e = document.createElement(tag), k;
    for (k in attrs) { if (attrs[k] !== undefined && attrs[k] !== null) { e.setAttribute(k, attrs[k]); } }
    if (html !== undefined) { e.innerHTML = html; }
    return e;
  };
  H.clear = function (node) { while (node.firstChild) { node.removeChild(node.firstChild); } };
  H.$ = function (id) { return document.getElementById(id); };
  H.all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  H.fmt = function (n) { return n.toLocaleString("en-US"); };
  H.press = function (node, fn) {
    node.addEventListener("click", fn);
    node.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fn(ev); }
    });
  };
  H.calm = function () { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  H.seg = function (node, fn) {
    var btns = H.all("button", node);
    var ind = H.h("span", { "class": "ind", "aria-hidden": "true" });
    node.insertBefore(ind, node.firstChild);
    function place() {
      var b = node.querySelector('button[aria-pressed="true"]'); if (!b) { return; }
      ind.style.width = b.offsetWidth + "px"; ind.style.height = b.offsetHeight + "px";
      ind.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)";
    }
    function pick(v, quiet) {
      btns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-v") === v ? "true" : "false"); });
      place(); if (!quiet) { fn(v); }
    }
    btns.forEach(function (b) {
      b.type = "button";
      b.addEventListener("click", function () { pick(b.getAttribute("data-v")); });
    });
    ind.style.transition = "none"; place();
    requestAnimationFrame(function () { requestAnimationFrame(function () { ind.style.transition = ""; }); });
    window.addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(place); }
    return { pick: pick, place: place };
  };
  H.tip = (function () {
    var node = null;
    return {
      show: function (target, html, alt) {
        if (!node) { node = H.h("div", { "class": "tip", role: "tooltip" }); document.body.appendChild(node); }
        node.innerHTML = html; node.hidden = false;
        var r = target.getBoundingClientRect(), r2 = alt ? alt.getBoundingClientRect() : r;
        var x = r2.left + r2.width / 2, half = node.offsetWidth / 2;
        x = Math.max(half + 8, Math.min(window.innerWidth - half - 8, x));
        node.style.left = (x + window.scrollX) + "px";
        node.style.top = (Math.min(r.top, r2.top + r2.height) + window.scrollY - 9) + "px";
      },
      hide: function () { if (node) { node.hidden = true; } }
    };
  })();
  /* a mouse leaves at once; after a tap the label stays until the next tap */
  var tapped = null;
  H.leave = function (ev, off) { if (ev.pointerType === "mouse") { off(); } else { tapped = off; } };
  document.addEventListener("pointerdown", function () { if (tapped) { tapped(); tapped = null; } }, true);
  /* ---------- the teaching hairpin ---------- */
  /* 16 bases: a stem of 5 base pairs and a loop of 6. Positions count from 0, as in the lab's data. */
  var seq = "GGCACAACAUAGUGCC".split("");
  var pairs = { 0: 15, 1: 14, 2: 13, 3: 12, 4: 11, 15: 0, 14: 1, 13: 2, 12: 3, 11: 4 };
  var pos = [];
  (function () {
    var i, cx = 160, cy = 92, R = 58, a0 = 121, step = 298 / 7, a;
    for (i = 0; i < 5; i++) { pos[i] = { x: 130, y: 302 - i * 40 }; pos[15 - i] = { x: 190, y: 302 - i * 40 }; }
    for (i = 1; i <= 6; i++) { a = (a0 + step * i) * Math.PI / 180; pos[4 + i] = { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }; }
  })();
  H.hp = {
    seq: seq, pairs: pairs, pos: pos,
    names: { A: "adenine", C: "cytosine", G: "guanine", U: "uracil" },
    isAC: function (i, s) { s = s || seq; return s[i] === "A" || s[i] === "C"; },
    isPaired: function (i) { return pairs[i] !== undefined; },
    /* made-up teaching values. mode is "none", "dms" or "lig" */
    react: function (i, mode) {
      if (!H.hp.isAC(i)) { return null; }
      if (mode === "none") { return 0.002; }
      if (H.hp.isPaired(i)) { return 0.004; }
      if (mode === "lig" && (i === 5 || i === 6)) { return 0.012; }
      return seq[i] === "A" ? 0.05 : 0.035;
    },
    /* the class that colours a base for a reactivity value */
    shade: function (r) { return r === null ? "na" : (r >= 0.03 ? "hi" : (r >= 0.01 ? "mid" : "lo")); }
  };

  /* H.hairpin(svg, o) draws the hairpin once and returns { set, fold }.
     o: { seq: other 16 bases for the same shape, onPick(i), open: start with the stem unzipped }
     set({ cls(i) -> "na" | "lo" | "mid" | "hi" | "sel" | "ok" | "bad" (space separated), marks(i) -> bool, ligand: bool })
     fold(open, animate) zips or unzips the stem, one base pair after another. */
  H.hairpin = function (svg, o) {
    o = o || {};
    var el = H.el, S = o.seq || seq, i;
    var open = [0, 0, 0, 0, 0];            /* how far each base pair is pulled apart: 0 closed, 1 open */
    if (o.open) { open = [1, 1, 1, 1, 1]; }
    H.clear(svg);
    svg.setAttribute("viewBox", "0 0 320 344");
    svg.classList.add("hp");
    var bb = el("path", { "class": "bb" }); svg.appendChild(bb);
    var pairLines = [];
    for (i = 0; i < 5; i++) { pairLines[i] = el("line", { "class": "pair", y1: pos[i].y, y2: pos[i].y }); svg.appendChild(pairLines[i]); }
    var end5 = el("text", { "class": "end", y: 336, "text-anchor": "middle" }, "5' end");
    var end3 = el("text", { "class": "end", y: 336, "text-anchor": "middle" }, "3' end");
    svg.appendChild(end5); svg.appendChild(end3);
    var lig = el("g", { "class": "ligand" });
    lig.appendChild(el("circle", { cx: 160, cy: 92, r: 22 }));
    lig.appendChild(el("text", { x: 160, y: 96 }, "ligand"));
    svg.appendChild(lig);
    var gs = [];
    S.forEach(function (b, k) {
      var p = pos[k];
      var g = el("g", o.onPick ? { "class": "hit", tabindex: 0, role: "button", "aria-label": "Position " + k + ", base " + b } : {});
      g.appendChild(el("circle", { "class": "base", r: 15 }));
      g.appendChild(el("text", { "class": "ltr", y: 5 }, b));
      var side = H.hp.isPaired(k) ? (k <= 4 ? -25 : 25) : (p.x < 160 ? -25 : 25);
      g.appendChild(el("text", { "class": "idx", x: side, y: 4 }, String(k)));
      var dx = (p.x - 160) / 58, dy = (p.y - 92) / 58 - 1.2, d = Math.sqrt(dx * dx + dy * dy) || 1;
      g.appendChild(el("circle", { "class": "mk", cx: dx / d * 17, cy: dy / d * 17, r: 6.5 }));
      if (o.onPick) { H.press(g, function () { o.onPick(k); }); }
      g.addEventListener("pointerenter", function () { hover(k, g); });
      g.addEventListener("pointerleave", function (ev) { H.leave(ev, function () { hover(null); }); });
      svg.appendChild(g); gs.push(g);
    });
    var hoverFns = [];
    function describe(k) {
      var pr = pairs[k];
      return "<b>Position " + k + " · " + S[k] + "</b>" + H.hp.names[S[k]] + ", " + (pr === undefined ? "unpaired, in the loop" : "paired with " + S[pr] + " at position " + pr);
    }
    function hover(k, node) {
      if (o.tips !== false) { if (k === null) { H.tip.hide(); } else { H.tip.show(node.querySelector(".base"), describe(k)); } }
      hoverFns.forEach(function (f) { f(k); });
    }
    function mark(k) { gs.forEach(function (g, j) { g.classList.toggle("peer", j === k); }); }
    function xy(k) {
      var p = pos[k], pr = pairs[k], gap;
      if (pr === undefined) { return p; }
      gap = (58 - Math.min(k, pr) * 9) * open[Math.min(k, pr)];
      return { x: p.x + (k <= 4 ? -gap : gap), y: p.y };
    }
    function layout() {
      var d = "", k, p;
      for (k = 0; k < 16; k++) { p = xy(k); d += (k ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1); gs[k].setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")"); }
      bb.setAttribute("d", d);
      for (k = 0; k < 5; k++) {
        pairLines[k].setAttribute("x1", xy(k).x + 17); pairLines[k].setAttribute("x2", xy(15 - k).x - 17);
        pairLines[k].style.opacity = open[k] < 0.04 && !o.hidePairs ? 1 : 0;
      }
      end5.setAttribute("x", xy(0).x - 8); end3.setAttribute("x", xy(15).x + 8);
    }
    layout();
    var raf = 0;
    function fold(wantOpen, animate) {
      cancelAnimationFrame(raf);
      var from = open.slice(), to = wantOpen ? 1 : 0, t0 = null, DUR = 520, GAP = 110;
      if (!animate || H.calm()) { open = [to, to, to, to, to]; layout(); return; }
      function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      function frame(now) {
        if (t0 === null) { t0 = now; }
        var k, t, done = true;
        for (k = 0; k < 5; k++) {
          /* closing starts next to the loop, opening starts at the two ends */
          t = (now - t0 - (wantOpen ? k : 4 - k) * GAP) / DUR;
          t = Math.max(0, Math.min(1, t)); if (t < 1) { done = false; }
          open[k] = from[k] + (to - from[k]) * ease(t);
        }
        layout();
        if (!done) { raf = requestAnimationFrame(frame); }
      }
      raf = requestAnimationFrame(frame);
    }
    function set(s) {
      var n = 0;
      gs.forEach(function (g, k) {
        var c = (o.onPick ? "hit " : "") + (s.cls ? s.cls(k) || "" : "");
        var on = s.marks ? !!s.marks(k) : false, mk = g.querySelector(".mk");
        mk.style.transitionDelay = on && !g.classList.contains("me") ? (n * 45) + "ms" : "0ms";
        if (on) { n++; c += " me"; }
        g.setAttribute("class", c.trim());
      });
      svg.classList.toggle("has-lig", !!s.ligand);
    }
    return { set: set, fold: fold, mark: mark, onHover: function (f) { hoverFns.push(f); } };
  };

  /* H.bars(svg, { seq, max }) draws one bar per position and returns { set(values) }. A null value is "not measured". */
  H.bars = function (svg, o) {
    o = o || {};
    var el = H.el, S = o.seq || seq, max = o.max || 0.06;
    H.clear(svg); svg.setAttribute("viewBox", "0 0 420 214"); svg.classList.add("bars");
    var x0 = 46, y0 = 166, h = 140, w = 23;
    [0, 0.02, 0.04, 0.06].forEach(function (v) {
      var y = y0 - h * v / max;
      svg.appendChild(el("line", { x1: x0, y1: y, x2: 416, y2: y, "class": "ln" }));
      svg.appendChild(el("text", { x: x0 - 7, y: y + 4, "font-size": 11, "text-anchor": "end" }, v.toFixed(2)));
    });
    svg.appendChild(el("text", { x: 11, y: y0 - h / 2, "font-size": 11.5, transform: "rotate(-90 11 " + (y0 - h / 2) + ")", "text-anchor": "middle" }, "reactivity"));
    var rects = [], cols = [], lets = [], cur = [], hoverFns = [];
    function say(i) {
      var v = cur[i];
      return "<b>Position " + i + " · " + S[i] + "</b>" + (v === null || v === undefined ? "DMS does not report on G and U" : "reactivity " + v.toFixed(3));
    }
    S.forEach(function (b, i) {
      var x = x0 + 5 + i * w;
      var c = el("rect", { x: x - 3, y: y0 - h - 4, width: w, height: h + 40, rx: 4, "class": "col" });
      c.addEventListener("pointerenter", function () { H.tip.show(rects[i], say(i), c); hoverFns.forEach(function (f) { f(i); }); });
      c.addEventListener("pointerleave", function (ev) { H.leave(ev, function () { H.tip.hide(); hoverFns.forEach(function (f) { f(null); }); }); });
      svg.appendChild(c); cols.push(c);
      var r = el("rect", { x: x, y: y0 - h, width: w - 6, height: h, rx: 2, "class": "bar", "pointer-events": "none" });
      r.style.transform = "scaleY(0.012)";
      svg.appendChild(r); rects.push(r);
      lets[i] = el("text", { x: x + (w - 6) / 2, y: y0 + 17, "font-size": 12.5, "text-anchor": "middle", "class": "mono t-ink", "pointer-events": "none" }, b);
      svg.appendChild(lets[i]);
      svg.appendChild(el("text", { x: x + (w - 6) / 2, y: y0 + 31, "font-size": 9.5, "text-anchor": "middle" }, String(i)));
    });
    svg.appendChild(el("text", { x: 232, y: 211, "font-size": 11.5, "text-anchor": "middle" }, "position"));
    return {
      mark: function (k) { cols.forEach(function (c, j) { c.classList.toggle("peer", j === k); }); },
      onHover: function (f) { hoverFns.push(f); },
      set: function (vals) {
        cur = vals.slice();
        rects.forEach(function (r, i) {
          var v = vals[i];
          r.setAttribute("class", v === null ? "bar nab" : "bar");
          r.style.transform = "scaleY(" + (v === null ? 0.02 : Math.max(0.02, Math.min(1, v / max))).toFixed(3) + ")";
        });
      }
    };
  };


  /* ---------- small vector and colour helpers ---------- */
  function v(x, y, z) { return { x: x, y: y, z: z }; }
  function add(a, b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
  function sub(a, b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
  function mul(a, s) { return v(a.x * s, a.y * s, a.z * s); }
  function len(a) { return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); }
  function norm(a) { var l = len(a) || 1; return mul(a, 1 / l); }
  function cross(a, b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  function lerp(a, b, t) { return v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); }
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a === undefined ? 1 : a) + ")"; }
  function tri(a, b, c) { return [hex(a), hex(b), hex(c)]; }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
  var FOG = hex("#090c13");

  /* ---------- the stage: camera, drawing, turning by drag, hover ---------- */
  /* o.build(now, dt) returns a list of things to draw:
       { k: "ball", p, r, c: [light, mid, dark], glow, label, id, tag }
       { k: "rod", a, b, w, c, dash }
       { k: "text", p, text, size }                                                   */
  H.stage3d = function (canvas, o) {
    var ctx = canvas.getContext("2d");
    var W = 10, Ht = 10, dpr = 1;
    var yawUser = o.yaw || 0, pitch = o.pitch === undefined ? 0.14 : o.pitch, phase = 0;
    var drag = null, hoverId = null, extId = null, lastTouch = -1e9, visible = false, raf = 0, last = 0, shots = [];
    var calm = H.calm();
    canvas.classList.add("stage3d");
    if (!canvas.hasAttribute("tabindex")) { canvas.setAttribute("tabindex", "0"); }

    function yaw() { return yawUser + (o.sway || 0) * Math.sin(phase); }
    function project(p) {
      var a = yaw(), cy = Math.cos(a), sy = Math.sin(a), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy;
      var y = p.y * cp - z * sp; z = p.y * sp + z * cp;
      var D = o.dist || 9, unit = Math.min(W / (o.spanX || 5), Ht / (o.spanY || 6.4));
      var s = unit * D / (D + z);
      return { x: W * (o.cx || 0.5) + x * s, y: Ht * (o.cy || 0.5) - y * s, z: z, s: s };
    }
    function fog(z) { var d = o.depth || 2; return Math.max(0, Math.min(1, (z + d) / (2 * d))) * 0.6; }

    function draw(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      if (!calm && !drag && hoverId === null && now - lastTouch > 1800) { phase += dt * (o.speed || 0.35); }
      var items = o.build(now, dt), list = [], i, it, A, B, P, f, r, g, c0, c1, c2;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (it.k === "rod") { A = project(it.a); B = project(it.b); list.push({ it: it, A: A, B: B, z: (A.z + B.z) / 2 + (it.back || 0) }); }
        else { P = project(it.p); list.push({ it: it, P: P, z: P.z + (it.k === "text" ? -0.01 : 0) }); }
      }
      list.sort(function (a, b) { return b.z - a.z; });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Ht);
      shots = [];
      for (i = 0; i < list.length; i++) {
        it = list[i].it; f = fog(list[i].z);
        if (it.k === "rod") {
          A = list[i].A; B = list[i].B;
          ctx.lineCap = "round";
          ctx.setLineDash(it.dash ? [it.dash * A.s, it.dash * A.s * 1.3] : []);
          ctx.strokeStyle = css(mix(it.flat ? it.c[1] : it.c[2], FOG, f), it.alpha === undefined ? 1 : it.alpha);
          ctx.lineWidth = Math.max(1, it.w * (A.s + B.s) / 2);
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
          if (!it.dash && !it.flat && it.w * A.s > 3) {
            ctx.strokeStyle = css(mix(it.c[1], FOG, f), it.alpha === undefined ? 1 : it.alpha);
            ctx.lineWidth = Math.max(1, it.w * (A.s + B.s) / 2 * 0.5);
            ctx.beginPath(); ctx.moveTo(A.x - 0.6, A.y - 0.8); ctx.lineTo(B.x - 0.6, B.y - 0.8); ctx.stroke();
          }
          ctx.setLineDash([]);
        } else if (it.k === "ball") {
          P = list[i].P; r = it.r * P.s; if (r < 0.4) { continue; }
          c0 = mix(it.c[0], FOG, f * 0.7); c1 = mix(it.c[1], FOG, f); c2 = mix(it.c[2], FOG, f);
          if (it.glow > 0.02) { ctx.shadowColor = css(it.c[1], Math.min(1, it.glow)); ctx.shadowBlur = r * 1.5 * dpr; }
          g = ctx.createRadialGradient(P.x - r * 0.36, P.y - r * 0.42, r * 0.08, P.x, P.y, r);
          g.addColorStop(0, css(c0)); g.addColorStop(0.5, css(c1)); g.addColorStop(1, css(c2));
          ctx.globalAlpha = it.alpha === undefined ? 1 : it.alpha;
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
          if (it.label && r > 6) {
            ctx.font = "600 " + (r * 1.02).toFixed(1) + 'px Sometype, Menlo, monospace';
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillStyle = (it.c[1][0] * 0.3 + it.c[1][1] * 0.59 + it.c[1][2] * 0.11) > 150 ? css(mix(hex("#121622"), c1, f * 0.5)) : css(mix(hex("#ffffff"), FOG, f * 0.45));
            ctx.fillText(it.label, P.x, P.y + r * 0.06);
          }
          ctx.globalAlpha = 1;
          if (it.id !== undefined && it.id !== null) {
            shots.push({ id: it.id, x: P.x, y: P.y, r: r, z: P.z });
            if (it.id === hoverId || it.id === extId) {
              ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, r + 3.5, 0, Math.PI * 2); ctx.stroke();
              if (it.tag) {
                ctx.font = '600 12px Hanken, system-ui, sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                var tw = ctx.measureText(it.tag).width + 14, tx = P.x, ty = P.y - r - 18;
                ctx.fillStyle = "#ffffff"; roundRect(tx - tw / 2, ty - 10, tw, 20, 6); ctx.fill();
                ctx.fillStyle = "#121622"; ctx.fillText(it.tag, tx, ty + 1);
              }
            }
          }
        } else if (it.k === "text") {
          P = list[i].P;
          ctx.font = "600 " + Math.max(10, (it.size || 0.3) * P.s).toFixed(1) + 'px Hanken, system-ui, sans-serif';
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = css(mix(hex(it.color || "#8b95b0"), FOG, f));
          ctx.fillText(it.text, P.x, P.y);
        }
      }
    }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function frame(now) {
      raf = 0; draw(now);
      if (visible && !document.hidden && !calm) { raf = requestAnimationFrame(frame); }
    }
    function kick() { if (!raf) { raf = requestAnimationFrame(frame); } }
    function resize() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(10, r.width); Ht = Math.max(10, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(Ht * dpr);
      draw(performance.now());
    }
    function pick(ev) {
      var r = canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, best = null, i, s, d;
      for (i = 0; i < shots.length; i++) {
        s = shots[i]; d = Math.sqrt((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y));
        if (d <= s.r * 1.2 && (best === null || s.z < best.z)) { best = s; }
      }
      return best ? best.id : null;
    }
    function setHover(id) {
      if (id === hoverId) { return; }
      hoverId = id; canvas.style.cursor = id === null ? "grab" : "pointer";
      if (o.onHover) { o.onHover(id); }
      kick();
    }
    canvas.addEventListener("pointerdown", function (ev) {
      drag = { x: ev.clientX, y: ev.clientY, yaw: yawUser, pitch: pitch, moved: false };
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("pointermove", function (ev) {
      if (drag) {
        var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; }
        yawUser = drag.yaw - dx * 0.011;
        pitch = Math.max(-0.7, Math.min(0.7, drag.pitch + dy * 0.008));
        lastTouch = performance.now(); kick();
      } else { setHover(pick(ev)); }
    });
    function end(ev) {
      if (!drag) { return; }
      var was = drag; drag = null; lastTouch = performance.now();
      canvas.style.cursor = hoverId === null ? "grab" : "pointer";
      if (!was.moved && ev.pointerType !== "mouse") { setHover(pick(ev)); }
      if (!was.moved && o.onPick) { var id = pick(ev); if (id !== null) { o.onPick(id); } }
      kick();
    }
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", function () { drag = null; setHover(null); });
    canvas.addEventListener("pointerleave", function (ev) { if (!drag && ev.pointerType === "mouse") { setHover(null); } });
    canvas.addEventListener("keydown", function (ev) {
      var step = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[ev.key];
      if (!step) { return; }
      ev.preventDefault(); yawUser += step[0]; pitch = Math.max(-0.7, Math.min(0.7, pitch + step[1])); lastTouch = performance.now(); kick();
    });
    if ("ResizeObserver" in window) { new ResizeObserver(resize).observe(canvas); } else { window.addEventListener("resize", resize); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { last = performance.now(); kick(); } }, { threshold: 0.05 }).observe(canvas);
    } else { visible = true; }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { last = performance.now(); kick(); } });
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { kick(); }); }
    canvas.style.cursor = "grab";
    resize();
    return { kick: kick, calm: calm, mark: function (id) { extId = id; kick(); }, redraw: function () { draw(performance.now()); } };
  };

  /* ---------- the hairpin, as one bead per base on a helical stem ---------- */
  var PAL = {
    plain: tri("#e3e9f8", "#8a97c0", "#3b4670"),
    na: tri("#aeb7d0", "#66719a", "#2f3756"),
    lo: tri("#e9e8dc", "#9b9d9c", "#484c58"),
    mid: tri("#f3d584", "#b88b1c", "#5e4500"),
    hi: tri("#fff4c8", "#ffc21a", "#a36e00")
  };
  var C_BACK = tri("#aab4d4", "#6b77a0", "#353f63"), C_STICK = tri("#c3cbe4", "#8590b6", "#465079");
  var C_MARK = tri("#fff6d0", "#ffc21a", "#b07700"), C_LIG = tri("#ffb3da", "#d92a8f", "#6e0f48"), C_HB = tri("#aab4d4", "#aab4d4", "#8d98bb");

  /* H.hairpin3d(canvas, { onHover(i), onPick(i) }) returns { set(mode, instant), mark(i) }. mode is "none", "dms" or "lig". */
  H.hairpin3d = function (canvas, o) {
    o = o || {};
    var hp = H.hp, S = hp.seq, i, k, j;
    var R = 1, RISE = 0.62, TW = 34 * Math.PI / 180, OFF = 155 * Math.PI / 180;
    var P = [], T = [];
    for (k = 0; k < 5; k++) {
      P[k] = v(R * Math.cos(k * TW), k * RISE, R * Math.sin(k * TW));
      P[15 - k] = v(R * Math.cos(k * TW + OFF), k * RISE, R * Math.sin(k * TW + OFF));
    }
    for (k = 0; k < 5; k++) { T[k] = lerp(P[k], P[15 - k], 0.43); T[15 - k] = lerp(P[15 - k], P[k], 0.43); }
    /* the loop: an arc over the top of the stem, from position 4 to position 11 */
    var T1 = P[4], T2 = P[11], M = lerp(T1, T2, 0.5), d = norm(sub(T2, T1)), u = v(0, 1, 0), n = cross(d, u);
    var half = len(sub(T2, T1)) / 2, RL = 1.15, hc = Math.sqrt(RL * RL - half * half), C = add(M, mul(u, hc));
    var a1 = Math.PI + Math.atan(hc / half), a2 = -Math.atan(hc / half), step = (a1 - a2) / 7, ang;
    for (j = 1; j <= 6; j++) {
      ang = a1 - j * step;
      P[4 + j] = add(C, add(mul(d, RL * Math.cos(ang)), mul(u, RL * Math.sin(ang))));
      T[4 + j] = add(lerp(P[4 + j], C, 0.42), mul(n, j % 2 ? 0.14 : -0.14));
    }
    /* the two free ends, continuing the helix downward and outward */
    var tail5 = [], tail3 = [];
    for (j = 1; j <= 2; j++) {
      tail5.push(v((R + 0.3 * j) * Math.cos(-j * TW), -j * RISE * 0.9, (R + 0.3 * j) * Math.sin(-j * TW)));
      tail3.push(v((R + 0.3 * j) * Math.cos(-j * TW + OFF), -j * RISE * 0.9, (R + 0.3 * j) * Math.sin(-j * TW + OFF)));
    }
    var mid56 = lerp(T[5], T[6], 0.5), dock = add(lerp(mid56, C, 0.5), mul(n, 0.1));
    /* centre the model */
    var ctr = v(0, 0, 0), top = -1e9, bot = 1e9;
    for (i = 0; i < 16; i++) { ctr = add(ctr, mul(P[i], 1 / 16)); top = Math.max(top, P[i].y + 0.35); }
    bot = tail5[1].y - 0.55; ctr.y = (top + bot) / 2;
    function recentre(p) { return sub(p, ctr); }
    P = P.map(recentre); T = T.map(recentre); tail5 = tail5.map(recentre); tail3 = tail3.map(recentre);
    C = recentre(C); dock = recentre(dock);
    /* a smooth backbone through the beads (Catmull-Rom) */
    var path = [tail5[1], tail5[0]].concat(P).concat([tail3[0], tail3[1]]), spine = [];
    for (i = 0; i < path.length - 1; i++) {
      var p0 = path[Math.max(0, i - 1)], p1 = path[i], p2 = path[i + 1], p3 = path[Math.min(path.length - 1, i + 2)], t, t2, t3, q;
      for (j = 0; j < 5; j++) {
        t = j / 5; t2 = t * t; t3 = t2 * t;
        q = v(0, 0, 0);
        ["x", "y", "z"].forEach(function (ax) {
          q[ax] = 0.5 * ((2 * p1[ax]) + (-p0[ax] + p2[ax]) * t + (2 * p0[ax] - 5 * p1[ax] + 4 * p2[ax] - p3[ax]) * t2 + (-p0[ax] + 3 * p1[ax] - 3 * p2[ax] + p3[ax]) * t3);
        });
        spine.push(q);
      }
    }
    spine.push(path[path.length - 1]);
    var LIG = [[0, 0, 0, 0.27], [0.25, 0.1, 0.06, 0.2], [-0.21, 0.17, -0.08, 0.2], [0.05, -0.25, 0.1, 0.18], [-0.1, -0.06, -0.23, 0.17]];

    /* what is shown now, and what it is moving towards */
    var col = [], tgt = [], mk = [], mkT = [], pulse = [], parts = [], lig = 0, ligT = 0, mode = "none";
    for (i = 0; i < 16; i++) { col[i] = PAL.plain.map(function (c) { return c.slice(); }); tgt[i] = PAL.plain; mk[i] = 0; mkT[i] = 0; pulse[i] = 0; }
    var names = hp.names;
    var st = H.stage3d(canvas, {
      yaw: Math.atan2(d.z, d.x) + 0.25, sway: 0.55, speed: 0.32, spanX: 4.6, spanY: 7.0, depth: 1.6, cy: 0.5,
      onHover: function (id) { if (o.onHover) { o.onHover(id); } },
      onPick: function (id) { if (o.onPick) { o.onPick(id); } },
      build: function (now, dt) {
        var items = [], a, b, e, pp, f, dir;
        var rate = Math.min(1, dt * 7);
        for (a = 0; a < 16; a++) {
          for (b = 0; b < 3; b++) { for (e = 0; e < 3; e++) { col[a][b][e] += (tgt[a][b][e] - col[a][b][e]) * rate; } }
          mk[a] += (mkT[a] - mk[a]) * Math.min(1, dt * 9);
          pulse[a] = Math.max(0, pulse[a] - dt * 1.6);
        }
        lig += (ligT - lig) * Math.min(1, dt * 5);
        for (a = 0; a < spine.length - 1; a++) { items.push({ k: "rod", a: spine[a], b: spine[a + 1], w: 0.17, c: C_BACK, flat: true, back: 0.36 }); }
        for (a = 0; a < 16; a++) {
          items.push({ k: "rod", a: P[a], b: T[a], w: 0.12, c: mk[a] > 0.5 ? C_MARK : C_STICK, back: 0.2 });
          items.push({ k: "ball", p: P[a], r: 0.33, c: col[a], label: S[a], id: a, tag: "position " + a + " · " + names[S[a]], glow: pulse[a] * 0.9 + (mk[a] > 0.5 ? 0.35 : 0) });
          if (mk[a] > 0.02) {
            dir = norm(sub(T[a], P[a]));
            items.push({ k: "ball", p: add(T[a], mul(dir, 0.1)), r: 0.16 * ease(mk[a]), c: C_MARK, glow: 0.6 + pulse[a] });
          }
        }
        for (a = 0; a < 5; a++) { items.push({ k: "rod", a: T[a], b: T[15 - a], w: 0.045, c: C_HB, dash: 0.07 }); }
        items.push({ k: "text", p: add(tail5[1], v(0, -0.32, 0)), text: "5′ end", size: 0.27 });
        items.push({ k: "text", p: add(tail3[1], v(0, -0.32, 0)), text: "3′ end", size: 0.27 });
        /* DMS molecules on their way to a base */
        for (a = parts.length - 1; a >= 0; a--) {
          pp = parts[a]; f = (now - pp.t0) / pp.dur;
          if (f >= 1) { mkT[pp.i] = 1; tgt[pp.i] = PAL.hi; pulse[pp.i] = 1; parts.splice(a, 1); continue; }
          if (f > 0) { items.push({ k: "ball", p: lerp(pp.from, T[pp.i], ease(f)), r: 0.13, c: C_MARK, glow: 1, alpha: Math.min(1, f * 4) }); }
        }
        /* the ligand */
        if (lig > 0.01) {
          var at = lerp(add(dock, v(1.9, 1.7, -0.6)), dock, ease(lig));
          LIG.forEach(function (L, q2) {
            var pos = add(at, v(L[0], L[1], L[2]));
            if (q2) { items.push({ k: "rod", a: at, b: pos, w: 0.08, c: C_LIG, alpha: Math.min(1, lig * 2) }); }
            items.push({ k: "ball", p: pos, r: L[3], c: C_LIG, glow: 0.35, alpha: Math.min(1, lig * 2) });
          });
        }
        return items;
      }
    });
    function set(m, instant) {
      var quick = instant || st.calm, order = 0, now = performance.now();
      mode = m; parts = [];
      for (i = 0; i < 16; i++) {
        var r = hp.react(i, m), cls = m === "none" ? "plain" : hp.shade(r), want = m !== "none" && r !== null && r >= 0.03;
        if (want) {
          if (mkT[i] === 1 || quick) { mkT[i] = 1; tgt[i] = PAL.hi; if (quick) { mk[i] = 1; } }
          else {
            var far = norm(v(Math.sin(i * 2.4) * 1.0, 0.6 + Math.cos(i * 1.7) * 0.5, Math.cos(i * 2.4)));
            parts.push({ i: i, from: add(T[i], mul(far, 3.4)), t0: now + (m === "lig" ? 350 : 80) + order * 120, dur: 720 }); order++;
          }
        } else { mkT[i] = 0; tgt[i] = PAL[cls]; if (quick) { mk[i] = 0; } }
      }
      ligT = m === "lig" ? 1 : 0; if (quick) { lig = ligT; }
      st.kick();
    }
    return { set: set, mark: st.mark, mode: function () { return mode; } };
  };

})();
export function hairpinFigure() {
  const hp = H.hp, $ = H.$, text = {
    none: "<p><strong>RNA only.</strong> A chain of 16 bases, folded back on itself. Five base pairs make the stem. Six unpaired bases make the loop.</p>",
    dms: "<p><strong>DMS marks the unpaired A and C.</strong> Positions 5, 6, 7, 8 and 10 light up. The A and C in the stem are paired, so DMS cannot reach them.</p>",
    lig: "<p><strong>A ligand sits in the loop.</strong> It covers positions 5 and 6, so DMS cannot reach them and their bars drop. That drop is how binding shows up.</p>"
  };
  const bars = H.bars($("hp-bars")), flat = H.hairpin($("hp-flat"), {}), model = H.hairpin3d($("hp-3d"), { onHover: (i) => bars.mark(i) });
  let touched = false;
  const show = (m) => {
    model.set(m);
    flat.set({ cls: (i) => m === "none" ? "" : hp.shade(hp.react(i, m)), marks: (i) => { const r = hp.react(i, m); return m !== "none" && r !== null && r >= 0.03; }, ligand: m === "lig" });
    bars.set(hp.seq.map((_, i) => hp.react(i, m))); $("hp-say").innerHTML = text[m];
  };
  const seg = H.seg($("hp-seg"), (m) => { touched = true; show(m); }); show("none");
  bars.onHover((i) => { model.mark(i); flat.mark(i); }); flat.onHover((i) => bars.mark(i));
  H.seg($("hp-view"), (v) => { $("hp-3d").hidden = v !== "3d"; $("hp-flatbox").hidden = v !== "flat"; });
  // play it once by itself, then leave it to the reader
  const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); setTimeout(() => { if (!touched) { seg.pick("dms", true); show("dms"); } }, H.calm() ? 0 : 1100); }, { threshold: 0.5 }); o.observe($("hp-3d"));
}
