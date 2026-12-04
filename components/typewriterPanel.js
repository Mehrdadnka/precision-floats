const TypewriterPanel = (() => {
  const LINES = [
    "The work is fixed. The performance isn't.",
    "Repetition changes.",
    "The system has become an impression.",
    "Nothing repeats exactly.",
    "Silence belongs here.",
    "Between the rules, something breathes.",
    "Precision leaves room.",
    "You don't always overcome the weight. Sometimes, you learn how to float with it.",
    "Time does not heal. It arranges.",
    "The pattern outlasts the moment."
  ];

  const TYPESPEED = 72;
  const HOLDTIME = 7200;
  const ERASETIME = 68;

  let host, textEl, cursorEl;
  let lineIdx = 0;
  let charIdx = 0;
  let phase = "typing";
  let timer = null;
  let visible = true;

  function pickNext() {
    let next;
    do { next = Math.floor(Math.random() * LINES.length); }
    while (next === lineIdx && LINES.length > 1);
    lineIdx = next;
    charIdx = 0;
  }

  function render() {
    textEl.textContent = LINES[lineIdx].slice(0, charIdx);
  }

  function tick() {
    if (phase === "typing") {
      if (charIdx < LINES[lineIdx].length) {
        charIdx++;
        render();
        timer = setTimeout(tick, TYPESPEED + Math.random() * 22);
      } else {
        phase = "holding";
        timer = setTimeout(tick, HOLDTIME);
      }
    } else if (phase === "holding") {
      phase = "erasing";
      timer = setTimeout(tick, ERASETIME);
    } else {
      if (charIdx > 0) {
        charIdx--;
        render();
        timer = setTimeout(tick, ERASETIME);
      } else {
        pickNext();
        phase = "typing";
        timer = setTimeout(tick, 520);
      }
    }
  }

  function init() {
    host = document.getElementById("typewriterPanel");
    if (!host) return;

    textEl = document.createElement("span");
    cursorEl = document.createElement("span");
    cursorEl.className = "tw-cursor";
    host.appendChild(textEl);
    host.appendChild(cursorEl);

    lineIdx = Math.floor(Math.random() * LINES.length);
    charIdx = 0;
    render();
    timer = setTimeout(tick, 900);
  }

  function setVisible(value) {
    if (!host) return;
    visible = value;
    host.classList.toggle("is-hidden", !value);
  }

  function toggle() { setVisible(!visible); }

  function stop() { clearTimeout(timer); }

  return { init, stop, toggle, setVisible };
})();

export default TypewriterPanel;