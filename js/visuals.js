// Interactive visual demos for the learning area. Each renders into a <div data-demo="name">.
// Theme-aware: colours are read from CSS variables, so they follow light/dark automatically.
// Respects prefers-reduced-motion by drawing a single static frame instead of animating.
(function () {
  "use strict";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (name, fb) => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fb;
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // Canvas sized for crisp rendering on retina screens
  function makeCanvas(host, h) {
    const c = el("canvas", "demo-canvas");
    host.appendChild(c);
    const ctx = c.getContext("2d");
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = host.clientWidth;
      c.width = w * dpr; c.height = h * dpr;
      c.style.width = w + "px"; c.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }
    return { c, ctx, resize };
  }

  const registry = {};

  // ---------------------------------------------------------------- AC vs DC and letting go
  registry.acdc = function (host) {
    host.appendChild(el("div", "demo-title", "AC vs DC: why DC is harder to let go of"));
    const legend = el("div", "demo-legend",
      `<span><i class="sw-ac"></i>AC — crosses zero, so your grip can release</span><span><i class="sw-dc"></i>DC — never stops, so your muscles stay clamped</span>`);
    host.appendChild(legend);
    const stage = el("div", "demo-stage");
    host.appendChild(stage);
    const { ctx, resize } = makeCanvas(stage, 230);
    const controls = el("div", "demo-controls");
    const btn = el("button", "btn btn-ghost btn-sm", "Pause");
    controls.appendChild(btn);
    const note = el("span", "demo-note", "Watch the grip bars: AC flickers open at each zero-crossing, DC stays locked.");
    controls.appendChild(note);
    host.appendChild(controls);

    let t = 0, playing = !reduce, raf = null;
    btn.addEventListener("click", () => { playing = !playing; btn.textContent = playing ? "Pause" : "Play"; if (playing) loop(); });

    function frame() {
      const { w, h } = resize();
      const ink = css("--ink", "#121826"), line = css("--line-2", "#ccc"), muted = css("--muted", "#777");
      const acol = css("--primary", "#1d4ed8"), dccol = css("--t4", "#c2410c"), ok = css("--ok", "#157347"), bad = css("--bad", "#b4441c");
      ctx.clearRect(0, 0, w, h);
      const midA = 64, midD = 168, amp = 42, cyc = 2.1;

      // zero lines
      ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      [midA, midD].forEach((m) => { ctx.beginPath(); ctx.moveTo(42, m); ctx.lineTo(w - 90, m); ctx.stroke(); });
      ctx.setLineDash([]);

      // AC sine
      ctx.strokeStyle = acol; ctx.lineWidth = 2.5; ctx.beginPath();
      const x0 = 42, x1 = w - 90;
      for (let x = x0; x <= x1; x++) {
        const p = (x - x0) / (x1 - x0);
        const y = midA - amp * Math.sin((p * cyc) * 2 * Math.PI - t);
        x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      // DC flat
      ctx.strokeStyle = dccol; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(x0, midD - amp); ctx.lineTo(x1, midD - amp); ctx.stroke();

      // moving probe dots at the right edge
      const acY = midA - amp * Math.sin((cyc) * 2 * Math.PI - t);
      // AC zero-crossing detection near probe → grip relaxes when |sin| small
      const phase = (cyc * 2 * Math.PI - t);
      const acMag = Math.abs(Math.sin(phase));
      const canLetGo = acMag < 0.18;
      dot(ctx, x1, acY, acol);
      dot(ctx, x1, midD - amp, dccol);

      // labels
      ctx.fillStyle = muted; ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("AC", 10, midA + 4);
      ctx.fillText("DC", 10, midD - amp + 4);

      // grip meters on the right
      grip(ctx, w - 72, midA - 30, 56, canLetGo, canLetGo ? ok : bad, canLetGo ? "let go" : "clamped");
      grip(ctx, w - 72, midD - amp - 30, 56, false, bad, "clamped");
    }
    function dot(ctx, x, y, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
    function grip(ctx, x, y, size, open, colr, label) {
      // a simple hand-grip: two bars that part when 'open'
      const gap = open ? 12 : 3;
      ctx.fillStyle = colr;
      ctx.globalAlpha = open ? 1 : 0.85;
      roundRect(ctx, x, y + 20 - gap - 7, size, 7, 3); ctx.fill();
      roundRect(ctx, x, y + 20 + gap, size, 7, 3); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = colr; ctx.font = "700 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(label, x + size / 2, y + 48);
    }
    function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

    function loop() { if (!playing) return; t += 0.06; frame(); raf = requestAnimationFrame(loop); }
    frame();
    if (playing) loop(); else note.textContent = "Reduced-motion is on, so this is a still frame. Press Play to animate.";
    return () => cancelAnimationFrame(raf);
  };

  // ---------------------------------------------------------------- RCD balance
  registry.rcd = function (host) {
    host.appendChild(el("div", "demo-title", "How an RCD senses a fault"));
    const stage = el("div", "demo-stage");
    host.appendChild(stage);
    const { ctx, resize } = makeCanvas(stage, 200);
    const controls = el("div", "demo-controls");
    const bFault = el("button", "btn btn-ink btn-sm", "Cause an earth fault");
    const bReset = el("button", "btn btn-ghost btn-sm", "Reset");
    controls.appendChild(bFault); controls.appendChild(bReset);
    host.appendChild(controls);
    const read = el("div", "demo-note", "");
    host.appendChild(read);

    let fault = false, t = 0, raf = null;
    bFault.addEventListener("click", () => { fault = true; });
    bReset.addEventListener("click", () => { fault = false; });

    function frame() {
      const { w, h } = resize();
      const ink = css("--ink", "#121826"), muted = css("--muted", "#777"), surface = css("--surface", "#fff");
      const red = css("--bad", "#b4441c"), ok = css("--ok", "#157347"), neutral = css("--ink-2", "#333"), amber = css("--amber", "#f5b301");
      ctx.clearRect(0, 0, w, h);
      const phaseY = 64, neutY = 104, toroidX = Math.min(230, w * 0.42);
      const phaseI = 1, neutI = fault ? 0.55 : 1;

      // wires
      wire(ctx, 20, phaseY, w - 20, phaseY, red, 3);
      wire(ctx, 20, neutY, w - 20, neutY, neutral, 3);
      ctx.fillStyle = muted; ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "left";
      ctx.fillText("Phase", 22, phaseY - 12); ctx.fillText("Neutral", 22, neutY + 22);

      // toroid (sensing coil)
      ctx.strokeStyle = fault && pulse() ? amber : muted; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(toroidX, (phaseY + neutY) / 2, 26, 42, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = muted; ctx.font = "600 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("sensing", toroidX, 168); ctx.fillText("coil", toroidX, 182);

      // current dots
      flow(ctx, 20, phaseY, w - 20, phaseY, red, phaseI, t, 1);
      flow(ctx, 20, neutY, w - 20, neutY, neutral, neutI, t, -1);

      // leak to earth when fault
      if (fault) {
        const lx = w - 70;
        wire(ctx, lx, phaseY, lx, 180, red, 2.5);
        ctx.fillStyle = red; ctx.font = "700 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "left";
        ctx.fillText("leak to earth", lx + 6, 150);
        flow(ctx, lx, phaseY, lx, 180, red, 0.45, t, 1);
      }

      // balance verdict
      ctx.textAlign = "right"; ctx.font = "800 15px 'Plus Jakarta Sans', sans-serif";
      if (fault) { ctx.fillStyle = red; ctx.fillText("TRIP", w - 20, 24); }
      else { ctx.fillStyle = ok; ctx.fillText("balanced", w - 20, 24); }

      read.textContent = fault
        ? "Phase and neutral no longer match. The leftover magnetism induces a voltage in the coil and the RCD trips."
        : "Phase current out = neutral current back. The magnetic fields cancel, so nothing happens.";
    }
    function pulse() { return Math.sin(t * 4) > 0; }
    function wire(ctx, x1, y1, x2, y2, c, lw) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    function flow(ctx, x1, y1, x2, y2, c, density, t, dir) {
      const n = Math.round(10 * density); if (n <= 0) return;
      ctx.fillStyle = c;
      for (let i = 0; i < n; i++) {
        let p = ((i / n) + (t * 0.12 * dir)) % 1; if (p < 0) p += 1;
        const x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p;
        ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
      }
    }
    function loop() { t += reduce ? 0 : 0.05; frame(); if (!reduce) raf = requestAnimationFrame(loop); }
    frame(); if (!reduce) loop();
    return () => cancelAnimationFrame(raf);
  };

  // ---------------------------------------------------------------- series vs parallel
  registry.circuits = function (host) {
    host.appendChild(el("div", "demo-title", "Series vs parallel"));
    const controls = el("div", "demo-controls");
    const bS = el("button", "btn btn-ink btn-sm", "Series");
    const bP = el("button", "btn btn-ghost btn-sm", "Parallel");
    controls.appendChild(bS); controls.appendChild(bP);
    host.appendChild(controls);
    const stage = el("div", "demo-stage");
    host.appendChild(stage);
    const { ctx, resize } = makeCanvas(stage, 210);
    const note = el("div", "demo-note", "");
    host.appendChild(note);
    let mode = "series", t = 0, raf = null;
    const setMode = (m) => { mode = m; bS.className = "btn btn-sm " + (m === "series" ? "btn-ink" : "btn-ghost"); bP.className = "btn btn-sm " + (m === "parallel" ? "btn-ink" : "btn-ghost"); };
    bS.addEventListener("click", () => setMode("series"));
    bP.addEventListener("click", () => setMode("parallel"));

    function frame() {
      const { w, h } = resize();
      const ink = css("--ink", "#121826"), muted = css("--muted", "#777"), wireC = css("--line-2", "#bbb");
      const cur = css("--primary", "#1d4ed8"), amber = css("--amber", "#f5b301"), tone = css("--t4", "#c2410c");
      ctx.clearRect(0, 0, w, h);
      const L = 40, R = w - 40, T = 40, B = 170;
      ctx.lineWidth = 3; ctx.strokeStyle = wireC;
      // battery on the left
      ctx.fillStyle = muted; ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("supply", L, T - 14);
      let path = [];
      if (mode === "series") {
        // single loop with two resistors in a line on the top
        rect(ctx, L, T, R, B);
        resistor(ctx, L + (R - L) * 0.33, T, tone, "R1");
        resistor(ctx, L + (R - L) * 0.66, T, tone, "R2");
        path = loopPath(L, T, R, B);
        note.textContent = "One path. The same current flows through R1 and R2, and the supply voltage is shared between them.";
      } else {
        // two branches
        ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, B); ctx.moveTo(R, T); ctx.lineTo(R, B); ctx.stroke(); // sides
        ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(R, T); ctx.moveTo(L, B); ctx.lineTo(R, B); ctx.stroke(); // top/bottom rails
        const midY = (T + B) / 2;
        ctx.beginPath(); ctx.moveTo(L + 60, T); ctx.lineTo(L + 60, B); ctx.moveTo(R - 60, T); ctx.stroke();
        resistor2(ctx, (L + R) / 2, T + 24, tone, "R1");
        resistor2(ctx, (L + R) / 2, B - 24, tone, "R2");
        note.textContent = "Two branches. Each gets the full supply voltage, and the current splits between them.";
      }
      // electrons
      ctx.fillStyle = cur;
      if (mode === "series") drawDots(ctx, loopPts(L, T, R, B), t, 16);
      else {
        drawDots(ctx, [[L, B], [L, T], [R, T]], t, 6); // trunk
        drawDots(ctx, rectPts((L + R) / 2 - 40, T, (L + R) / 2 + 40, T), t, 3);
      }
      ctx.fillStyle = muted; ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center";
    }
    function rect(ctx, l, t, r, b) { ctx.strokeRect(l, t, r - l, b - t); }
    function rectPts(x1, y1, x2, y2) { return [[x1, y1], [x2, y2]]; }
    function loopPts(l, t, r, b) { return [[l, b], [l, t], [r, t], [r, b]]; }
    function loopPath(l, t, r, b) { return loopPts(l, t, r, b); }
    function drawDots(ctx, pts, t, n) {
      // distribute n dots along the polyline pts (looping)
      let total = 0; const segs = [];
      for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1]; const len = Math.hypot(dx, dy); segs.push(len); total += len; }
      for (let k = 0; k < n; k++) {
        let d = ((k / n + t * 0.08) % 1) * total;
        for (let i = 0; i < segs.length; i++) { if (d <= segs[i]) { const p = d / segs[i]; const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * p, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * p; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); break; } d -= segs[i]; }
      }
    }
    function resistor(ctx, x, y, c, label) { ctx.fillStyle = css("--surface", "#fff"); ctx.fillRect(x - 18, y - 7, 36, 14); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.strokeRect(x - 18, y - 7, 36, 14); ctx.fillStyle = c; ctx.font = "700 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center"; ctx.fillText(label, x, y - 12); ctx.lineWidth = 3; ctx.strokeStyle = css("--line-2", "#bbb"); }
    function resistor2(ctx, x, y, c, label) { ctx.fillStyle = css("--surface", "#fff"); ctx.fillRect(x - 18, y - 7, 36, 14); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.strokeRect(x - 18, y - 7, 36, 14); ctx.fillStyle = c; ctx.font = "700 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center"; ctx.fillText(label, x, y + 3); ctx.lineWidth = 3; ctx.strokeStyle = css("--line-2", "#bbb"); }
    function loop() { t += reduce ? 0 : 0.6; frame(); if (!reduce) raf = requestAnimationFrame(loop); }
    setMode("series"); frame(); if (!reduce) loop();
    return () => cancelAnimationFrame(raf);
  };

  // ---------------------------------------------------------------- fuse: short vs overload
  registry.fuse = function (host) {
    host.appendChild(el("div", "demo-title", "Fuse wire: overload vs short circuit"));
    const controls = el("div", "demo-controls");
    const bO = el("button", "btn btn-ink btn-sm", "Overload");
    const bS = el("button", "btn btn-ghost btn-sm", "Short circuit");
    const bR = el("button", "btn btn-ghost btn-sm", "Reset");
    controls.appendChild(bO); controls.appendChild(bS); controls.appendChild(bR);
    host.appendChild(controls);
    const stage = el("div", "demo-stage");
    host.appendChild(stage);
    const { ctx, resize } = makeCanvas(stage, 150);
    const note = el("div", "demo-note", "Pick one and watch how the fuse wire fails. The way it looks afterwards tells you which fault it was.");
    host.appendChild(note);
    let state = "idle", t = 0, raf = null; // idle | overload | short
    bO.addEventListener("click", () => { state = "overload"; t = 0; });
    bS.addEventListener("click", () => { state = "short"; t = 0; });
    bR.addEventListener("click", () => { state = "idle"; t = 0; });

    function frame() {
      const { w, h } = resize();
      const muted = css("--muted", "#777"), wireC = css("--t7", "#a16207"), bad = css("--bad", "#b4441c"), amber = css("--amber", "#f5b301");
      ctx.clearRect(0, 0, w, h);
      const y = 70, x0 = 60, x1 = w - 60;
      // terminals
      ctx.fillStyle = muted; ctx.fillRect(x0 - 24, y - 16, 20, 32); ctx.fillRect(x1 + 4, y - 16, 20, 32);
      const prog = Math.min(1, t / 60);
      if (state === "idle") {
        ctx.strokeStyle = wireC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      } else if (state === "overload") {
        // slowly heats (glows), then parts in the MIDDLE
        const glow = Math.min(1, t / 40);
        ctx.strokeStyle = mix(wireC, amber, glow); ctx.lineWidth = 3 + glow * 1.5;
        const mid = (x0 + x1) / 2, gap = prog > 0.7 ? (prog - 0.7) * 120 : 0;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(mid - gap, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mid + gap, y); ctx.lineTo(x1, y); ctx.stroke();
        if (prog >= 1) { ctx.fillStyle = muted; ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center"; ctx.fillText("parted in the middle — slow melt", w / 2, 120); note.textContent = "Overload: the wire heats up and melts through in the middle. No copper splatter. It can take a while."; }
      } else if (state === "short") {
        // bursts fast across its whole length with copper beads
        if (prog < 0.25) { ctx.strokeStyle = bad; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
        else {
          // scattered copper beads
          const n = 14;
          for (let i = 0; i < n; i++) {
            const p = i / (n - 1), x = x0 + (x1 - x0) * p;
            const spread = (prog - 0.25) * 40;
            const yy = y + Math.sin(i * 12.9) * spread;
            ctx.fillStyle = i % 2 ? wireC : bad; ctx.beginPath(); ctx.arc(x, yy, 3.5, 0, 7); ctx.fill();
          }
          if (prog >= 1) { ctx.fillStyle = muted; ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center"; ctx.fillText("ruptured end to end — beads of copper", w / 2, 120); note.textContent = "Short circuit: a huge current blows the wire apart explosively, end to end, leaving beads of copper."; }
        }
      }
      ctx.fillStyle = muted; ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("fuse wire", w / 2, 40);
    }
    function mix(a, b, f) {
      const pa = hex(a), pb = hex(b); if (!pa || !pb) return a;
      const r = Math.round(pa[0] + (pb[0] - pa[0]) * f), g = Math.round(pa[1] + (pb[1] - pa[1]) * f), bl = Math.round(pa[2] + (pb[2] - pa[2]) * f);
      return `rgb(${r},${g},${bl})`;
    }
    function hex(c) { const m = c.match(/#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null; }
    function loop() { if (state !== "idle" && t < 61) t += reduce ? 61 : 1; frame(); raf = requestAnimationFrame(loop); }
    frame(); loop();
    return () => cancelAnimationFrame(raf);
  };

  // ---------------------------------------------------------------- hydrate
  let cleanups = [];
  window.Visuals = {
    mount(root = document) {
      this.unmount();
      root.querySelectorAll("[data-demo]").forEach((host) => {
        const name = host.dataset.demo;
        if (!registry[name] || host.dataset.mounted) return;
        host.dataset.mounted = "1";
        host.classList.add("demo");
        try { const stop = registry[name](host); if (typeof stop === "function") cleanups.push(stop); } catch (e) { host.textContent = ""; }
      });
    },
    unmount() { cleanups.forEach((fn) => { try { fn(); } catch {} }); cleanups = []; },
    has: (name) => !!registry[name],
  };
})();
