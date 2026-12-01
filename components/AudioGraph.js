// components/AudioGraph.js
const AudioGraph = (() => {
  let context;
  let analyser;
  let source;
  let masterGain;
  let eqNodes = null;
  let built = false;

  const BANDS = [
    { name: 'bass',    type: 'lowshelf',  freq: 120  },
    { name: 'lowmid',  type: 'peaking',   freq: 500  },
    { name: 'highmid', type: 'peaking',   freq: 2500 },
    { name: 'treble',  type: 'highshelf', freq: 9000 },
  ];

  async function ensure(audio) {
    if (context) {
      if (context.state === "suspended") await context.resume();
      return { context, analyser, masterGain, eqNodes };
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;

    context = new Ctx();
    analyser = context.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;

    masterGain = context.createGain();
    masterGain.gain.value = 0.85;

    source = context.createMediaElementSource(audio);

    // زنجیره: source -> eq1 -> eq2 -> eq3 -> eq4 -> masterGain -> analyser -> destination
    eqNodes = {};
    let prev = source;
    BANDS.forEach(b => {
      const f = context.createBiquadFilter();
      f.type = b.type;
      f.frequency.value = b.freq;
      f.Q.value = b.type === 'peaking' ? 1.0 : 0.7;
      f.gain.value = 0;
      eqNodes[b.name] = f;
      prev.connect(f);
      prev = f;
    });
    prev.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(context.destination);

    built = true;
    return { context, analyser, masterGain, eqNodes };
  }

  function get() {
    return { context, analyser, masterGain, eqNodes, source, built };
  }

  function setVolume(v) {
    if (masterGain && context) {
      masterGain.gain.setTargetAtTime(v, context.currentTime, 0.01);
    }
  }

  function setBand(name, gainDb) {
    if (eqNodes && eqNodes[name] && context) {
      eqNodes[name].gain.setTargetAtTime(gainDb, context.currentTime, 0.01);
    }
  }

  return { ensure, get, setVolume, setBand, BANDS };
})();

export default AudioGraph;