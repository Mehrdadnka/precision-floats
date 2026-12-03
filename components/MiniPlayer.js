import TimeFormat from '../utils/timeFormat.js'
import AudioGraph from './AudioGraph.js'
import Playback from '../utils/playback.js'
import Visualizer from './Visualizer.js';
import Timeline from '../utils/timeline.js';

const MiniPlayer = (() => {
  let playBtn, stopBtn, repeatBtn, seek, current, duration;

  function syncPlayIcon(playing) {
    const svg = playBtn.querySelector("svg");
    if (!svg) return;
    svg.innerHTML = playing
      ? '<rect x="5" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="15" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>'
      : '<polygon points="6,3 20,12 6,21" fill="currentColor" stroke="none"/>';
  }

  function render(snap) {
    syncPlayIcon(!snap.paused && !snap.ended);

    if (!snap.seeking) {
      seek.value = String(Math.round(snap.ratio * 1000));
      seek.style.setProperty("--p", `${snap.progress}%`);
      current.textContent = TimeFormat.format(snap.currentTime);
    } else {
      const ratio = Number(seek.value) / 1000;
      seek.style.setProperty("--p", `${ratio * 100}%`);
      current.textContent = TimeFormat.format(ratio * snap.duration);
    }

    duration.textContent = TimeFormat.format(snap.duration);
    repeatBtn.setAttribute("aria-pressed", String(Playback.getAudio().loop));
  }

  async function onPlay() {
    if (!Playback.getAudio().src) {
      const first = document.querySelector("[data-audio]");
      if (first) Playback.setSource(first.dataset.audio);
    }
    const graph = await AudioGraph.ensure(Playback.getAudio());
    if (graph) Visualizer.setAnalyser(graph.analyser);
    Playback.toggle();
  }

  function onStop() {
    Playback.stop();
    Visualizer.stop();
    Timeline.clearHighlight();
  }

  function onRepeat() {
    Playback.setLoop(!Playback.getAudio().loop);
  }

  function onSeekInput() {
    Playback.setSeeking(true);
    const ratio = Number(seek.value) / 1000;
    seek.style.setProperty("--p", `${ratio * 100}%`);
    current.textContent = TimeFormat.format(ratio * Playback.getState().duration);
  }

  function onSeekCommit() {
    const ratio = Number(seek.value) / 1000;
    Playback.seekToRatio(ratio);
    Playback.setSeeking(false);
  }


  function init() {
    playBtn = document.getElementById("miniPlay");
    stopBtn = document.getElementById("miniStop");
    repeatBtn = document.getElementById("miniRepeat");
    seek = document.getElementById("miniSeek");
    current = document.getElementById("miniCurrent");
    duration = document.getElementById("miniDuration");

    if (!playBtn || !seek) return;

    playBtn.addEventListener("click", onPlay);
    stopBtn.addEventListener("click", onStop);
    repeatBtn.addEventListener("click", onRepeat);
    seek.addEventListener("input", onSeekInput);
    seek.addEventListener("change", onSeekCommit);
    // seek.addEventListener("pointerup", onSeekCommit);

    Playback.subscribe(render);
  }

  return { init };
})();

export default MiniPlayer