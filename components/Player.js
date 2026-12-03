import Playback from '../utils/playback.js'
import TimeFormat from '../utils/timeFormat.js'
import Visualizer from './Visualizer.js'
import AudioGraph from './AudioGraph.js'

const Player = (() => {
  let playButton, progressSeek, currentTime, duration, currentTrack, currentTrackSub;
  let sampleButtons;

  function setIcon(playing) {
    const svg = playButton.querySelector("svg");
    if (!svg) return;
    svg.innerHTML = playing
      ? '<rect x="5" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="15" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>'
      : '<polygon points="6,3 20,12 6,21" fill="currentColor" stroke="none"/>';
  }

  function loadAudio(path, name, button) {
    Playback.setSource(path);
    currentTrack.textContent = name;
    currentTrackSub.textContent = "Precision Floats · 86 BPM";
    sampleButtons.forEach(item => item.classList.toggle("selected", item === button));
  }

  function render(snap) {
    setIcon(!snap.paused && !snap.ended);

    if (!snap.seeking) {
      progressSeek.value = String(Math.round(snap.ratio * 1000));
      progressSeek.style.setProperty("--p", `${snap.progress}%`);
      currentTime.textContent = TimeFormat.format(snap.currentTime);
    } else {
      const ratio = Number(progressSeek.value) / 1000;
      currentTime.textContent = TimeFormat.format(ratio * snap.duration);
    }

    duration.textContent = TimeFormat.format(snap.duration);

    const vs = document.getElementById("visualState");
    if (vs) {
      if (snap.error) vs.textContent = "ADD LOCAL AUDIO";
      else if (snap.ended) vs.textContent = "STANDBY";
      else if (snap.paused) vs.textContent = "PAUSED";
      else vs.textContent = "PLAYING";
    }
  }

  async function toggle() {
    if (!Playback.getAudio().src) {
      const first = sampleButtons[0];
      if (first) loadAudio(first.dataset.audio, first.dataset.name, first);
    }
    const graph = await AudioGraph.ensure(Playback.getAudio());
    if (graph) Visualizer.setAnalyser(graph.analyser);

    if (Playback.getState().paused) {
      Playback.play();
      Visualizer.start(Playback.getAudio());
    } else {
      Playback.pause();
      Visualizer.stop();
    }
  }

  function onSeekInput() {
    Playback.setSeeking(true);
    const ratio = Number(progressSeek.value) / 1000;
    progressSeek.style.setProperty("--p", `${ratio * 100}%`);
    currentTime.textContent = TimeFormat.format(ratio * Playback.getState().duration);
  }

  function onSeekCommit() {
    const ratio = Number(progressSeek.value) / 1000;
    Playback.seekToRatio(ratio);
    Playback.setSeeking(false);

    const state = Playback.getState();
    if (!state.paused) {
      setTimeout(() => Playback.play(), 50);
    }
  }

  function init() {
    playButton = document.getElementById("playButton");
    progressSeek = document.getElementById("progressSeek");
    currentTime = document.getElementById("currentTime");
    duration = document.getElementById("duration");
    currentTrack = document.getElementById("currentTrack");
    currentTrackSub = document.getElementById("currentTrackSub");
    sampleButtons = document.querySelectorAll("[data-audio]");

    if (!playButton || !progressSeek) return;

    playButton.addEventListener("click", toggle);

    sampleButtons.forEach(button => {
      button.addEventListener("click", () => {
        loadAudio(button.dataset.audio, button.dataset.name, button);
      });
    });

    progressSeek.addEventListener("input", onSeekInput);
    progressSeek.addEventListener("change", onSeekCommit);
    // progressSeek.addEventListener("pointerup", onSeekCommit);

    Playback.subscribe(render);

    const audio = Playback.getAudio();
    audio.addEventListener("play", () => {
      if (!Playback.getState().paused) Visualizer.start(audio);
    });
    audio.addEventListener("pause", () => Visualizer.stop());
  }

  return { init };
})();

export default Player