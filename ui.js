const UI = (() => {
  let menuToggle, floatingMenu, playerDock, menuItems, views, dockToggle;
  let menuOpen = false;

  function setMenu(open) {
    menuOpen = open;
    floatingMenu.classList.toggle("open", open);
    menuToggle.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
  }

  function activateView(name) {
    menuItems.forEach(item => item.classList.toggle("active", item.dataset.view === name));
    views.forEach(view => view.classList.toggle("active", view.id === name));
    setMenu(false);
  }

  function toggleDock(force) {
    const visible = typeof force === "boolean" ? force : !playerDock.classList.contains("visible");
    playerDock.classList.toggle("visible", visible);
    if (dockToggle) dockToggle.setAttribute("aria-expanded", String(visible));
  }
  
  function onKey(e) {
    if (e.key === "Escape") {
      if (menuOpen) { setMenu(false); return; }
      toggleDock();
    }
  }

  function init() {
    menuToggle = document.getElementById("menuToggle");
    floatingMenu = document.getElementById("floatingMenu");
    playerDock = document.getElementById("playerDock");
    menuItems = document.querySelectorAll(".menu-item");
    views = document.querySelectorAll(".view");
    dockToggle = document.getElementById("dockToggle");

    if (!menuToggle || !floatingMenu) return;

    menuToggle.addEventListener("click", () => setMenu(!menuOpen));
    menuItems.forEach(item => {
      item.addEventListener("click", () => activateView(item.dataset.view));
    });
    if (dockToggle) {
      dockToggle.addEventListener("click", () => toggleDock());
    }

    document.addEventListener("keydown", onKey);

    document.addEventListener("click", (e) => {
      if (!menuOpen) return;
      if (floatingMenu.contains(e.target) || menuToggle.contains(e.target)) return;
      setMenu(false);
    });
  }

  return { init, toggleDock, activateView };
})();

export default UI;