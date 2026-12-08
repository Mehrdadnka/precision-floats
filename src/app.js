// Precision Floats — Generative music and interactive audiovisual work.
// Copyright (C) 2026  Mehrdad Nakhaei

// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.

// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.

// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

import Visualizer from './components/Visualizer.js'
import Playback from './utils/playback.js'
import Player from './components/Player.js'
import MiniPlayer from './components/MiniPlayer.js'
import Timeline from './utils/timeline.js'
import SourceLoader from './sourceLoader.js'
import SourceCopy from './sourceCopy.js'
import Tips from './components/Tips.js'
import UI from './ui.js'
import TypewriterPanel from './components/typewriterPanel.js'
import AudioGraph from './components/AudioGraph.js'
import EQControl from './components/eqControl.js'
import VizControl from './components/vizControl.js'
import GlyphField from './components/glyphField.js'

const App = (() => {
  const AUDIO_URL = "./src/assets/precision-floats-main.mp3";
  const MAX_RETRIES = 3;
  const ATTEMPT_TIMEOUT_MS = 120000;

  async function preloadAudioWithProgress(url, onProgress) {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);

        const response = await fetch(url, {
          signal: controller.signal,
          cache: "no-cache"
        });
        clearTimeout(timeout);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const total = Number(response.headers.get("Content-Length")) || 0;
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          if (onProgress && total) onProgress(received / total);
        }

        const blob = new Blob(chunks, {
          type: response.headers.get("Content-Type") || "audio/mpeg"
        });

        const objectUrl = URL.createObjectURL(blob);
        const audioEl = document.getElementById("audio");
        audioEl.src = objectUrl;

        await new Promise((resolve, reject) => {
          if (audioEl.readyState >= 1) return resolve();
          const onMeta = () => { cleanup(); resolve(); };
          const onErr = () => { cleanup(); reject(new Error("audio error")); };
          const onTimeout = () => { cleanup(); reject(new Error("metadata timeout")); };
          const timer = setTimeout(onTimeout, 15000);
          const cleanup = () => {
            clearTimeout(timer);
            audioEl.removeEventListener("loadedmetadata", onMeta);
            audioEl.removeEventListener("error", onErr);
          };
          audioEl.addEventListener("loadedmetadata", onMeta);
          audioEl.addEventListener("error", onErr);
        });

        return true;
      } catch (err) {
        console.warn(`Preload attempt ${attempt + 1}/${MAX_RETRIES} failed:`, err);
        if (attempt === MAX_RETRIES - 1) throw err;
        await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
  }

  async function boot() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./src/sw.js").catch(console.error);
    }

    const overlay = document.getElementById("bootOverlay");
    const audioEl = document.getElementById("audio");
    const isBot = /Googlebot|bingbot|YandexBot|DuckDuckBot|Baiduspider/i.test(navigator.userAgent);

    if (isBot) {
      if (overlay) overlay.remove();
    } else {
      if (overlay) overlay.setAttribute("aria-hidden", "false");

      const progressEl = document.getElementById("bootProgress");

      try {
        await preloadAudioWithProgress(AUDIO_URL, (ratio) => {
          if (progressEl) {
            progressEl.textContent = `${Math.round(ratio * 100)}%`;
          }
        });
      } catch (e) {
        console.warn("Preload failed after retries:", e);
      }

      await new Promise((r) => setTimeout(r, 350));
      if (overlay) {
        overlay.classList.add("is-done");
        setTimeout(() => overlay.remove(), 900);
      }
    }

    Playback.bind(audioEl);

    const unlock = async () => {
      await AudioGraph.ensure(audioEl);
      document.removeEventListener("pointerdown", unlock);
    };
    document.addEventListener("pointerdown", unlock, { once: true });

    UI.init();
    Player.init();
    MiniPlayer.init();
    Visualizer.attach(document.getElementById("visualizer"));
    Timeline.init();
    SourceCopy.init();
    TypewriterPanel.init();
    EQControl.init();
    VizControl.init();

    const glyphHost = document.getElementById("glyphHost");
    if (glyphHost) {
      const graph = AudioGraph.get();
      GlyphField.attach(glyphHost, graph.analyser);
      Playback.subscribe((snap) => {
        if (!snap.paused && !snap.ended) {
          const g = AudioGraph.get();
          if (g.analyser) GlyphField.setAnalyser(g.analyser);
        }
      });
    }

    await SourceLoader.inject();
    Tips.init();

    window.addEventListener("resize", () => Visualizer.handleResize());
  }

  return { boot };
})();

document.addEventListener("DOMContentLoaded", () => App.boot());