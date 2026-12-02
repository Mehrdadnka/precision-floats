const GlyphField = (() => {
  const GRID = 5;
  const GLYPHS = ["·", "—", "|", "/", "\\", "+"];
  const SEEDS = [];
  for (let i = 0; i < GRID * GRID; i++) SEEDS.push(Math.random() * 1000);

  const cells = [];
  let host = null;
  let analyser = null;
  let freqData = null;
  let rafId = null;
  let running = false;
  let t = 0;

  const smooth = { bass: 0, mid: 0, treble: 0 };
  let bass = 0, mid = 0, treble = 0;

  const config = {
    sensitivity: 1,
    bassReactivity: 1,
    midReactivity: 1,
    trebleReactivity: 1,
    glyphDensity: 1,
    motionAmount: 1,
    rotationAmount: 1,
    glyphAlpha: 1,
    smoothing: 0.14,
    idleEnergy: 1
  }

  const defaults = { ...config }

  function hash(x, y, seed) {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function noise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, seed);
    const b = hash(xi + 1, yi, seed);
    const c = hash(xi, yi + 1, seed);
    const d = hash(xi + 1, yi + 1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function readBands() {
    if (!analyser || !freqData) {
      const idle = config.idleEnergy;
      bass = (0.15 + Math.sin(t * 0.004) * 0.05) * idle;
      mid = (0.12 + Math.sin(t * 0.0031 + 1.2) * 0.04) * idle;
      treble = (0.10 + Math.sin(t * 0.0047 + 2.4) * 0.03) * idle;
      return;
    }
    analyser.getByteFrequencyData(freqData);
    const n = freqData.length;
    const bassEnd = Math.max(1, Math.floor(n * 0.08));
    const midEnd = Math.max(bassEnd + 1, Math.floor(n * 0.38));
    let b = 0, m = 0, h = 0;
    for (let i = 0; i < bassEnd; i++) b += freqData[i];
    for (let i = bassEnd; i < midEnd; i++) m += freqData[i];
    for (let i = midEnd; i < n; i++) h += freqData[i];
    const s = config.sensitivity;
    bass = Math.min(1, (b / (bassEnd * 255)) * s * config.bassReactivity);
    mid = Math.min(1, (m / ((midEnd - bassEnd) * 255)) * s * config.midReactivity);
    treble = Math.min(1, (h / ((n - midEnd) * 255)) * s * config.trebleReactivity);
  }

  function smoothBands() {
    const a = config.smoothing;
    smooth.bass += (bass - smooth.bass) * a;
    smooth.mid += (mid - smooth.mid) * a;
    smooth.treble += (treble - smooth.treble) * a;
  }

  function pickGlyph(row, phase, energy) {
    const rowBand = row < 2 ? smooth.treble : row < 4 ? smooth.mid : smooth.bass;
    const e = (rowBand * 0.7 + phase * 0.3) * config.glyphDensity;
    if (e < 0.22) return phase > 0.85 ? "|" : "·";
    if (e < 0.38) return phase > 0.5 ? "—" : "·";
    if (e < 0.58) return phase > 0.5 ? "/" : "\\";
    return phase > 0.7 ? "+" : "—";
  }

  function updateCell(cell, row, col, idx) {
    const seed = SEEDS[idx];
    const phase = noise2(col * 0.5 + t * 0.001, row * 0.5 + t * 0.0007, seed);
    const rowBand = row < 2 ? smooth.treble : row < 4 ? smooth.mid : smooth.bass;

    const glyph = pickGlyph(row, phase, rowBand);
    if (cell.glyphEl.textContent !== glyph) cell.glyphEl.textContent = glyph;

    const alpha = (0.28 + rowBand * 0.55 + phase * 0.12) * config.glyphAlpha;
    cell.glyphEl.style.opacity = Math.min(1, Math.max(0.15, alpha)).toFixed(3);

    const m = config.motionAmount;
    const dx = (noise2(col * 0.7 + t * 0.0015, row * 0.7, seed + 1) - 0.5) * 2.2 * rowBand * m;
    const dy = (noise2(col * 0.7, row * 0.7 + t * 0.0015, seed + 2) - 0.5) * 2.2 * rowBand * m;
    cell.glyphEl.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
  }

  function frame() {
    if (!running) return;
    readBands();
    smoothBands();

    const rot = Math.max(-2.2, Math.min(2.2, (smooth.bass - 0.14) * 4.5 * config.rotationAmount));
    host.style.transform = `rotate(${rot.toFixed(2)}deg)`;

    for (let i = 0; i < cells.length; i++) {
      updateCell(cells[i], Math.floor(i / GRID), i % GRID, i);
    }

    t++;
    rafId = requestAnimationFrame(frame);
  }

  function buildGrid() {
    host.innerHTML = "";
    cells.length = 0;
    for (let i = 0; i < GRID * GRID; i++) {
      const cell = document.createElement("span");
      cell.className = "glyph-cell";
      const glyphEl = document.createElement("span");
      glyphEl.className = "glyph-glyph";
      glyphEl.textContent = "·";
      cell.appendChild(glyphEl);
      host.appendChild(cell);
      cells.push({ el: cell, glyphEl });
    }
  }

  function attach(hostEl, analyserRef) {
    host = hostEl;
    analyser = analyserRef;
    freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    buildGrid();
    if (!running) {
      running = true;
      frame();
    }
  }

  function setAnalyser(a) {
    analyser = a;
    freqData = a ? new Uint8Array(a.frequencyBinCount) : null;
  }

  function setConfig(partial) {
    Object.assign(config, partial);
  }

  function getConfig() {
    return { ...config };
  }

  function resetConfig() {
    Object.assign(config, defaults);
    return { ...config };
  }

  return { attach, setAnalyser, setConfig, getConfig, resetConfig };
})();

export default GlyphField;