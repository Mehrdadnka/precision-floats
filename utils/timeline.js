// timeline.js
import Playback from "./playback.js";

const Timeline = (() => {
  const SECTIONS = [
    { count: 2, type: "intro",     label: "Silence" },
    { count: 6, type: "drums",     label: "Drum intro" },
    { count: 8, type: "main",      label: "Main A" },
    { count: 8, type: "main",      label: "Main B" },
    { count: 4, type: "variation", label: "Variation" },
    { count: 5, type: "main",      label: "Main C" },
    { count: 7, type: "silence",   label: "Silence" },
    { count: 6, type: "outro",     label: "Drum outro" },
    { count: 10, type: "silence",  label: "Silence" }
  ];

  const TOTAL_CYCLES = SECTIONS.reduce((n, s) => n + s.count, 0);

  const CYCLES = (() => {
    const out = [];
    let sectionStart = 0;
    SECTIONS.forEach((sec, sIdx) => {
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
    return out;
  })();

  let cells = [];
  let currentCycle = -1;
  let liveLabelEl = null;
  let pendingSeekCycle = -1;

  function seekToCycle(index) {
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
    Playback.seekToRatio(index / TOTAL_CYCLES);
    if (snap.paused) Playback.play();
  }

  function resetBars(cell) {
    if (!cell) return;
    cell.style.setProperty("--bass", 0);
    cell.style.setProperty("--mid", 0);
    cell.style.setProperty("--treble", 0);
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
    if (liveLabelEl) {
      if (index < 0) {
        liveLabelEl.textContent = "—";
      } else {
        const c = CYCLES[index];
        liveLabelEl.textContent = `${c.label} · cycle ${index + 1}/${TOTAL_CYCLES}`;
      }
    }
  }

  function clearHighlight() {
    if (currentCycle >= 0 && cells[currentCycle]) {
      cells[currentCycle].classList.remove("playing");
      resetBars(cells[currentCycle]);
    }
    currentCycle = -1;
    if (liveLabelEl) liveLabelEl.textContent = "—";
  }

  function buildTimeline() {
    const container = document.getElementById("timeline");
    if (!container) return;
    container.innerHTML = "";
    cells = [];

    CYCLES.forEach(cycle => {
      const cell = document.createElement("i");
      cell.className = `cycle ${cycle.type}`;
      cell.title = `${cycle.label} · cycle ${cycle.index + 1}`;
      cell.dataset.cycle = cycle.index;

      const mid = document.createElement("span");
      cell.appendChild(mid);

      cell.style.setProperty("--bass", 0);
      cell.style.setProperty("--mid", 0);
      cell.style.setProperty("--treble", 0);

      cell.addEventListener("click", () => seekToCycle(cycle.index));
      container.appendChild(cell);
      cells.push(cell);
    });
  }

  function bindSectionRows() {
    const rows = document.querySelectorAll(".structure-panel .section-row");
    if (!rows.length) return;

    let cursor = 0;
    rows.forEach((row, i) => {
      const sec = SECTIONS[i];
      if (!sec) return;
      row.dataset.cycle = cursor;
      row.dataset.endCycle = cursor + sec.count - 1;
      row.title = `Seek to ${sec.label} (cycle ${cursor + 1})`;
      row.style.cursor = "pointer";
      row.addEventListener("click", () => seekToCycle(cursor));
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

  function init() {
    buildTimeline();
    bindSectionRows();
    ensureLiveLabel();

    Playback.subscribe(snap => {
      if (pendingSeekCycle >= 0 && snap.duration > 0) {
        const idx = pendingSeekCycle;
        pendingSeekCycle = -1;
        Playback.seekToRatio(idx / TOTAL_CYCLES);
        if (snap.paused) Playback.play();
      }

      if (snap.duration > 0) {
        const ratio = snap.currentTime / snap.duration;
        const idx = Math.min(TOTAL_CYCLES - 1, Math.floor(ratio * TOTAL_CYCLES));
        setPlaying(idx);
      } else {
        setPlaying(-1);
      }
    });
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
    TOTAL_CYCLES,
    SECTIONS
  };
})();

export default Timeline