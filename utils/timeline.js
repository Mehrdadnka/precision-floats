// timeline.js
import Playback from "./playback.js";

const Timeline = (() => {
  const BPM = 86;
  const RHYTHM_CYCLE_SECONDS = 60 / BPM * 4;
  const HARMONY_CYCLE_SECONDS = 60 / BPM * 16;

  const LAYERS = {
    rhythm: {
      totalCycles: 56,
      cycleSeconds: RHYTHM_CYCLE_SECONDS,
      sections: [
        { count: 2, type: "intro", label: "Silence" },
        { count: 6, type: "drums", label: "Drum intro" },
        { count: 8, type: "main", label: "Main A" },
        { count: 8, type: "main", label: "Main B" },
        { count: 4, type: "variation", label: "Breakdown" },
        { count: 5, type: "main", label: "Main C" },
        { count: 7, type: "silence", label: "Silence" },
        { count: 6, type: "outro", label: "Drum outro" },
        { count: 10, type: "silence", label: "Silence" }
      ]
    },
    harmony: {
      totalCycles: 14,
      cycleSeconds: HARMONY_CYCLE_SECONDS,
      sections: [
        { count: 2, type: "intro", label: "Harmonic intro" },
        { count: 2, type: "main", label: "C minor / Ab / F" },
        { count: 1, type: "variation", label: "Modal shift" },
        { count: 1, type: "main", label: "Ninth color" },
        { count: 1, type: "silence", label: "Harmonic rest" },
        { count: 2, type: "main", label: "C minor / Ab / F  / Ninth color" },
        { count: 3, type: "outro", label: "Outro harmony" },
        { count: 2, type: "silence",   label: "Silence + last sequence (modal closure)" }
      ]
    }
  };

  const LEGENDS = {
    rhythm: [
      { c: "#68714c", label: "Intro" },
      { c: "#89945d", label: "Drums" },
      { c: "#a7b477", label: "Main" },
      { c: "#d1d9a1", label: "Variation" },
      { c: "#59634a", label: "Silence" },
      { c: "#77825a", label: "Outro" }
    ],
    harmony: [
      { c: "#4f5a7a", label: "Intro" },
      { c: "#6d7ea3", label: "Harmonic" },
      { c: "#8fa4c9", label: "Variation" },
      { c: "#59634a", label: "Silence" },
      { c: "#7a8fb5", label: "Outro" }
    ]
  };

  let currentLayer = "rhythm";
  let cells = [];
  let currentCycle = -1;
  let liveLabelEl = null;
  let pendingSeekCycle = -1;
  let activeUnsubscribe = null;
  let cachedCycles = {};

  function getLayer() { return LAYERS[currentLayer]; }

  function getCycles(layer) {
    if (cachedCycles[layer]) return cachedCycles[layer];
    const out = [];
    let sectionStart = 0;
    LAYERS[layer].sections.forEach((sec, sIdx) => {
      for (let i = 0; i < sec.count; i++) {
        out.push({
          index: out.length,
          label: sec.label,
          type: sec.type,
          sectionIndex: sIdx,
          sectionStart,
          sectionEnd: sectionStart + sec.count - 1
        });
      }
      sectionStart += sec.count;
    });
    cachedCycles[layer] = out;
    return out;
  }

  function seekToCycle(index) {
    if (seekLocked) return;
    seekLocked = true;
    setTimeout(() => { seekLocked = false; }, 120);

    const layer = getLayer();
    const snap = Playback.getState();

    if (!snap.duration) {
      pendingSeekCycle = index;
      const audio = Playback.getAudio();
      if (audio && !audio.src) {
        const first = document.querySelector("[data-audio]");
        if (first) Playback.setSource(first.dataset.audio);
      }
      return;
    }

    const targetTime = Math.min(index * layer.cycleSeconds, snap.duration - 0.5);
    Playback.seekToTime(targetTime);
    if (snap.paused) Playback.play();
  }

  let seekLocked = false;

  function resetBars(cell) {
    if (!cell) return;
    cell.style.setProperty("--bass", 0);
    cell.style.setProperty("--mid", 0);
    cell.style.setProperty("--treble", 0);
  }

  function highlightSection(index) {
    const list = document.getElementById("sectionList");
    if (!list) return;
    const rows = list.querySelectorAll(".section-row");
    const layer = getLayer();
    let cursor = 0;
    let active = -1;
    layer.sections.forEach((sec, i) => {
      if (index >= cursor && index < cursor + sec.count) active = i;
      cursor += sec.count;
    });
    rows.forEach((row, i) => {
      row.classList.toggle("is-active", i === active);
    });
  }

  function setPlaying(index) {
    if (index === currentCycle) return;
    if (currentCycle >= 0 && cells[currentCycle]) {
      cells[currentCycle].classList.remove("playing");
      resetBars(cells[currentCycle]);
    }
    currentCycle = index;
    if (index >= 0 && cells[index]) {
      cells[index].classList.add("playing");
    }
    highlightSection(index);
    if (liveLabelEl) {
      if (index < 0) {
        liveLabelEl.innerHTML = "—";
      } else {
        const c = getCycles(currentLayer)[index];
        liveLabelEl.innerHTML = `<span class="live-label">${c.label} · </span>${index + 1}/${getLayer().totalCycles}`;
      }
    }
  }

  function clearHighlight() {
    if (currentCycle >= 0 && cells[currentCycle]) {
      cells[currentCycle].classList.remove("playing");
      resetBars(cells[currentCycle]);
    }
    currentCycle = -1;
    const list = document.getElementById("sectionList");
    if (list) list.querySelectorAll(".section-row").forEach(r => r.classList.remove("is-active"));
    if (liveLabelEl) liveLabelEl.textContent = "—";
  }

  function renderLegend() {
    const el = document.getElementById("legend");
    if (!el) return;
    const items = LEGENDS[currentLayer] || LEGENDS.rhythm;
    el.innerHTML = items.map(i => `<span><i style="--c:${i.c}"></i>${i.label}</span>`).join("");
  }

  function bindCell(cell, index) {
    const handle = (e) => {
      if(seekLocked) return;
      e.preventDefault();
      e.stopPropagation();
      seekToCycle(index);
    };
    cell.addEventListener("click", handle);
    cell.addEventListener("touchend", handle, { passive: false });
  }

  function buildTimeline() {
    const container = document.getElementById("timeline");
    if (!container) return;
    const layer = getLayer();
    const cycles = getCycles(currentLayer);
    container.innerHTML = "";
    container.dataset.layer = currentLayer;
    container.style.gridTemplateColumns = `repeat(${layer.totalCycles}, minmax(0, 1fr))`;
    cells = [];

    cycles.forEach(cycle => {
      const cell = document.createElement("i");
      cell.className = `cycle ${cycle.type}`;
      cell.title = `${cycle.label} · cycle ${cycle.index + 1}`;
      cell.dataset.cycle = cycle.index;

      const mid = document.createElement("span");
      cell.appendChild(mid);

      cell.style.setProperty("--bass", 0);
      cell.style.setProperty("--mid", 0);
      cell.style.setProperty("--treble", 0);

      bindCell(cell, cycle.index);
      container.appendChild(cell);
      cells.push(cell);
    });

    renderLegend();
  }

  function buildSectionList() {
    const list = document.getElementById("sectionList");
    if (!list) return;
    const layer = getLayer();
    list.innerHTML = "";
    let cursor = 0;
    layer.sections.forEach((sec, i) => {
      const row = document.createElement("div");
      row.className = "section-row";
      const startCycle = cursor;
      row.innerHTML = `<span>${String(i + 1).padStart(2, "0")} / ${sec.label}</span><span>${String(sec.count).padStart(2, "0")} cycles</span>`;
      row.style.cursor = "pointer";
      row.title = `Seek to ${sec.label}`;
      const handle = (e) => {
        if(seekLocked) return;
        e.preventDefault();
        e.stopPropagation();
        seekToCycle(startCycle);
      };
      row.addEventListener("click", handle);
      row.addEventListener("touchend", handle, { passive: false });
      list.appendChild(row);
      cursor += sec.count;
    });
  }

  function ensureLiveLabel() {
    const panel = document.querySelector(".structure-panel");
    if (!panel) return;
    liveLabelEl = document.getElementById("structureLiveLabel");
    if (liveLabelEl) return;

    const label = panel.querySelector(".panel-label");
    if (!label) return;

    liveLabelEl = document.createElement("span");
    liveLabelEl.id = "structureLiveLabel";
    liveLabelEl.className = "live-tag";
    liveLabelEl.textContent = "—";

    const row = document.createElement("div");
    row.className = "panel-head";
    label.replaceWith(row);
    row.appendChild(label);
    row.appendChild(liveLabelEl);
  }

  function subscribeActive() {
    if (activeUnsubscribe) activeUnsubscribe();
    activeUnsubscribe = Playback.subscribe(snap => {
      if (pendingSeekCycle >= 0 && snap.duration > 0) {
        const idx = pendingSeekCycle;
        pendingSeekCycle = -1;
        Playback.seekToTime(Math.min(idx * getLayer().cycleSeconds, snap.duration - 0.5));
        if (snap.paused) Playback.play();
      }

      if (snap.duration > 0) {
        const layer = getLayer();
        const idx = Math.min(
          layer.totalCycles - 1,
          Math.max(0, Math.floor(snap.currentTime / layer.cycleSeconds))
        );
        setPlaying(idx);
      } else {
        setPlaying(-1);
      }
    });
  }

  function switchLayer(layer) {
    if (!LAYERS[layer] || layer === currentLayer) return;
    if (activeUnsubscribe) { activeUnsubscribe(); activeUnsubscribe = null; }
    currentLayer = layer;
    currentCycle = -1; 
    clearHighlight();
    document.querySelectorAll(".structure-tab").forEach(t => {
      t.classList.toggle("active", t.dataset.layer === layer);
    });
    buildTimeline();
    buildSectionList();
    subscribeActive();
  }

  function bindTabs() {
    document.querySelectorAll(".structure-tab").forEach(tab => {
      tab.addEventListener("click", (e) => {
        e.preventDefault();
        switchLayer(tab.dataset.layer);
      });
    });
  }

  function init() {
    buildTimeline();
    buildSectionList();
    ensureLiveLabel();
    bindTabs();
    subscribeActive();
  }

  function getActiveCell() {
    if (currentCycle < 0) return null;
    return cells[currentCycle] || null;
  }

  return {
    init,
    clearHighlight,
    seekToCycle,
    getActiveCell,
    get TOTAL_CYCLES() { return getLayer().totalCycles; },
    get SECTIONS() { return getLayer().sections; }
  };
})();

export default Timeline;
