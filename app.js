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

    Playback.bind(document.getElementById("audio"));

    const audioEl = document.getElementById("audio");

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

      Playback.subscribe(snap => {
        if (!snap.paused && !snap.ended) {
          const graph = AudioGraph.get();
          if (graph.analyser) GlyphField.setAnalyser(graph.analyser);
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