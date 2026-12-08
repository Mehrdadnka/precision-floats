const StrudelHighlight = (() => {
  function markLine(host, index) {
    if (!host) return;
    const lines = host.querySelectorAll(".hl-line");
    lines.forEach((ln, i) => ln.classList.toggle("hl-active", i === index));
  }

  function clear(host) {
    if (!host) return;
    host.querySelectorAll(".hl-active").forEach(el => el.classList.remove("hl-active"));
  }

  return { markLine, clear };
})();

export default StrudelHighlight;