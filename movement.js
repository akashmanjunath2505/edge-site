/**
 * The Edge Company — Mathematical Horological Movement & 7-Act Scroll Choreographer
 * Pure procedural SVG geometry + spring-damped requestAnimationFrame scroll scrubbing.
 * Zero external dependencies.
 */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const INK = "#14191F";
  const INK_SOFT = "#55606B";
  const SAGE = "#4A6156";
  const BRASS = "#B0936A";
  const LINE_FAINT = "#C9C4B8";

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Bell-curve visibility: fades in [a, b], holds 1 in [b, c], fades out [c, d]
  function actAlpha(p, a, b, c, d) {
    if (p <= a || p >= d) return 0;
    if (p < b) return smoothstep(a, b, p);
    if (p > c) return 1 - smoothstep(c, d, p);
    return 1;
  }

  /**
   * Generate a mathematically accurate parametric trapezoidal/involute gear SVG path.
   */
  function buildGearPath(cx, cy, rPitch, teeth, addendum, dedendum) {
    const rOuter = rPitch + addendum;
    const rRoot = rPitch - dedendum;
    const step = (Math.PI * 2) / teeth;
    let d = "";
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.16;
      const a2 = a0 + step * 0.30;
      const a3 = a0 + step * 0.50;
      const a4 = a0 + step * 0.64;
      const a5 = a0 + step * 0.84;

      const pts = [
        [cx + rRoot * Math.cos(a0), cy + rRoot * Math.sin(a0)],
        [cx + rRoot * Math.cos(a1), cy + rRoot * Math.sin(a1)],
        [cx + rOuter * Math.cos(a2), cy + rOuter * Math.sin(a2)],
        [cx + rOuter * Math.cos(a3), cy + rOuter * Math.sin(a3)],
        [cx + rRoot * Math.cos(a4), cy + rRoot * Math.sin(a4)],
        [cx + rRoot * Math.cos(a5), cy + rRoot * Math.sin(a5)],
      ];
      for (let j = 0; j < pts.length; j++) {
        const cmd = i === 0 && j === 0 ? "M" : "L";
        d += `${cmd}${pts[j][0].toFixed(2)},${pts[j][1].toFixed(2)} `;
      }
    }
    return d + "Z";
  }

  /**
   * Build a complete horological spoked gear group with hub, spokes, and jewel bearing.
   */
  function createSpokedGear(parent, cfg) {
    const g = el("g", { id: cfg.id }, parent);
    const { cx, cy, rPitch, teeth, spokes, stroke, hubColor, jewelColor } = cfg;
    const moduleVal = (2 * rPitch) / teeth;
    const addendum = moduleVal * 0.92;
    const dedendum = moduleVal * 1.12;
    const rInnerRim = rPitch - dedendum - Math.max(3.5, moduleVal * 1.4);
    const rHub = Math.max(6.5, rPitch * 0.24);

    // Outer gear teeth
    el("path", {
      d: buildGearPath(cx, cy, rPitch, teeth, addendum, dedendum),
      fill: "rgba(247, 246, 242, 0.55)",
      stroke: stroke || INK,
      "stroke-width": cfg.strokeWidth || "1.05",
      "stroke-linejoin": "round",
    }, g);

    // Pitch circle hairline (horological drafting touch)
    el("circle", {
      cx, cy, r: rPitch.toFixed(2),
      fill: "none",
      stroke: LINE_FAINT,
      "stroke-width": "0.5",
      "stroke-dasharray": "2 3",
    }, g);

    // Inner rim
    if (rInnerRim > rHub + 3) {
      el("circle", {
        cx, cy, r: rInnerRim.toFixed(2),
        fill: "none",
        stroke: stroke || INK,
        "stroke-width": "0.85",
      }, g);

      // Spokes
      for (let i = 0; i < spokes; i++) {
        const ang = (i * Math.PI * 2) / spokes;
        const x1 = cx + rHub * Math.cos(ang);
        const y1 = cy + rHub * Math.sin(ang);
        const x2 = cx + rInnerRim * Math.cos(ang);
        const y2 = cy + rInnerRim * Math.sin(ang);
        el("line", {
          x1: x1.toFixed(2), y1: y1.toFixed(2),
          x2: x2.toFixed(2), y2: y2.toFixed(2),
          stroke: stroke || INK,
          "stroke-width": cfg.spokeWidth || "1.6",
          "stroke-linecap": "round",
        }, g);
      }
    }

    // Center hub + jewel bearing
    el("circle", {
      cx, cy, r: rHub.toFixed(2),
      fill: "#F7F6F2",
      stroke: hubColor || INK,
      "stroke-width": "1.0",
    }, g);
    el("circle", {
      cx, cy, r: (rHub * 0.48).toFixed(2),
      fill: jewelColor || "none",
      stroke: BRASS,
      "stroke-width": "1.1",
    }, g);

    return g;
  }

  function createMicroScrew(parent, cx, cy, r, angleDeg) {
    const g = el("g", { transform: `rotate(${angleDeg} ${cx} ${cy})` }, parent);
    el("circle", { cx, cy, r, fill: "#F7F6F2", stroke: INK, "stroke-width": "0.9" }, g);
    el("line", {
      x1: cx - r * 0.72, y1: cy,
      x2: cx + r * 0.72, y2: cy,
      stroke: INK, "stroke-width": "0.85",
    }, g);
  }

  /**
   * Populate the procedural Swiss Watchmaker Movement SVG (#watch-svg).
   */
  function buildHorologySVG() {
    const svg = document.getElementById("watch-svg");
    if (!svg) return null;

    const cx = 200, cy = 200;
    const defs = el("defs", {}, svg);
    const clip = el("clipPath", { id: "case-clip" }, defs);
    el("circle", { cx, cy, r: 133 }, clip);

    const gMovement = el("g", { id: "g-movement" }, svg);

    // Architectural crosshair extensions + outer ticks (fade out as Act 2 frosted dial covers)
    const gDraft = el("g", { id: "g-draft" }, gMovement);
    const cross = el("g", { stroke: LINE_FAINT, "stroke-width": "0.8" }, gDraft);
    el("line", { x1: 200, y1: 12, x2: 200, y2: 46 }, cross);
    el("line", { x1: 200, y1: 354, x2: 200, y2: 388 }, cross);
    el("line", { x1: 12, y1: 200, x2: 46, y2: 200 }, cross);
    el("line", { x1: 354, y1: 200, x2: 388, y2: 200 }, cross);

    // Outer calibration ticks (60 fine hairline ticks outside bezel)
    const gTicks = el("g", { id: "g-ticks" }, gDraft);
    for (let i = 0; i < 60; i++) {
      const ang = (i * Math.PI * 2) / 60 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = 148;
      const r2 = major ? 162 : 155;
      el("line", {
        x1: (cx + r1 * Math.cos(ang)).toFixed(2),
        y1: (cy + r1 * Math.sin(ang)).toFixed(2),
        x2: (cx + r2 * Math.cos(ang)).toFixed(2),
        y2: (cy + r2 * Math.sin(ang)).toFixed(2),
        stroke: major ? INK_SOFT : LINE_FAINT,
        "stroke-width": major ? "1.0" : "0.65",
      }, gTicks);
    }

    // Concentric mainplate rings
    el("circle", { cx, cy, r: 142, fill: "rgba(255,255,255,0.42)", stroke: INK, "stroke-width": "1.15" }, gMovement);
    el("circle", { cx, cy, r: 134, fill: "none", stroke: LINE_FAINT, "stroke-width": "0.75" }, gMovement);
    el("circle", { cx, cy, r: 112, fill: "none", stroke: LINE_FAINT, "stroke-width": "0.65", "stroke-dasharray": "4 4" }, gMovement);

    // Exact meshing gear train contained cleanly inside the circular watch case (r <= 133)
    const gGears = el("g", { id: "g-gears", "clip-path": "url(#case-clip)" }, gMovement);
    const m = 2.62;
    const zMain = 36, rMain = (m * zMain) / 2;       // 47.16
    const zUp = 22,   rUp   = (m * zUp) / 2;         // 28.82
    const zLeft = 24, rLeft = (m * zLeft) / 2;       // 31.44
    const zEsc = 16,  rEsc  = (m * zEsc) / 2;        // 20.96
    const zReg = 18,  rReg  = (m * zReg) / 2;        // 23.58

    const aUp = -42 * (Math.PI / 180);
    const upX = cx + (rMain + rUp) * Math.cos(aUp);
    const upY = cy + (rMain + rUp) * Math.sin(aUp);

    const aLeft = 176 * (Math.PI / 180);
    const leftX = cx + (rMain + rLeft) * Math.cos(aLeft);
    const leftY = cy + (rMain + rLeft) * Math.sin(aLeft);

    const aEsc = 112 * (Math.PI / 180);
    const escX = cx + (rMain + rEsc) * Math.cos(aEsc);
    const escY = cy + (rMain + rEsc) * Math.sin(aEsc);

    const aReg = 6 * (Math.PI / 180);
    const regX = cx + (rMain + rReg) * Math.cos(aReg);
    const regY = cy + (rMain + rReg) * Math.sin(aReg);

    const gears = [
      {
        node: createSpokedGear(gGears, {
          id: "gear-main", cx, cy, rPitch: rMain, teeth: zMain, spokes: 5,
          stroke: INK, hubColor: BRASS, jewelColor: "#EBE6DC", strokeWidth: "1.1",
        }),
        cx, cy, ratio: 1.0, phase: 0,
      },
      {
        node: createSpokedGear(gGears, {
          id: "gear-up", cx: upX, cy: upY, rPitch: rUp, teeth: zUp, spokes: 5,
          stroke: INK, hubColor: INK, jewelColor: "rgba(176,147,106,0.22)", strokeWidth: "1.0",
        }),
        cx: upX, cy: upY, ratio: -zMain / zUp, phase: 9,
      },
      {
        node: createSpokedGear(gGears, {
          id: "gear-left", cx: leftX, cy: leftY, rPitch: rLeft, teeth: zLeft, spokes: 6,
          stroke: SAGE, hubColor: INK, jewelColor: "rgba(74,97,86,0.18)", strokeWidth: "1.0",
        }),
        cx: leftX, cy: leftY, ratio: -zMain / zLeft, phase: 7.5,
      },
      {
        node: createSpokedGear(gGears, {
          id: "gear-esc", cx: escX, cy: escY, rPitch: rEsc, teeth: zEsc, spokes: 4,
          stroke: INK_SOFT, hubColor: BRASS, jewelColor: "none", strokeWidth: "0.9",
        }),
        cx: escX, cy: escY, ratio: -zMain / zEsc, phase: 4,
      },
      {
        node: createSpokedGear(gGears, {
          id: "gear-reg", cx: regX, cy: regY, rPitch: rReg, teeth: zReg, spokes: 4,
          stroke: BRASS, hubColor: INK, jewelColor: "rgba(176,147,106,0.25)", strokeWidth: "0.95",
        }),
        cx: regX, cy: regY, ratio: -zMain / zReg, phase: 11,
      },
    ];

    // Three-arm curved Swiss bridge over the center barrel (matches Frame 1)
    const gBridge = el("g", { id: "g-bridge" }, gMovement);
    const bridgeAngles = [-90, 30, 150];
    bridgeAngles.forEach((deg, idx) => {
      const rad = deg * (Math.PI / 180);
      const bx = cx + 116 * Math.cos(rad);
      const by = cy + 116 * Math.sin(rad);
      const perpX = -Math.sin(rad) * 5.5;
      const perpY = Math.cos(rad) * 5.5;
      const sx = cx + 22 * Math.cos(rad);
      const sy = cy + 22 * Math.sin(rad);
      const pathD =
        `M ${(sx + perpX).toFixed(1)},${(sy + perpY).toFixed(1)} ` +
        `L ${(bx + perpX * 0.72).toFixed(1)},${(by + perpY * 0.72).toFixed(1)} ` +
        `A 8,8 0 0 1 ${(bx - perpX * 0.72).toFixed(1)},${(by - perpY * 0.72).toFixed(1)} ` +
        `L ${(sx - perpX).toFixed(1)},${(sy - perpY).toFixed(1)} Z`;
      el("path", {
        d: pathD,
        fill: "rgba(247, 246, 242, 0.92)",
        stroke: INK,
        "stroke-width": "1.05",
      }, gBridge);
      createMicroScrew(gBridge, bx, by, 4.6, 28 + idx * 47);
    });

    // Center brass jewel setting + movement pointer hand (Frame 1)
    el("circle", { cx, cy, r: 22, fill: "#F7F6F2", stroke: BRASS, "stroke-width": "2.2" }, gBridge);
    el("circle", { cx, cy, r: 16, fill: "none", stroke: INK, "stroke-width": "1.0" }, gBridge);
    const sweepHand = el("line", {
      x1: cx - 28, y1: cy + 28, x2: cx + 72, y2: cy - 72,
      stroke: INK, "stroke-width": "2.0", "stroke-linecap": "round",
    }, gBridge);
    el("circle", { cx, cy, r: 5.5, fill: SAGE, stroke: INK, "stroke-width": "1.2" }, gBridge);

    // =========================================================================
    // LAYER 2: FROSTED CLARITY DIAL (Glides smoothly over movement in Act 2)
    // =========================================================================
    const gDial = el("g", { id: "g-dial", opacity: "0" }, svg);

    // Subtle frosted translucent alabaster disc so gears still whisper underneath!
    el("circle", {
      cx, cy, r: 146,
      fill: "rgba(247, 246, 242, 0.84)",
      stroke: LINE_FAINT,
      "stroke-width": "1.2",
    }, gDial);
    el("circle", {
      cx, cy, r: 138,
      fill: "none",
      stroke: BRASS,
      "stroke-width": "0.9",
      opacity: "0.75",
    }, gDial);

    // 60 dial minute ticks + 12 brass baton hour indices (matches Frame 2)
    for (let i = 0; i < 60; i++) {
      const ang = (i * Math.PI * 2) / 60 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const r1 = isHour ? 120 : 129;
      const r2 = 135;
      el("line", {
        x1: (cx + r1 * Math.cos(ang)).toFixed(2),
        y1: (cy + r1 * Math.sin(ang)).toFixed(2),
        x2: (cx + r2 * Math.cos(ang)).toFixed(2),
        y2: (cy + r2 * Math.sin(ang)).toFixed(2),
        stroke: isHour ? BRASS : LINE_FAINT,
        "stroke-width": isHour ? "1.6" : "0.7",
        "stroke-linecap": "round",
      }, gDial);
    }

    // Minimalist obsidian hour & minute hands + sage jewel cap
    const dialHour = el("line", {
      x1: cx, y1: cy, x2: cx - 64, y2: cy - 38,
      stroke: INK, "stroke-width": "2.4", "stroke-linecap": "round",
    }, gDial);
    const dialMin = el("line", {
      x1: cx, y1: cy, x2: cx + 92, y2: cy - 58,
      stroke: INK, "stroke-width": "1.6", "stroke-linecap": "round",
    }, gDial);
    el("circle", { cx, cy, r: 6.5, fill: SAGE, stroke: INK, "stroke-width": "1.3" }, gDial);

    return { gMovement, gDraft, gDial, gears, sweepHand, dialHour, dialMin };
  }

  // =========================================================================
  // CONTINUOUS 7-ACT SCROLL CHOREOGRAPHY
  // =========================================================================
  const horology = buildHorologySVG();

  const brandName = document.getElementById("brand-name");
  const runtimePill = document.getElementById("runtime-pill");
  const scrollHint = document.getElementById("scroll-hint");

  const watchWrap = document.getElementById("watch-wrap");
  const cap1 = document.getElementById("cap-1");
  const cap2 = document.getElementById("cap-2");

  const stageHeartbeat = document.getElementById("stage-heartbeat");
  const ledgerWindow = document.getElementById("ledger-window");
  const cap3 = document.getElementById("cap-3");
  const cap4Wrap = document.getElementById("cap-4");
  const cap4Title = document.getElementById("cap4-title");
  const cap4Sub = document.getElementById("cap4-sub");
  const circuitNodes = [
    document.getElementById("node-0"),
    document.getElementById("node-1"),
    document.getElementById("node-2"),
    document.getElementById("node-3"),
  ];

  const stageProof = document.getElementById("stage-proof");
  const stageProducts = document.getElementById("stage-products");
  const stageClosing = document.getElementById("stage-closing");
  const progressDots = Array.from(document.querySelectorAll(".rail-dot"));

  const GEAR_COPY = [
    {
      title: "01 · Ingestion Gear — Canonical Ledger Parser",
      sub: "Tally XML & GSTR-2B today; QuickBooks, Xero, SAP & NetSuite CSVs auto-mapped into one Tamper-Proof Vault.",
    },
    {
      title: "02 · Deterministic Gear — Edge Ledger Engine (44 Rules)",
      sub: "100% of financial arithmetic, split-invoice detection, and GST reconciliation executes in deterministic code.",
    },
    {
      title: "03 · Continuity Gear — Crash-Proof Audit Journal",
      sub: "Automated drop-folder auditing with crash-proof overnight checkpoints—even after power loss or laptop sleep.",
    },
    {
      title: "04 · Sovereignty Gear — On-Device Reasoning Core",
      sub: "Strict voucher citation checks + offline Tamper-Proof Digital Seal licensing. Zero internet required.",
    },
  ];

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let targetP = 0;
  let currentP = 0;
  let idleDeg = 0;

  function readScrollProgress() {
    const track = document.getElementById("story-track");
    if (!track) return 0;
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    return clamp(window.scrollY / maxScroll, 0, 1);
  }

  window.addEventListener("scroll", () => {
    targetP = readScrollProgress();
  }, { passive: true });

  // Dot rail & Mobile Chapter Dial navigation
  const ACT_STOPS = [0.02, 0.22, 0.40, 0.56, 0.77, 0.88, 0.99];
  const ACT_LABELS = [
    "THE MOVEMENT",
    "THE DIAL",
    "THE HEARTBEAT",
    "FOUR QUIET GEARS",
    "MEASURED PRECISION",
    "THE WORKBENCHES",
    "LICENSING",
  ];
  const mActNum = document.getElementById("m-act-num");
  const mActLabel = document.getElementById("m-act-label");
  const mProgressFill = document.getElementById("m-progress-fill");
  const mPrev = document.getElementById("m-prev");
  const mNext = document.getElementById("m-next");
  let lastActiveAct = -1;

  function scrollToAct(idx) {
    const track = document.getElementById("story-track");
    if (!track) return;
    const clamped = clamp(idx, 0, ACT_STOPS.length - 1);
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({ top: Math.round(ACT_STOPS[clamped] * maxScroll), behavior: "smooth" });
  }

  progressDots.forEach((dot, idx) => {
    dot.addEventListener("click", () => scrollToAct(idx));
  });
  if (mPrev) mPrev.addEventListener("click", () => scrollToAct(Math.max(0, lastActiveAct - 1)));
  if (mNext) mNext.addEventListener("click", () => scrollToAct(Math.min(ACT_STOPS.length - 1, lastActiveAct + 1)));

  // =========================================================================
  // HOROLOGICAL CURSOR & ESCAPEMENT DRAFTING FX (Desktop + Touch Ripples)
  // =========================================================================
  const fxCanvas = document.getElementById("cursor-fx");
  const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
  const horoCursor = document.getElementById("horo-cursor");
  const horoReticle = horoCursor ? horoCursor.querySelector(".horo-reticle") : null;
  const horoJewel = horoCursor ? horoCursor.querySelector(".horo-jewel") : null;
  const isFinePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  let fxW = window.innerWidth;
  let fxH = window.innerHeight;
  function resizeFx() {
    if (!fxCanvas || !fxCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxW = window.innerWidth;
    fxH = window.innerHeight;
    fxCanvas.width = Math.round(fxW * dpr);
    fxCanvas.height = Math.round(fxH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFx();
  window.addEventListener("resize", resizeFx, { passive: true });

  let curX = fxW * 0.5, curY = fxH * 0.5;
  let retX = curX, retY = curY;
  let retAngle = 0;
  let retScale = 1;
  let targetRetScale = 1;
  let pointerSeen = false;
  let lastEmitX = curX, lastEmitY = curY;

  const trail = [];    // { x, y, born }
  const sparks = [];   // { x, y, vx, vy, born, life, kind, angle }
  const ripples = [];  // { x, y, born, life }

  function spawnRipple(x, y) {
    if (reducedMotion) return;
    ripples.push({ x, y, born: performance.now(), life: 560 });
    if (ripples.length > 14) ripples.shift();
  }

  function emitDraftingFx(x, y) {
    if (reducedMotion) return;
    const now = performance.now();
    const dx = x - lastEmitX;
    const dy = y - lastEmitY;
    const dist = Math.hypot(dx, dy);
    trail.push({ x, y, born: now });
    if (trail.length > 26) trail.shift();

    if (dist > 14) {
      const ang = Math.atan2(dy, dx);
      sparks.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: -Math.cos(ang) * (0.25 + Math.random() * 0.45) + (Math.random() - 0.5) * 0.35,
        vy: -Math.sin(ang) * (0.25 + Math.random() * 0.45) + (Math.random() - 0.5) * 0.35,
        born: now,
        life: 440 + Math.random() * 240,
        kind: Math.random() < 0.45 ? "cross" : "dot",
        angle: Math.random() * Math.PI,
      });
      if (sparks.length > 44) sparks.shift();
      lastEmitX = x;
      lastEmitY = y;
    }
  }

  if (isFinePointer && !reducedMotion && horoCursor) {
    document.body.classList.add("has-horo-cursor");
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      curX = e.clientX;
      curY = e.clientY;
      if (!pointerSeen) {
        retX = curX;
        retY = curY;
        pointerSeen = true;
        horoCursor.classList.add("visible");
      }
      emitDraftingFx(curX, curY);
      const hit = e.target && e.target.closest && e.target.closest("a, button, .c-node, .prod-tab, .rail-dot");
      horoCursor.classList.toggle("is-hover", Boolean(hit));
      targetRetScale = hit ? 1.28 : 1.0;
    }, { passive: true });

    window.addEventListener("pointerdown", (e) => {
      horoCursor.classList.add("is-down");
      targetRetScale = 0.82;
      spawnRipple(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener("pointerup", () => {
      horoCursor.classList.remove("is-down");
      targetRetScale = horoCursor.classList.contains("is-hover") ? 1.28 : 1.0;
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      horoCursor.classList.remove("visible");
      pointerSeen = false;
    });
  } else if (!reducedMotion) {
    // Touch devices: tactile escapement tap ripples + faint shimmer on drag
    window.addEventListener("touchstart", (e) => {
      if (!e.touches || !e.touches.length) return;
      const t = e.touches[0];
      lastEmitX = t.clientX;
      lastEmitY = t.clientY;
      spawnRipple(t.clientX, t.clientY);
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (!e.touches || !e.touches.length) return;
      const t = e.touches[0];
      emitDraftingFx(t.clientX, t.clientY);
    }, { passive: true });
  }

  function renderCursorAndFx(now) {
    // 1. Update desktop watchmaker loupe reticle
    if (isFinePointer && pointerSeen && horoReticle && horoJewel) {
      const dx = curX - retX;
      const dy = curY - retY;
      retX += dx * 0.16;
      retY += dy * 0.16;
      const speed = Math.hypot(dx, dy);
      retAngle = (retAngle + 0.18 + speed * 0.35) % 360;
      retScale += (targetRetScale - retScale) * 0.18;

      horoJewel.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
      horoReticle.style.transform =
        `translate3d(${retX.toFixed(1)}px, ${retY.toFixed(1)}px, 0) rotate(${retAngle.toFixed(1)}deg) scale(${retScale.toFixed(3)})`;
    }

    // 2. Draw horological drafting trail, micro-ticks & escapement ripples
    if (!fxCtx) return;
    fxCtx.clearRect(0, 0, fxW, fxH);

    // Prune & draw delicate warm-brass caliper ink trail
    while (trail.length && now - trail[0].born > 360) trail.shift();
    if (trail.length > 2) {
      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1];
        const p1 = trail[i];
        const age = (now - p1.born) / 360;
        const alpha = Math.max(0, (1 - age) * 0.28);
        fxCtx.beginPath();
        fxCtx.moveTo(p0.x, p0.y);
        fxCtx.lineTo(p1.x, p1.y);
        fxCtx.strokeStyle = `rgba(176, 147, 106, ${alpha.toFixed(3)})`;
        fxCtx.lineWidth = (1 - age) * 1.4;
        fxCtx.lineCap = "round";
        fxCtx.stroke();
      }
    }

    // Micro horological cross-ticks (+) & sage jewel dots
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const t = (now - s.born) / s.life;
      if (t >= 1) { sparks.splice(i, 1); continue; }
      s.x += s.vx;
      s.y += s.vy;
      const alpha = (1 - t) * 0.55;
      if (s.kind === "cross") {
        const sz = 2.6 * (1 - t * 0.35);
        fxCtx.save();
        fxCtx.translate(s.x, s.y);
        fxCtx.rotate(s.angle + t * 0.6);
        fxCtx.strokeStyle = `rgba(74, 97, 86, ${alpha.toFixed(3)})`;
        fxCtx.lineWidth = 0.85;
        fxCtx.beginPath();
        fxCtx.moveTo(-sz, 0); fxCtx.lineTo(sz, 0);
        fxCtx.moveTo(0, -sz); fxCtx.lineTo(0, sz);
        fxCtx.stroke();
        fxCtx.restore();
      } else {
        fxCtx.beginPath();
        fxCtx.arc(s.x, s.y, 1.35 * (1 - t * 0.3), 0, Math.PI * 2);
        fxCtx.fillStyle = `rgba(176, 147, 106, ${alpha.toFixed(3)})`;
        fxCtx.fill();
      }
    }

    // Concentric escapement click / tap ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      const t = (now - r.born) / r.life;
      if (t >= 1) { ripples.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - t, 3);
      const rad = 7 + ease * 36;
      const alpha = (1 - t) * 0.55;

      // Outer brass ring
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(176, 147, 106, ${alpha.toFixed(3)})`;
      fxCtx.lineWidth = 1.0;
      fxCtx.stroke();

      // Inner sage dashed ring + 4 cardinal ticks
      fxCtx.save();
      fxCtx.setLineDash([2, 4]);
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, rad * 0.68, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(74, 97, 86, ${(alpha * 0.85).toFixed(3)})`;
      fxCtx.lineWidth = 0.85;
      fxCtx.stroke();
      fxCtx.restore();

      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + ease * 0.35;
        fxCtx.beginPath();
        fxCtx.moveTo(r.x + Math.cos(a) * (rad - 3), r.y + Math.sin(a) * (rad - 3));
        fxCtx.lineTo(r.x + Math.cos(a) * (rad + 3), r.y + Math.sin(a) * (rad + 3));
        fxCtx.strokeStyle = `rgba(20, 25, 31, ${(alpha * 0.6).toFixed(3)})`;
        fxCtx.lineWidth = 0.85;
        fxCtx.stroke();
      }
    }
  }

  // Keyboard arrow navigation between acts
  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const p = readScrollProgress();
    let cur = 0;
    for (let i = 0; i < ACT_STOPS.length; i++) {
      if (p >= ACT_STOPS[i] - 0.04) cur = i;
    }
    const next = clamp(cur + (e.key === "ArrowDown" ? 1 : -1), 0, ACT_STOPS.length - 1);
    const track = document.getElementById("story-track");
    if (track) {
      e.preventDefault();
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      window.scrollTo({ top: Math.round(ACT_STOPS[next] * maxScroll), behavior: "smooth" });
    }
  });

  // Product & Proof Media switcher in Act 6
  const prodTabs = Array.from(document.querySelectorAll(".prod-tab"));
  const prodPanels = Array.from(document.querySelectorAll(".prod-panel"));
  const stageVideos = Array.from(document.querySelectorAll("#stage-products video"));

  function pauseAllStageVideos(exceptEl) {
    stageVideos.forEach((v) => {
      if (v !== exceptEl && !v.paused) v.pause();
    });
  }

  function activateProdTab(target, autoPlayMuted) {
    prodTabs.forEach((b) => b.classList.toggle("active", b.getAttribute("data-prod") === target));
    prodPanels.forEach((panel) => {
      const isMatch = panel.getAttribute("data-prod") === target;
      panel.classList.toggle("active", isMatch);
      const vid = panel.querySelector("video");
      if (vid) {
        if (!isMatch) {
          if (!vid.paused) vid.pause();
        } else if (autoPlayMuted) {
          vid.play().catch(() => {});
        }
      }
    });
  }

  prodTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-prod");
      activateProdTab(target, target === "demo");
    });
  });

  Array.from(document.querySelectorAll("[data-jump-prod]")).forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-jump-prod");
      activateProdTab(target, true);
    });
  });

  function setLayer(node, alpha, dy) {
    if (!node) return;
    node.style.opacity = alpha.toFixed(3);
    node.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
    node.style.pointerEvents = alpha > 0.35 ? "auto" : "none";
  }

  function renderFrame() {
    currentP = reducedMotion ? targetP : currentP + (targetP - currentP) * 0.09;
    if (!reducedMotion) idleDeg = (idleDeg + 0.06) % 360;

    const p = currentP;

    // Topbar progressive reveal (Frame 1: only E mark -> Frame 2: + THE EDGE COMPANY -> Frame 3: + 127.0.0.1)
    if (brandName) brandName.style.opacity = smoothstep(0.13, 0.22, p).toFixed(3);
    if (runtimePill) runtimePill.style.opacity = smoothstep(0.30, 0.38, p).toFixed(3);
    if (scrollHint) scrollHint.style.opacity = (1 - smoothstep(0.02, 0.09, p)).toFixed(3);

    // -----------------------------------------------------------------
    // ACTS 1 & 2: WATCHMAKER MOVEMENT -> FROSTED CLARITY DIAL (0.00 - 0.35)
    // -----------------------------------------------------------------
    const watchAlpha = 1 - smoothstep(0.28, 0.36, p);
    const dialAlpha = smoothstep(0.14, 0.23, p);
    const watchScale = 1 + dialAlpha * 0.10 + smoothstep(0.28, 0.36, p) * 0.08;
    if (watchWrap) {
      watchWrap.style.opacity = watchAlpha.toFixed(3);
      watchWrap.style.transform = `scale(${watchScale.toFixed(3)})`;
      watchWrap.style.pointerEvents = watchAlpha > 0.1 ? "auto" : "none";
    }

    if (horology && watchAlpha > 0.01) {
      const rotBase = p * 540 + idleDeg;
      for (const g of horology.gears) {
        const deg = rotBase * g.ratio + g.phase;
        g.node.setAttribute("transform", `rotate(${deg.toFixed(2)} ${g.cx.toFixed(2)} ${g.cy.toFixed(2)})`);
      }
      // Subtle dial reveal in Act 2 + graceful fade of Act 1 outer drafting ticks
      horology.gDial.setAttribute("opacity", dialAlpha.toFixed(3));
      if (horology.gDraft) horology.gDraft.setAttribute("opacity", (1 - dialAlpha).toFixed(3));
      const handDeg = smoothstep(0.14, 0.32, p) * 28;
      horology.dialMin.setAttribute("transform", `rotate(${handDeg.toFixed(2)} 200 200)`);
      horology.dialHour.setAttribute("transform", `rotate(${(handDeg * 0.18).toFixed(2)} 200 200)`);
    }

    // Act 1 & Act 2 captions (strictly one at a time!)
    const a1 = 1 - smoothstep(0.11, 0.17, p);
    setLayer(cap1, a1, (1 - a1) * -14);

    const a2 = actAlpha(p, 0.15, 0.21, 0.28, 0.34);
    setLayer(cap2, a2, (1 - a2) * 14);

    // -----------------------------------------------------------------
    // ACTS 3 & 4: HEARTBEAT CIRCUIT + LEDGER -> 4-GEAR SPOTLIGHT (0.32 - 0.72)
    // -----------------------------------------------------------------
    const hbAlpha = actAlpha(p, 0.31, 0.38, 0.67, 0.73);
    setLayer(stageHeartbeat, hbAlpha, (1 - hbAlpha) * 18);

    // Act 3 shows full Ledger + Circuit; Act 4 softly dims ledger & spotlights 1 gear at a time
    const inAct4 = smoothstep(0.46, 0.51, p);
    if (ledgerWindow) {
      const lAlpha = 1 - inAct4 * 0.72;
      ledgerWindow.style.opacity = lAlpha.toFixed(3);
      ledgerWindow.style.transform = `translate3d(0, ${(-inAct4 * 14).toFixed(1)}px, 0) scale(${(1 - inAct4 * 0.04).toFixed(3)})`;
    }

    const a3 = actAlpha(p, 0.33, 0.39, 0.45, 0.50);
    setLayer(cap3, a3, (1 - a3) * 10);

    const a4 = actAlpha(p, 0.48, 0.52, 0.67, 0.72);
    setLayer(cap4Wrap, a4, (1 - a4) * 10);

    if (inAct4 > 0.2) {
      const subT = clamp((p - 0.49) / 0.20, 0, 0.999);
      const activeIdx = Math.floor(subT * 4);
      circuitNodes.forEach((n, i) => {
        if (!n) return;
        n.classList.toggle("spotlight", i === activeIdx);
        n.classList.toggle("dimmed", i !== activeIdx);
      });
      const copy = GEAR_COPY[activeIdx];
      if (cap4Title && cap4Title.textContent !== copy.title) cap4Title.textContent = copy.title;
      if (cap4Sub && cap4Sub.textContent !== copy.sub) cap4Sub.textContent = copy.sub;
    } else {
      circuitNodes.forEach((n) => {
        if (!n) return;
        n.classList.remove("spotlight", "dimmed");
      });
    }

    // -----------------------------------------------------------------
    // ACT 5: MEASURED IN PRECISION (0.71 - 0.84)
    // -----------------------------------------------------------------
    const a5 = actAlpha(p, 0.71, 0.76, 0.81, 0.85);
    setLayer(stageProof, a5, (1 - a5) * 20);

    // -----------------------------------------------------------------
    // ACT 6: THE WORKBENCHES + PROOF REELS (0.83 - 0.94)
    // -----------------------------------------------------------------
    const a6 = actAlpha(p, 0.83, 0.87, 0.92, 0.95);
    setLayer(stageProducts, a6, (1 - a6) * 20);
    if (a6 < 0.15) pauseAllStageVideos(null);

    // -----------------------------------------------------------------
    // ACT 7: QUIET CLOSING & LICENSING (0.93 - 1.00)
    // -----------------------------------------------------------------
    const a7 = smoothstep(0.93, 0.97, p);
    setLayer(stageClosing, a7, (1 - a7) * 20);

    // Update right-edge chapter rail & mobile chapter dial
    let activeAct = 0;
    if (p >= 0.93) activeAct = 6;
    else if (p >= 0.83) activeAct = 5;
    else if (p >= 0.71) activeAct = 4;
    else if (p >= 0.48) activeAct = 3;
    else if (p >= 0.32) activeAct = 2;
    else if (p >= 0.15) activeAct = 1;
    progressDots.forEach((d, i) => d.classList.toggle("active", i === activeAct));

    if (activeAct !== lastActiveAct) {
      lastActiveAct = activeAct;
      if (mActNum) mActNum.textContent = `0${activeAct + 1} / 07`;
      if (mActLabel) mActLabel.textContent = ACT_LABELS[activeAct];
    }
    if (mProgressFill) {
      mProgressFill.style.width = `${Math.max(6, Math.round(p * 100))}%`;
    }

    renderCursorAndFx(performance.now());
    requestAnimationFrame(renderFrame);
  }

  targetP = readScrollProgress();
  currentP = targetP;
  requestAnimationFrame(renderFrame);
})();
