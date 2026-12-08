const SourceLoader = (() => {
  const PATH = "./src/assets/source.json";

  async function load() {
    const response = await fetch(PATH);
    if (!response.ok) throw new Error(`Failed to load ${PATH}`);
    return response.json();
  }

  async function inject() {
    const textarea = document.getElementById("sourceCode");
    if (!textarea) return;

    try {
      const data = await load();
      textarea.value = data.source;
      textarea.dataset.title = data.title;
      textarea.dataset.bpm = data.bpm;
      textarea.dataset.cycles = data.cycles;
    } catch (error) {
      textarea.value = `// Source unavailable\n// ${error.message}`;
    }
  }

  return { inject };
})();

export default SourceLoader;