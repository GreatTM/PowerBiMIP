function enhanceNavigation() {
  document.querySelector(".sidebar-tree .current.reference")?.setAttribute("aria-current", "page");
  const tools = document.querySelector(".content-icon-container");
  if (tools) {
    tools.setAttribute("role", "region");
    tools.setAttribute("aria-label", "Page controls");
  }

  const navigationQuery = document.querySelector(".pb-site-header") ? "(width < 56rem)" : "(max-width: 63em)";
  let active;
  for (const [id, selector, name, query] of [
    ["__navigation", ".sidebar-drawer", "Documentation", navigationQuery],
    ["__toc", ".toc-drawer:not(.no-toc)", "On this page", "(max-width: 82em)"],
  ]) {
    const panel = document.querySelector(selector);
    const input = document.getElementById(id);
    if (!panel || !input) continue;

    panel.id = "pb" + id;
    panel.tabIndex = -1;
    panel.setAttribute("aria-label", name);
    let opener;
    const buttons = [];
    const drawer = { panel, buttons, close };
    const labels = document.querySelectorAll('label[for="' + id + '"]:not(.overlay, .no-toc)');

    function sync() {
      for (const button of buttons) button.setAttribute("aria-expanded", String(input.checked));
      if (input.checked) {
        active = drawer;
      } else if (active === drawer) {
        active = undefined;
        if (panel.contains(document.activeElement)) opener?.focus();
      }
    }

    function close(restoreFocus) {
      input.checked = false;
      sync();
      if (restoreFocus) opener?.focus();
    }

    for (const label of labels) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = label.className + " pb-drawer-toggle";
      button.setAttribute("aria-label", name);
      button.setAttribute("aria-controls", panel.id);
      button.append(...label.childNodes);
      button.querySelector("svg")?.setAttribute("aria-hidden", "true");
      label.replaceWith(button);
      buttons.push(button);
      button.addEventListener("click", () => {
        if (input.checked) {
          close(true);
          return;
        }
        active?.close(false);
        opener = button;
        input.checked = true;
        sync();
        panel.focus({ preventScroll: true });
      });
    }

    if (!buttons.length) continue;
    input.dataset.enhanced = "";
    input.addEventListener("change", sync);
    sync();
    panel.addEventListener("click", event => {
      if (input.checked && event.target.closest('a[href^="#"]')) close(false);
    });
    matchMedia(query).addEventListener("change", event => {
      if (!event.matches) close(false);
    });
  }

  document.addEventListener("keydown", event => {
    if (active && event.key === "Escape") {
      event.preventDefault();
      active.close(true);
    }
  });
  document.addEventListener("focusin", event => {
    if (active && !active.panel.contains(event.target) && !active.buttons.includes(event.target)) active.close(false);
  });
}

function syncBrand() {
  const sources = document.querySelectorAll(".pb-brand-picture source");
  if (!sources.length) return;

  function update() {
    const theme = document.body.dataset.theme;
    const media = theme === "dark" ? "all" : theme === "light" ? "not all" : "(prefers-color-scheme: dark)";
    for (const source of sources) source.media = media;
  }

  update();
  new MutationObserver(update).observe(document.body, { attributeFilter: ["data-theme"] });
}

