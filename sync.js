import Playback from './utils/playback.js';
import StrudelModel from './strudelModel.js';
import RideCymStatic from './rideCymStatic.js';
import RideTypewriter from './rideTypewriter.js';

const Sync = (() => {
  let rideTypewriter = null;
  let lastCycle = -1;
  let lastRideName = null;
  let configuredDuration = -1;

  function ensureConfigured(snap) {
    if (!snap.duration || snap.duration === configuredDuration) return;
    configuredDuration = snap.duration;
    StrudelModel.configure(snap.duration);
  }

  function renderRide(name) {
    if (name === lastRideName) return;
    lastRideName = name;

    if (!name) {
      rideTypewriter.clear();
      return;
    }
    const code = RideCymStatic.get(name);
    if (!code) return;

    const changed = rideTypewriter.setContent(code);
    if (changed) rideTypewriter.start();
  }

  function handleSnapshot(snap) {
    ensureConfigured(snap);
    if (!snap.duration) return;

    const cycleIdx = StrudelModel.cycleAtTime(snap.currentTime);
    if (cycleIdx < 0) return;

    if (cycleIdx !== lastCycle) {
      lastCycle = cycleIdx;
      const rideName = StrudelModel.rideAtCycle(cycleIdx);
      renderRide(rideName);
    }
  }

  function init() {
    const rideHost = document.getElementById("ridePanel");
    if (!rideHost) return;

    rideHost.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "ride-block is-active";
    const head = document.createElement("div");
    head.className = "ride-head";
    head.textContent = "rideCym";
    const body = document.createElement("pre");
    body.className = "ride-body";
    wrap.appendChild(head);
    wrap.appendChild(body);
    rideHost.appendChild(wrap);

    rideTypewriter = RideTypewriter.create(body);

    Playback.subscribe(handleSnapshot);
  }

  return { init };
})();

export default Sync;