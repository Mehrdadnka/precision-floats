(() => {
  if (!("serviceWorker" in navigator)) return;
  
  const script = document.currentScript;
  const workerURL = new URL("./sw.js", script.src);
  const scopeURL = new URL("./", script.src);

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(workerURL.href, {
      scope: scopeURL.pathname
    }).catch(console.error);
  });
})();