function enhanceArticle(article) {
  const canCopy = window.isSecureContext && navigator.clipboard?.writeText;
  const workbench = article.querySelector(".pb-workbench");
  const regions = [];
  const labels = new Map();
  const copies = new Map();
  const languages = {
    matlab: "MATLAB",
    bash: "Shell",
    sh: "Shell",
    shell: "Shell",
    python: "Python",
    bibtex: "BibTeX",
    text: "Output",
  };
  let lastAnnouncement = "";
  let refreshPanelFocus;

  function wrap(element, className) {
    const wrapper = document.createElement("div");
    wrapper.className = className;
    element.before(wrapper);
    wrapper.append(element);
    return wrapper;
  }

  function addRegion(element, kind, markEdge = false) {
    const caption = element.querySelector("caption")?.textContent.trim();
    const heading = element.closest("section")?.querySelector(":scope > :is(h1,h2,h3,h4,h5,h6)");
    const panel = element.closest('[role="tabpanel"]');
    const tab = panel && document.getElementById(panel.getAttribute("aria-labelledby"));
    const section = (tab || heading)?.textContent.replace(/¶\s*$/, "").trim();
    const base = caption || (section ? kind + " in " + section : kind);
    const count = (labels.get(base) || 0) + 1;
    labels.set(base, count);
    const name = count === 1 ? base : base + " (" + count + ")";
    const frame = markEdge ? wrap(element, "pb-scroll-frame") : null;
    regions.push({ element, name, frame });
    if (frame) element.addEventListener("scroll", () => updateEdge(element, frame), { passive: true });
    return name;
  }

  function updateEdge(element, frame) {
    frame?.toggleAttribute("data-more", element.scrollWidth - Math.abs(element.scrollLeft) > element.clientWidth + 1);
  }

  function measure() {
    for (const { element, name, frame } of regions) {
      if (element.closest("[hidden]")) continue;
      if (element.scrollWidth > element.clientWidth + 1) {
        element.tabIndex = 0;
        element.setAttribute("role", "region");
        element.setAttribute("aria-label", name);
      } else {
        for (const attr of ["tabindex", "role", "aria-label"]) element.removeAttribute(attr);
      }
      updateEdge(element, frame);
    }
    refreshPanelFocus?.();
  }

  function registerCopy(button, readText) {
    let status = button.nextElementSibling;
    if (!status?.matches('[role="status"]')) {
      status = document.createElement("span");
      status.className = "pb-copy-status";
      status.setAttribute("role", "status");
      button.after(status);
    }
    button.hidden = false;
    const entry = { readText, status };
    copies.set(button, entry);
    return entry;
  }

  function enhanceWorkbench() {
    const yalmipTypes = new Set(["binvar", "intvar", "sdpvar"]);
    for (const name of workbench.querySelectorAll("pre .n")) {
      if (yalmipTypes.has(name.textContent)) name.classList.add("nb");
    }
    const list = workbench.querySelector(".pb-tab-list");
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    const panels = tabs.map(tab => workbench.querySelector('[aria-labelledby="' + tab.id + '"]'));
    const copy = workbench.querySelector(".pb-workbench-copy");
    const nativeFocusGroup = Object.hasOwn(HTMLElement.prototype, "focusGroup");
    let active;

    function activePanel() {
      return panels[tabs.indexOf(active)];
    }

    const entry = canCopy && registerCopy(copy, () => activePanel().querySelector("pre").textContent);

    refreshPanelFocus = () => {
      const panel = activePanel();
      const focusable = panel.querySelector('a[href], button:not([hidden]), [tabindex="0"]');
      if (focusable) panel.removeAttribute("tabindex");
      else panel.tabIndex = 0;
    };

    function select(tab) {
      if (tab === active) return;
      active = tab;
      tabs.forEach((item, index) => {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.toggleAttribute("focusgroupstart", selected);
        if (!nativeFocusGroup) item.tabIndex = selected ? 0 : -1;
        const panel = panels[index];
        if (selected) panel.removeAttribute("hidden");
        else {
          panel.setAttribute("hidden", "until-found");
          panel.removeAttribute("tabindex");
        }
      });
      const panel = activePanel();
      const formula = panel.querySelector("div.math");
      if (entry) {
        clearTimeout(entry.timer);
        entry.call = undefined;
        entry.status.textContent = "";
        copy.setAttribute("aria-label", "Copy code for " + tab.querySelector(".pb-tab-file").textContent);
      }
      if (list.scrollWidth > list.clientWidth) {
        const tabBox = tab.getBoundingClientRect();
        const listBox = list.getBoundingClientRect();
        if (tabBox.right > listBox.right) list.scrollLeft += tabBox.right - listBox.right;
        else if (tabBox.left < listBox.left) list.scrollLeft += tabBox.left - listBox.left;
      }
      measure();
      const mathjax = window.MathJax;
      if (formula && !panel.querySelector("mjx-container")) {
        mathjax?.typesetPromise?.([panel]).then(measure).catch(() => {});
      }
    }

    for (const type of ["focusin", "click"]) {
      list.addEventListener(type, event => {
        const tab = event.target.closest('[role="tab"]');
        if (tab) select(tab);
      });
    }
    panels.forEach((panel, index) => panel.addEventListener("beforematch", () => select(tabs[index])));
    if (!nativeFocusGroup) {
      list.addEventListener("keydown", event => {
        const index = tabs.indexOf(event.target);
        if (index === -1) return;
        let next;
        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else return;
        event.preventDefault();
        tabs[next].focus();
      });
    }
    select(tabs.find(tab => tab.getAttribute("aria-selected") === "true") || tabs[0]);
  }

  for (const pre of article.querySelectorAll(".highlight > pre")) {
    const block = pre.parentElement.parentElement;
    const lexer = [...block.classList].find(name => name.startsWith("highlight-"))?.slice(10);
    const language = languages[lexer];
    const isOutput = lexer === "text";
    const kind = language && !isOutput ? language + " code" : language || "Code";
    const inWorkbench = workbench?.contains(block);
    const name = addRegion(pre, kind, Boolean(inWorkbench));
    if (inWorkbench) continue;
    if (!canCopy && !isOutput) continue;
    const toolbar = document.createElement("div");
    toolbar.className = "pb-code-tools";
    if (language) {
      const text = document.createElement("span");
      text.textContent = language;
      toolbar.append(text);
    }
    block.prepend(toolbar);
    if (isOutput) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pb-copy-button";
    button.textContent = "Copy";
    button.setAttribute("aria-label", "Copy " + name);
    toolbar.append(button);
    registerCopy(button, () => pre.textContent);
  }

  for (const table of article.querySelectorAll("table:not(.table-wrapper table, .highlight table)")) {
    wrap(table, "table-wrapper container");
  }
  for (const table of article.querySelectorAll(".table-wrapper.container:not(.highlight .table-wrapper)")) {
    addRegion(table, "Table", true);
  }
  for (const math of article.querySelectorAll("div.math")) addRegion(math, "Formula", true);
  if (workbench) enhanceWorkbench();
  measure();
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(article);
  else window.addEventListener("resize", measure);
  document.fonts?.ready.then(measure);
  window.addEventListener("load", () => {
    measure();
    window.MathJax?.startup?.promise?.then(measure);
  }, { once: true });

  if (!canCopy) return;
  for (const button of article.querySelectorAll("button[data-copy-target]")) {
    const target = document.getElementById(button.dataset.copyTarget);
    if (target) registerCopy(button, () => target.textContent.trim());
  }
  article.addEventListener("click", async event => {
    const entry = copies.get(event.target.closest("button"));
    if (!entry) return;
    const { readText, status } = entry;
    const call = entry.call = Symbol();
    clearTimeout(entry.timer);
    status.textContent = "";
    let message = "Copied.";
    try {
      await navigator.clipboard.writeText(readText());
    } catch {
      message = "Copy failed. Select the text to copy it.";
    }
    if (entry.call !== call) return;
    lastAnnouncement = message === lastAnnouncement ? message + "\u00a0" : message;
    status.textContent = lastAnnouncement;
    entry.timer = setTimeout(() => { status.textContent = ""; }, 3200);
  });
}

