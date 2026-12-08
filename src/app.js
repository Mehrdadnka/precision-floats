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
async function boot() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./src/sw.js").catch(console.error);
  }

  const overlay = document.getElementById("bootOverlay");
  const audioEl = document.getElementById("audio");
  const AUDIO_URL = "./src/assets/precision-floats-main.mp3";

  const isBot = /Googlebot|bingbot|YandexBot|DuckDuckBot|Baiduspider/i.test(navigator.userAgent);

  if (isBot) {
    if (overlay) overlay.remove();
  } else {
    if (overlay) overlay.setAttribute("aria-hidden", "false");

    try {
      const tempAudio = new Audio();
      tempAudio.preload = "auto";
      tempAudio.muted = true;
      tempAudio.src = AUDIO_URL;
      
      await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          tempAudio.removeEventListener("canplaythrough", finish);
          tempAudio.removeEventListener("error", finish);
          resolve();
        };

        tempAudio.addEventListener("canplaythrough", finish, { once: true });
        tempAudio.addEventListener("error", finish, { once: true });
        tempAudio.play().catch(() => setTimeout(finish, 8000));
        setTimeout(finish, 60000);
      });

      tempAudio.pause();
      tempAudio.src = "";
    } catch (e) {
      console.warn("Preload failed:", e);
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