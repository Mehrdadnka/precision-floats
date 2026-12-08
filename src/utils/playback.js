const Playback = (() => {
  let audio = null;
  let duration = 0;
  let currentTime = 0;
  let paused = true;
  let ended = false;
  let seeking = false;
  let error = null;
  let src = "";
  let pendingRatio = -1;

  const listeners = new Set();

  function snapshot() {
    const d = audio && Number.isFinite(audio.duration) ? audio.duration : duration;
    const t = audio ? audio.currentTime : currentTime;
    return {
      duration: d,
      currentTime: t,
      paused,
      ended,
      seeking,
      error,
      src,
      ratio: d > 0 ? t / d : 0,
      progress: d > 0 ? (t / d) * 100 : 0
    };
  }

  function emit() {
    const snap = snapshot();
    listeners.forEach(fn => {
      try { fn(snap); } catch (e) { console.error(e); }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn(snapshot());
    return () => listeners.delete(fn);
  }

  function setSeeking(value) {
    if (seeking === value) return;
    seeking = value;
    emit();
  }

  async function play() {
    if (!audio) return;
    try {
      await audio.play();
    } catch (e) {
      error = { message: e.message || "play failed" };
      emit();
    }
  }

  function pause() {
    if (!audio) return;
    audio.pause();
  }

  function toggle() {
    if (!audio) return;
    if (paused) play(); else pause();
  }

  function seekToRatio(ratio) {
    if (!audio) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    if (!duration) {
      pendingRatio = clamped;
      return;
    }
    audio.currentTime = clamped * duration;
    currentTime = audio.currentTime;
    pendingRatio = -1;
    emit();
  }
  
  function seekToTime(seconds) {
    if (!audio) return;
    const d = Number.isFinite(audio.duration) ? audio.duration : duration;
    if (!d) return;
    audio.currentTime = Math.max(0, Math.min(d, seconds));
    currentTime = audio.currentTime;
    emit();
  }

  function stop() {
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    currentTime = 0;
    emit();
  }

  function setSource(newSrc) {
    if (!audio || !newSrc) return;
    audio.pause();
    src = newSrc;
    currentTime = 0;
    duration = 0;
    ended = false;
    error = null;
    pendingRatio = -1;
    audio.src = newSrc;
    audio.load();
    emit();
  }

  function setLoop(value) {
    if (!audio) return;
    audio.loop = !!value;
    emit();
  }

  function bind(el) {
    audio = el;
    if (!audio) return;

  duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    currentTime = audio.currentTime || 0;
    paused = audio.paused;
    src = audio.currentSrc || audio.src || "";
    ended = audio.ended;

    audio.addEventListener("loadedmetadata", () => {
      duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      if (pendingRatio >= 0 && duration > 0) {
        audio.currentTime = pendingRatio * duration;
        currentTime = audio.currentTime;
        pendingRatio = -1;
      }
      emit();
    });
    audio.addEventListener("durationchange", () => {
      duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      emit();
    });
    audio.addEventListener("timeupdate", () => {
      if (seeking) return;
      currentTime = audio.currentTime;
      emit();
    });
    audio.addEventListener("play", () => { paused = false; ended = false; emit(); });
    audio.addEventListener("pause", () => { paused = true; emit(); });
    audio.addEventListener("ended", () => { ended = true; paused = true; emit(); });
    audio.addEventListener("waiting", () => { emit(); });
    audio.addEventListener("canplay", () => { emit(); });
    audio.addEventListener("error", () => {
      error = { message: "audio error" };
      emit();
    });
    audio.addEventListener("seeked", () => {
      currentTime = audio.currentTime;
      emit();
    });
  }

  function getAudio() { return audio; }
  function getState() { return snapshot(); }

  return {
    bind, subscribe,
    play, pause, toggle, stop,
    seekToRatio, seekToTime,
    setSource, setLoop,
    setSeeking,
    getAudio, getState
  };
})();

export default Playback