function enhanceHero(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return;

  const hero = canvas.parentElement;
  const host = hero.parentElement;
  const copy = host.querySelector(".pb-hero-copy");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const darkMode = matchMedia("(prefers-color-scheme: dark)");
  const palette = [[253, 97, 2], [249, 115, 22], [245, 158, 11], [2, 134, 123], [37, 99, 235]];
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let particles = [];
  let sanctuary;
  let dark;
  let pointer;
  let wave;
  let visible = false;
  let frame = 0;
  let time = 0;
  let lastFrame = 0;
  let layoutReady = !reducedMotion.matches || !document.fonts;
  const focus = { x: 0, y: 0 };

  function smoothstep(start, end, value) {
    const mix = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return mix * mix * (3 - 2 * mix);
  }

  function particleColor(position) {
    const offset = Math.max(0, Math.min(1, position)) * (palette.length - 1);
    const first = Math.min(Math.floor(offset), palette.length - 2);
    const weight = offset - first;
    const rgb = palette[first].map((channel, i) => Math.round(channel + (palette[first + 1][i] - channel) * weight));
    return "rgb(" + rgb.join(",") + ")";
  }

  function seedParticles() {
    let seed = 1087;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const spacing = Math.sqrt(width * height / 330);
    const rowHeight = spacing * .92;
    particles = [];
    for (let y = rowHeight / 2, row = 0; y < height; y += rowHeight, row++) {
      for (let x = (row % 2 ? .2 : .68) * spacing; x < width; x += spacing) {
        const hx = x + (random() - .5) * spacing * .63;
        const hy = y + (random() - .5) * rowHeight * .63;
        const phase = random() * 2 * Math.PI;
        particles.push({
          hx, hy, x: hx, y: hy, vx: 0, vy: 0, phase,
          color: particleColor(hx / width + .10 * Math.sin(phase) + .05 * (hy / height - .5)),
        });
      }
    }
  }

  function measureSanctuary(rect) {
    const text = [host.querySelector("h1"), copy.querySelector("p"), ...copy.querySelectorAll(".pb-actions a")];
    const bounds = text.map(node => {
      if (node.matches("a")) return node.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    });
    const left = Math.min(...bounds.map(box => box.left));
    const right = Math.max(...bounds.map(box => box.right));
    const top = Math.min(...bounds.map(box => box.top));
    const bottom = Math.max(...bounds.map(box => box.bottom));
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const rx = (right - left) / 2 + 18;
    const ry = (bottom - top) / 2 + 18;
    return {
      x: cx - rect.left, y: cy - rect.top, rx, ry,
      regions: bounds.map(box => ({
        left: box.left - rect.left, right: box.right - rect.left,
        top: box.top - rect.top, bottom: box.bottom - rect.top,
      })),
    };
  }

  function draw(step, still = false) {
    context.clearRect(0, 0, width, height);
    const center = pointer && !still ? pointer : {
      x: width / 2 + (still ? 0 : Math.cos(time * .55) * Math.min(160, width * .29)),
      y: height * .48 + (still ? 0 : Math.sin(time * .8) * Math.min(70, height * .15)),
    };
    const follow = still ? 1 : 1 - Math.pow(.92, step);
    focus.x += (center.x - focus.x) * follow;
    focus.y += (center.y - focus.y) * follow;
    const radius = Math.min(240, height * .46, width * .65) + 13 * Math.sin(time * .95);
    const aspect = Math.max(1, Math.min(1.65, width / 820));
    const friction = Math.pow(.86, step);
    const waveAge = wave ? time - wave.start : Infinity;
    if (waveAge >= .95) wave = null;

    for (const particle of particles) {
      const dx = (particle.hx - focus.x) / aspect;
      const dy = particle.hy - focus.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / distance;
      const ny = dy / distance;
      const halo = smoothstep(62, 112, distance) * (1 - smoothstep(276, 375, distance));
      const radial = (radius - distance) * .29;
      const tangential = 22 + 5 * Math.sin(time * 1.1 + particle.phase);
      const flowX = (nx * radial - ny * tangential) * aspect;
      const flowY = ny * radial + nx * tangential;
      let goalX = particle.hx + flowX * halo + 3 * Math.sin(time * .65 + particle.phase);
      let goalY = particle.hy + flowY * halo + 3 * Math.cos(time * .58 + particle.phase);
      if (wave && !still) {
        const wx = particle.hx - wave.x;
        const wy = particle.hy - wave.y;
        const waveDistance = Math.max(1, Math.hypot(wx, wy));
        const ripple = (1 - smoothstep(0, 85, Math.abs(waveDistance - waveAge * 355))) * (1 - waveAge / .95);
        goalX += wx / waveDistance * 31 * ripple;
        goalY += wy / waveDistance * 31 * ripple;
      }
      if (still) {
        particle.x = goalX;
        particle.y = goalY;
        particle.vx = 0;
        particle.vy = 0;
      } else {
        particle.vx = (particle.vx + (goalX - particle.x) * .026 * step) * friction;
        particle.vy = (particle.vy + (goalY - particle.y) * .026 * step) * friction;
        particle.x += particle.vx * step;
        particle.y += particle.vy * step;
      }

      const d = Math.hypot((particle.x - sanctuary.x) / sanctuary.rx, (particle.y - sanctuary.y) / sanctuary.ry);
      const envelope = .38 + .62 * smoothstep(.63, 1.21, d);
      let textGap = Infinity;
      for (const box of sanctuary.regions) {
        const gapX = Math.max(box.left - particle.x, particle.x - box.right, 0);
        const gapY = Math.max(box.top - particle.y, particle.y - box.bottom, 0);
        textGap = Math.min(textGap, Math.hypot(gapX, gapY));
      }
      const mask = .045 + .955 * smoothstep(3, 29, textGap);
      const opacity = (.16 + .63 * halo) * envelope * mask * (dark ? 1.16 : 1);
      if (opacity < .007) continue;
      const speed = Math.hypot(particle.vx, particle.vy);
      context.globalAlpha = opacity;
      context.beginPath();
      if (halo > .045 || speed > .2) {
        const length = Math.min(9, 3.5 + (speed * 3.4 + halo * 2.2));
        const angle = speed > .19 ? Math.atan2(particle.vy, particle.vx) : Math.atan2(flowY, flowX);
        const offsetX = Math.cos(angle) * length / 2;
        const offsetY = Math.sin(angle) * length / 2;
        context.strokeStyle = particle.color;
        context.lineWidth = 2 + .5 * halo;
        context.moveTo(particle.x - offsetX, particle.y - offsetY);
        context.lineTo(particle.x + offsetX, particle.y + offsetY);
        context.stroke();
      } else {
        context.fillStyle = particle.color;
        context.arc(particle.x, particle.y, .75, 0, 2 * Math.PI);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function canAnimate() {
    return visible && !document.hidden && !reducedMotion.matches && width > 0;
  }

  function tick(timestamp) {
    frame = 0;
    if (!canAnimate()) return;
    const step = lastFrame ? Math.min(2, (timestamp - lastFrame) / (1000 / 60)) : 1;
    lastFrame = timestamp;
    time += step / 60;
    draw(step);
    frame = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    if (canAnimate()) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
    }
  }

  function resize() {
    if (!layoutReady) return;
    const rect = hero.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const nextSanctuary = measureSanctuary(rect);
    const sizeChanged = rect.width !== width || rect.height !== height || ratio !== pixelRatio;
    const textMoved = !sanctuary || nextSanctuary.regions.some((box, i) =>
      Object.keys(box).some(edge => Math.abs(box[edge] - sanctuary.regions[i][edge]) > .25));
    if (!sizeChanged && !textMoved) return;
    sanctuary = nextSanctuary;
    if (sizeChanged) {
      width = rect.width;
      height = rect.height;
      pixelRatio = ratio;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = "round";
      focus.x = width / 2;
      focus.y = height * .48;
      seedParticles();
    }
    draw(0, true);
    syncAnimation();
  }

  function updateTheme() {
    const theme = document.body.dataset.theme;
    dark = theme === "dark" || (theme !== "light" && darkMode.matches);
    if (width && reducedMotion.matches) draw(0, true);
  }

  function pointerInside(event) {
    const rect = hero.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return x >= 0 && x <= width && y >= 0 && y <= height ? { x, y } : undefined;
  }

  host.addEventListener("pointermove", event => { pointer = pointerInside(event); }, { passive: true });
  host.addEventListener("pointerleave", () => { pointer = undefined; });
  host.addEventListener("pointerdown", event => {
    const origin = pointerInside(event);
    if (origin) wave = { ...origin, start: time };
  }, { passive: true });

  updateTheme();
  const position = hero.getBoundingClientRect();
  visible = position.bottom > 0 && position.top < innerHeight;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pointer = undefined;
      syncAnimation();
    }).observe(hero);
  }
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(resize);
    observer.observe(hero);
    observer.observe(copy);
  } else {
    window.addEventListener("resize", resize, { passive: true });
  }
  document.fonts?.ready.then(() => {
    layoutReady = true;
    resize();
  });
  document.addEventListener("visibilitychange", syncAnimation);
  reducedMotion.addEventListener("change", () => {
    syncAnimation();
    if (width && reducedMotion.matches) draw(0, true);
  });
  darkMode.addEventListener("change", updateTheme);
  new MutationObserver(updateTheme).observe(document.body, { attributeFilter: ["data-theme"] });
  resize();
}

