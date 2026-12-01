const SourceCopy = (() => {
  function init() {
    const button = document.getElementById("copySource");
    const source = document.getElementById("sourceCode");
    const replLinks = document.querySelectorAll('a[href*="strudel.cc"]');

    if (button && source) {
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(source.value);
          button.textContent = "COPIED";
          setTimeout(() => (button.textContent = "COPY"), 1400);
        } catch {
          source.select();
          document.execCommand("copy");
        }
      });
    }

    replLinks.forEach(link => {
      link.addEventListener("click", async (e) => {
        e.preventDefault();
        const sourceEl = document.getElementById("sourceCode");
        const code = sourceEl ? sourceEl.value : "";
        try {
          await navigator.clipboard.writeText(code);
        } catch {}
        window.open("https://strudel.cc/", "_blank", "noopener,noreferrer");
      });
    });
  }

  return { init };
})();

export default SourceCopy;