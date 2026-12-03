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
      navigator.serviceWorker.register("./sw.js").catch(console.error);
    }

    const overlay = document.getElementById("bootOverlay");
    const bar = document.getElementById("bootProgressBar");
    const pct = document.getElementById("bootPercent");
    const audioEl = document.getElementById("audio");
    const AUDIO_URL = "assets/precision-floats-main.wav";

    const isBot = /Googlebot|bingbot|YandexBot|DuckDuckBot|Baiduspider/i.test(navigator.userAgent);

    if (isBot) {
      if (overlay) overlay.remove();
    } else {
      if (overlay) overlay.setAttribute("aria-hidden", "false");

      const setProgress = (v) => {
        if (!bar || !pct) return;
        const val = Math.max(0, Math.min(100, v));
        bar.style.width = val + "%";
        pct.textContent = Math.round(val) + "%";
      };

      setProgress(0);

      let totalBytes = 0;
      try {
        const head = await fetch(AUDIO_URL, { method: "HEAD", cache: "no-cache" });
        totalBytes = Number(head.headers.get("Content-Length")) || 0;
      } catch (e) {}

      await new Promise((resolve) => {
        audioEl.muted = true;
        audioEl.preload = "auto";

        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          audioEl.pause();
          audioEl.currentTime = 0;
          audioEl.muted = false;
          resolve();
        };

        audioEl.addEventListener("canplaythrough", finish, { once: true });
        audioEl.addEventListener("error", finish, { once: true });

        audioEl.src = AUDIO_URL;
        audioEl.play().catch(() => {
          setTimeout(finish, 8000);
        });

        setTimeout(finish, 60000);
      });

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