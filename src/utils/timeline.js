import Playback from "./playback.js";
import AudioGraph from "../components/AudioGraph.js";
import Visualizer from "../components/Visualizer.js";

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
        { count: 2, type: "intro",     label: "Harmonic intro" },
        { count: 2, type: "main",      label: "C minor / Ab / F" },
        { count: 1, type: "variation", label: "Modal shift" },
        { count: 1, type: "main",      label: "Ninth color" },
        { count: 1, type: "rest",      label: "Harmonic rest" },
        { count: 2, type: "main",      label: "C minor / Ab / F / Ninth color" },
        { count: 3, type: "outro",     label: "Outro harmony" },
        { count: 2, type: "closure",   label: "Last sequence (modal closure)" }
      ]
    }
  };

  const TYPE_COLORS = {
    rhythm: { intro:"#3a3e24", drums:"#626a40", main:"#a7b477",
              variation:"#666c44", silence:"#282e1f", outro:"#3b4024" },
    harmony:{ intro:"#3a3e24", main:"#a7b477", variation:"#666c44",
              silence:"#282e1f", outro:"#3b4024", closure:"#212514" }
  };
  const TYPE_LABELS = {
    rhythm: { intro:"Intro", drums:"Drums", main:"Main",
              variation:"Variation", silence:"Silence", outro:"Outro" },
    harmony:{ intro:"Intro", main:"Harmonic", variation:"Variation",
              rest:"Rest", outro:"Outro", closure:"Closure" }
  };

  let currentLayer = "rhythm";
  let cells = [];
  let currentCycle = -1;
  let liveLabelEl = null;
  let pendingSeekCycle = -1;
  let activeUnsubscribe = null;
  let cachedCycles = {};
  let seekLocked = false;

  function colorFor(type) {
    return (TYPE_COLORS[currentLayer] || {})[type] || "#59634a";
  }
  function labelFor(type) {
    return (TYPE_LABELS[currentLayer] || {})[type] || type;
  }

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

  async function ensureAudioGraph() {
    const audio = Playback.getAudio();
    if (!audio) return null;
    if (!audio.src) {
      const first = document.querySelector("[data-audio]");
      if (first?.dataset.audio) Playback.setSource(first.dataset.audio);
      else { 
        console.warn("[Timeline] no audio source found"); 
        return null; 
      }
    }
    try {
      const graph = await AudioGraph.ensure(audio);
      if (graph) Visualizer.setAnalyser(graph.analyser);
      return graph;
    } catch (err) {
      console.error("[Timeline] AudioGraph.ensure failed:", err);
      return null;
    }
  }

  async function seekToCycle(index) {
    if (seekLocked) return;
    seekLocked = true;
    try {
      const graph = await ensureAudioGraph();
      const layer = getLayer();
      const snap = Playback.getState();
      if (!snap.duration) { pendingSeekCycle = index; return; }
      const targetTime = Math.min(index * layer.cycleSeconds, snap.duration - 0.5);
      Playback.seekToTime(targetTime);
      if (snap.paused) Playback.play();
    } finally {
      setTimeout(() => seekLocked = false, 150);
    }
  }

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
    const seen = new Set();
    const items = getLayer().sections
      .filter(s => !seen.has(s.type) && seen.add(s.type))
      .map(s => ({ c: colorFor(s.type), label: labelFor(s.type) }));
    el.innerHTML = items.map(i =>
      `<span><i style="--c:${i.c}"></i>${i.label}</span>`).join("");
  }

function bindCell(cell, index) {
  const handle = (e) => {
    if (seekLocked) return;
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
      cell.style.setProperty("--c", colorFor(cycle.type));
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
        if (seekLocked) return;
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

        if (currentLayer === "harmony") {
          const cell = cells[idx];
          if (cell && snap.frequencyData && snap.frequencyData.length) {
            const freq = snap.frequencyData;
            const bassEnd = Math.floor(freq.length * 0.15);
            const midEnd = Math.floor(freq.length * 0.55);
            let bass = 0, mid = 0, treble = 0;
            for (let i = 0; i < bassEnd; i++) bass += freq[i];
            for (let i = bassEnd; i < midEnd; i++) mid += freq[i];
            for (let i = midEnd; i < freq.length; i++) treble += freq[i];
            bass = bass / bassEnd / 255;
            mid = mid / (midEnd - bassEnd) / 255;
            treble = treble / (freq.length - midEnd) / 255;
            cell.style.setProperty("--bass", bass.toFixed(3));
            cell.style.setProperty("--mid", mid.toFixed(3));
            cell.style.setProperty("--treble", treble.toFixed(3));
          }
        } else if (currentLayer === "rhythm") {
          const cell = cells[idx];
          if (cell && snap.waveformData && snap.waveformData.length) {
            const wave = snap.waveformData;
            let energy = 0;
            for (let i = 0; i < wave.length; i++) energy += Math.abs(wave[i] - 128);
            energy = energy / wave.length / 128;
            const bass = Math.min(1, energy * 2.5);
            const mid = Math.min(1, energy * 1.5);
            const treble = Math.min(1, energy * 2);
            cell.style.setProperty("--bass", bass.toFixed(3));
            cell.style.setProperty("--mid", mid.toFixed(3));
            cell.style.setProperty("--treble", treble.toFixed(3));
          }
        }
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