function enhanceSearch() {
  const searchPage = document.querySelector(".pb-search-page");
  const dialog = document.getElementById("pb-search-dialog");
  if (!searchPage && !dialog) return;

  const root = new URL(document.documentElement.dataset.content_root || "./", document.baseURI);
  const normalize = value => value.trim().toLowerCase().normalize("NFKC");
  const compact = value => value.replace(/[^\p{L}\p{N}]+/gu, "");
  const titleText = value => value.replace(/<[^>]*>/g, "");
  const topicLinks = [...(searchPage || dialog).querySelectorAll("[data-search-doc]")];
  let searchIndex;

  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(path, root);
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", reject, { once: true });
      document.head.append(script);
    });
  }

  function openIndex() {
    if (searchIndex) return searchIndex;
    const engine = window.Search ||= { _index: null, setIndex(index) { this._index = index; } };
    const data = engine._index ? Promise.resolve() : loadScript("searchindex.js");
    const language = window.Stemmer ? Promise.resolve() : loadScript("_static/language_data.js").catch(() => {});
    searchIndex = Promise.all([data, language]).then(() => {
      if (!engine._index) throw new Error("Search index unavailable");
      const { docnames, titles, alltitles, terms, titleterms } = engine._index;
      const pages = docnames.map((name, id) => ({
        id, name, title: titleText(titles[id]), page: name === "index" ? "Overview" : titleText(titles[id]), anchor: "",
      }));
      const records = new Map();
      for (const page of pages) records.set(page.name + "#", page);
      for (const [title, destinations] of Object.entries(alltitles)) {
        for (const [id, anchor] of destinations) {
          if (!anchor) continue;
          const page = pages[id];
          records.set(page.name + "#" + anchor, { ...page, anchor, title: titleText(title) });
        }
      }
      for (const link of topicLinks) {
        const page = pages.find(item => item.name === link.dataset.searchDoc);
        if (!page) continue;
        const anchor = decodeURIComponent(link.hash.slice(1));
        const key = page.name + "#" + anchor;
        const record = records.get(key) || { ...page, anchor };
        const alias = link.textContent.trim();
        records.set(key, { ...record, title: record.title || alias, alias });
      }
      return {
        pages, records: [...records.values()],
        dictionaries: [[Object.entries(titleterms), 28], [Object.entries(terms), 10]],
        stemmer: window.Stemmer ? new window.Stemmer() : null,
      };
    });
    return searchIndex;
  }

  function textScore(label, query, words) {
    const text = normalize(label);
    if (text === query) return 1000;
    if (text.startsWith(query)) return 845;
    if (text.includes(query)) return 720;
    const short = compact(query);
    if (short.length > 2 && compact(text).includes(short)) return 580;
    return words.length > 1 && words.every(word => text.includes(word)) ? 410 : 0;
  }

  function rankResults(index, value) {
    const query = normalize(value);
    const words = [...new Set(query.match(/[\p{L}\p{N}_]+/gu) || [])].slice(0, 10);
    const totals = index.pages.map(() => 0);
    for (const word of words) {
      const stem = index.stemmer?.stemWord(word) || word;
      for (const [dictionary, weight] of index.dictionaries) {
        const best = index.pages.map(() => 0);
        for (const [term, documents] of dictionary) {
          const score = term === word || term === stem ? weight : word.length > 1 && term.startsWith(word) ? weight / 2 : 0;
          if (!score) continue;
          for (const doc of [].concat(documents)) best[doc] = Math.max(best[doc], score);
        }
        best.forEach((score, id) => { totals[id] += score; });
      }
    }

    const ranked = index.records.map(record => {
      const titleScore = textScore(record.title, query, words);
      const aliasScore = record.alias ? textScore(record.alias, query, words) : 0;
      const score = Math.max(titleScore, aliasScore) + (record.anchor ? 0 : totals[record.id]);
      return { ...record, score, titleScore, title: aliasScore > titleScore ? record.alias : record.title };
    }).filter(result => result.score > 0);
    const directMatches = new Set(ranked.filter(result => result.anchor).map(result => result.id));
    return ranked.filter(result => result.anchor || result.titleScore || !directMatches.has(result.id))
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, 12);
  }

  function highlight(node, title, query) {
    const start = title.toLowerCase().indexOf(query.toLowerCase());
    if (start < 0) {
      node.textContent = title;
      return;
    }
    const mark = document.createElement("mark");
    mark.textContent = title.slice(start, start + query.length);
    node.append(title.slice(0, start), mark, title.slice(start + query.length));
  }

  function resultList(records, query) {
    const list = document.createElement("ul");
    list.className = "pb-search-result-list";
    for (const result of records) {
      const path = result.name + ".html" + (result.anchor ? "#" + result.anchor : "");
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = new URL(path, root);
      const page = document.createElement("span");
      page.className = "pb-search-result-page";
      page.textContent = result.page;
      const title = document.createElement("span");
      title.className = "pb-search-result-title";
      highlight(title, result.title, query);
      const destination = document.createElement("span");
      destination.className = "pb-search-result-path";
      destination.textContent = path;
      destination.setAttribute("aria-hidden", "true");
      if (result.page !== result.title) link.append(page);
      link.append(title, destination);
      item.append(link);
      list.append(item);
    }
    return list;
  }

  function connect(surface) {
    const form = surface.querySelector(".pb-search-form");
    const input = form.elements.q;
    const clear = form.querySelector(".pb-search-clear");
    const status = surface.querySelector(".pb-search-status");
    const results = surface.querySelector(".pb-search-results");
    const topics = surface.querySelector(".pb-search-topics");
    const fallback = surface.querySelector("#search-results");
    let queryVersion = 0;

    async function render() {
      const version = ++queryVersion;
      const query = input.value.trim();
      clear.hidden = !input.value;
      status.textContent = "";
      results.hidden = true;
      results.replaceChildren();
      topics.hidden = Boolean(query);
      if (fallback) fallback.hidden = true;
      if (!query) return;
      status.textContent = "Searching…";
      try {
        const index = await openIndex();
        if (version !== queryVersion) return;
        const hits = rankResults(index, query);
        if (hits.length) {
          results.append(resultList(hits, query));
          results.hidden = false;
          status.textContent = hits.length + (hits.length === 1 ? " result for “" : " results for “") + query + "”";
        } else {
          status.textContent = "No results for “" + query + "”. Try a solver name or a topic below.";
          topics.hidden = false;
        }
      } catch {
        if (version !== queryVersion) return;
        topics.hidden = false;
        if (fallback) {
          fallback.hidden = false;
          fallback.querySelector("[data-search-unavailable]").hidden = false;
          status.textContent = "";
        } else {
          status.textContent = "Search data is unavailable. Use the topic links below to browse.";
        }
      }
    }

    input.addEventListener("input", render);
    clear.addEventListener("click", () => {
      input.value = "";
      input.focus();
      if (surface === searchPage) {
        const current = new URL(location.href);
        current.searchParams.delete("q");
        try { history.replaceState(history.state, "", current); } catch {}
      }
      render();
    });

    if (surface === searchPage) {
      input.value = new URLSearchParams(location.search).get("q") || "";
      render();
    } else {
      form.addEventListener("submit", event => {
        event.preventDefault();
        if (!results.hidden) results.querySelector("a")?.click();
      });

      surface.addEventListener("click", event => {
        const link = event.target.closest(".pb-search-results a, .pb-search-topics a");
        if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) surface.close();
      });

      surface.addEventListener("keydown", event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const links = [...(results.hidden ? topics : results).querySelectorAll("a")].filter(link => link.getClientRects().length);
        const current = links.indexOf(document.activeElement);
        if (!links.length || (current < 0 && event.target !== input)) return;
        event.preventDefault();
        if (event.key === "ArrowDown") links[(current + 1) % links.length].focus();
        else if (current > 0) links[current - 1].focus();
        else if (current === 0) input.focus();
        else links.at(-1).focus();
      });
    }
    return input;
  }

  if (searchPage) connect(searchPage);
  if (!dialog || typeof dialog.showModal !== "function") return;
  const input = connect(dialog);

  function showSearch() {
    if (!dialog.open) dialog.showModal();
    else input.focus();
    openIndex().catch(() => {});
  }

  for (const trigger of document.querySelectorAll(".pb-navbar-search")) {
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.setAttribute("aria-keyshortcuts", "Control+K Meta+K");
    trigger.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showSearch();
    });
  }
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      showSearch();
    }
  });

  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    dialog.querySelector(".pb-search-close").addEventListener("click", () => dialog.close());
  }
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const outside = event => {
      const box = dialog.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    dialog.addEventListener("pointerdown", event => { pressedOutside = outside(event); });
    dialog.addEventListener("pointerup", event => {
      if (pressedOutside && outside(event)) dialog.close();
      pressedOutside = false;
    });
    dialog.addEventListener("pointercancel", () => { pressedOutside = false; });
  }
}

enhanceNavigation();
syncBrand();
const article = document.querySelector('article[role="main"]');
if (article) {
  const backToTop = article.parentElement.querySelector(".back-to-top");
  if (backToTop) article.prepend(backToTop);
  enhanceArticle(article);
}
enhanceSearch();
const heroCanvas = document.querySelector(".pb-hero-canvas");
if (heroCanvas) enhanceHero(heroCanvas);
