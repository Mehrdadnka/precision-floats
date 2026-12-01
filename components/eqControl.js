import AudioGraph from './AudioGraph.js';

const EQControl = (() => {
  let fab, panel, closeBtn, resetBtn;
  let volumeInput, volVal;
  let bands = {};
  let isOpen = false;
  let bound = false;

  function bindToGraph() {
    if (bound) return;
    const g = AudioGraph.get();
    if (!g.context || !g.masterGain) return;
    bound = true;
  }

  function applyBand(name, value) {
    AudioGraph.setBand(name, parseFloat(value));
  }

  function applyVolume(value) {
    AudioGraph.setVolume(parseFloat(value));
    if (volVal) volVal.textContent = Math.round(value * 100) + '%';
  }

  function reset() {
    Object.keys(bands).forEach(name => {
      bands[name].value = 0;
      applyBand(name, 0);
    });
    volumeInput.value = 0.85;
    applyVolume(0.85);
  }

  function setOpen(open) {
    isOpen = open;
    panel.classList.toggle('open', open);
    fab.setAttribute('aria-expanded', String(open));
  }

  function updateFabVisibility() {
    const experienceView = document.getElementById('experience');
    const isExperienceActive = experienceView?.classList.contains('active');

    fab.style.display = isExperienceActive ? '' : 'none';
  }

  function init() {
    fab = document.getElementById('eqFab');
    panel = document.getElementById('eqPanel');
    if (!fab || !panel) return;

    closeBtn = document.getElementById('eqClose');
    resetBtn = document.getElementById('eqReset');
    volumeInput = document.getElementById('eqVolume');
    volVal = document.getElementById('eqVolVal');

    panel.querySelectorAll('.eq-band input').forEach(input => {
      const name = input.closest('.eq-band').dataset.band;
      bands[name] = input;
      input.addEventListener('input', () => applyBand(name, input.value));
    });

    fab.addEventListener('click', () => setOpen(!isOpen));
    closeBtn.addEventListener('click', () => setOpen(false));
    resetBtn.addEventListener('click', reset);
    volumeInput.addEventListener('input', () => applyVolume(volumeInput.value));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen) { e.stopPropagation(); setOpen(false); }
    }, true);

    document.addEventListener('click', e => {
      if (!isOpen) return;
      if (panel.contains(e.target) || fab.contains(e.target)) return;
      setOpen(false);
    });

    updateFabVisibility();

    document.querySelectorAll('.view').forEach(view => {
      new MutationObserver(updateFabVisibility).observe(view, {
        attributes: true,
        attributeFilter: ['class']
      });
    });
  }

  return { init };
})();

export default EQControl;