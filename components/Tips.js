const Tips = (() => {
  const CLOSE_SVG = `
    <svg viewBox="0 0 24 24" width="10" height="10" fill="none"
         stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>`;

  const registry = [];
  const HIDE_DELAY = 120;

  function position(entry) {
    const { trigger, tip, position: pos } = entry;
    const r = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    let left = r.left + r.width / 2 + scrollX - tipRect.width / 2;
    let top;

    if (pos === "top") {
      top = r.top + scrollY - tipRect.height - 10;
    } else {
      top = r.bottom + scrollY + 10;
    }

    const margin = 8;
    const maxLeft = window.innerWidth - tipRect.width - margin;
    left = Math.max(margin, Math.min(maxLeft, left));

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;

    const arrow = tip.querySelector(".tip-arrow");
    if (arrow) {
      arrow.style.left = `${r.left + r.width / 2 + scrollX - left}px`;
    }
  }

  function build(trigger, text, position = "bottom") {
    trigger.classList.add("has-tip");

    const tip = document.createElement("div");
    tip.className = "tip" + (position === "top" ? " tip--top" : "");

    const body = document.createElement("span");
    body.textContent = text;

    const close = document.createElement("button");
    close.className = "tip-close";
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss tip");
    close.innerHTML = CLOSE_SVG;

    const arrow = document.createElement("span");
    arrow.className = "tip-arrow";

    tip.appendChild(arrow);
    tip.appendChild(body);
    tip.appendChild(close);
    document.body.appendChild(tip);

    const entry = {
      trigger,
      tip,
      position,
      dismissed: false,
      pinned: false,
      hideTimer: null
    };

    close.addEventListener("click", (e) => {
      e.stopPropagation();
      dismiss(entry);
    });

    trigger.addEventListener("mouseenter", () => {
      if (entry.dismissed) return;
      clearTimeout(entry.hideTimer);
      show(entry);
    });

    trigger.addEventListener("mouseleave", () => {
      if (entry.dismissed || entry.pinned) return;
      clearTimeout(entry.hideTimer);
      entry.hideTimer = setTimeout(() => {
        if (!entry.pinned) hide(entry);
      }, HIDE_DELAY);
    });

    tip.addEventListener("mouseenter", () => {
      entry.pinned = true;
      clearTimeout(entry.hideTimer);
    });

    tip.addEventListener("mouseleave", () => {
      entry.pinned = false;
      if (!entry.dismissed) {
        clearTimeout(entry.hideTimer);
        entry.hideTimer = setTimeout(() => {
          if (!entry.pinned) hide(entry);
        }, HIDE_DELAY);
      }
    });

    registry.push(entry);
    return entry;
  }

  function show(entry) {
    position(entry);
    entry.tip.classList.add("is-open");
    entry.trigger.classList.add("tip-active");
  }

  function hide(entry) {
    entry.tip.classList.remove("is-open");
    entry.trigger.classList.remove("tip-active");
  }

  function dismiss(entry) {
    entry.dismissed = true;
    clearTimeout(entry.hideTimer);
    entry.tip.classList.remove("is-open");
    entry.tip.classList.add("is-dismissed");
    entry.trigger.classList.remove("tip-active");
  }

  function init() {
    const targets = document.querySelectorAll("[data-tip]");
    targets.forEach((el) => {
      const text = el.dataset.tip;
      const pos = el.dataset.tipPos === "top" ? "top" : "bottom";
      build(el, text, pos);
    });

    // show first tip on load and leave it until the user closes it,
    // but hide it if the user hovers any other trigger (so it doesn't
    // fight with hover tips). Once it's dismissed it won't come back.
    if (registry[0]) {
      const first = registry[0];
      setTimeout(() => {
        if (!first.dismissed) show(first);
      }, 900);
    }

    window.addEventListener("resize", () => {
      registry.forEach((entry) => {
        if (entry.tip.classList.contains("is-open")) position(entry);
      });
    });
    window.addEventListener('click', () => {
      registry.forEach((entry) => {
         if (entry.tip.classList.contains("is-open")) hide(entry);
      });
    })

    window.addEventListener("scroll", () => {
      registry.forEach((entry) => {
        if (entry.tip.classList.contains("is-open")) position(entry);
      });
    }, { passive: true });
  }

  return { init };
})();

export default Tips;