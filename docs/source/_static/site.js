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
  const copy = hero.querySelector(".pb-hero-copy");
  const toggle = hero.querySelector(".pb-hero-motion-toggle");
  const cool = ["#38bdf8", "#60a5fa", "#93c5fd", "#e0f2fe"];
  const warm = ["#ff7a29", "#fb923c", "#fdba74"];
  const depths = [.45, .75, 1];
  const margin = 24;
  const focus = { x: 0, y: 0 };
  let width = 0;
  let height = 0;
  let ratio = 0;
  let particles = [];
  let sanctuary;
  let pointer;
  let wave;
  let visible = false;
  let userPaused = false;
  let frame = 0;
  let time = 0;
  let lastFrame = 0;

  function smoothstep(start, end, value) {
    const mix = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return mix * mix * (3 - 2 * mix);
  }

  function seedParticles() {
    let seed = 3169;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const columns = Math.ceil(Math.sqrt(410 * width / height));
    const rows = Math.ceil(410 / columns);
    const dx = width / columns;
    const dy = height / rows;
    return Array.from({ length: rows * columns }, (_, index) => {
      const depth = depths[index % depths.length];
      const speed = 22 + 24 * random();
      const colors = random() < .68 ? cool : warm;
      return {
        x: (index % columns + .12 + .76 * random()) * dx + (Math.floor(index / columns) % 2 ? dx * .23 : 0),
        y: (Math.floor(index / columns) + .12 + .76 * random()) * dy,
        vx: speed * depth * .73,
        vy: -speed * depth * .63,
        depth,
        speed,
        brightness: random(),
        color: colors[Math.floor(random() * colors.length)],
      };
    });
  }

  function measureSanctuary(box) {
    const range = document.createRange();
    const text = [copy.querySelector("h1"), copy.querySelector(".pb-hero-lede")].map(node => {
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    });
    const left = Math.min(...text.map(rect => rect.left));
    const right = Math.max(...text.map(rect => rect.right));
    const top = Math.min(...text.map(rect => rect.top));
    const bottom = Math.max(...text.map(rect => rect.bottom));
    const actions = Array.from(copy.querySelectorAll(".pb-actions a"), node => node.getBoundingClientRect());
    return {
      x: (left + right) / 2 - box.left,
      y: (top + bottom) / 2 - box.top,
      rx: (right - left) / 2 + 45,
      ry: (bottom - top) / 2 + 31,
      regions: [...text, ...actions, toggle.getBoundingClientRect()].map(rect => ({
        left: rect.left - box.left, right: rect.right - box.left,
        top: rect.top - box.top, bottom: rect.bottom - box.top,
      })),
    };
  }

  function wrap(value, limit) {
    if (value < -margin) return value + limit + 2 * margin;
    if (value > limit + margin) return value - limit - 2 * margin;
    return value;
  }

  function draw(step) {
    context.clearRect(0, 0, width, height);
    const target = pointer || {
      x: width * .5 + Math.cos(time * .48) * width * .26,
      y: height * .44 + Math.sin(time * .68) * height * .16,
    };
    const follow = 1 - Math.exp(-5 * step);
    focus.x += (target.x - focus.x) * follow;
    focus.y += (target.y - focus.y) * follow;

    const response = 1 - Math.exp(-4.7 * step);
    const waveAge = wave ? time - wave.start : Infinity;
    if (waveAge >= .95) wave = null;

    for (const particle of particles) {
      // Each flow component varies across the perpendicular axis, so the drift does not compress the field.
      const xWave = Math.cos(particle.y * .0042 - time * .45);
      const yWave = Math.sin(particle.x * .0032 + time * .55);
      const angle = (xWave + yWave) * 1.15;
      const drift = particle.speed * particle.depth;
      let vx = drift * (.72 + .24 * xWave);
      let vy = -drift * (.58 + .30 * yWave);

      const dx = particle.x - focus.x;
      const dy = particle.y - focus.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / distance;
      const ny = dy / distance;
      const band = smoothstep(66, 108, distance) * (1 - smoothstep(224, 295, distance));
      const orbit = (pointer ? 98 : 38) * (1 + .13 * Math.sin(angle));
      const radial = (145 - distance) * (pointer ? .85 : .31);
      vx += (nx * radial - ny * orbit) * band * particle.depth;
      vy += (ny * radial + nx * orbit) * band * particle.depth;

      if (wave) {
        const rx = particle.x - wave.x;
        const ry = particle.y - wave.y;
        const radius = Math.max(1, Math.hypot(rx, ry));
        const pulse = (1 - smoothstep(0, 75, Math.abs(radius - waveAge * 365))) * (1 - waveAge / .95);
        vx += rx / radius * 138 * pulse * particle.depth;
        vy += ry / radius * 138 * pulse * particle.depth;
      }

      particle.vx += (vx - particle.vx) * response;
      particle.vy += (vy - particle.vy) * response;
      particle.x = wrap(particle.x + particle.vx * step, width);
      particle.y = wrap(particle.y + particle.vy * step, height);

      const ellipse = Math.hypot((particle.x - sanctuary.x) / sanctuary.rx, (particle.y - sanctuary.y) / sanctuary.ry);
      const envelope = .10 + .90 * smoothstep(.55, 1.12, ellipse);
      let nearby = Infinity;
      for (const region of sanctuary.regions) {
        const gx = Math.max(region.left - particle.x, particle.x - region.right, 0);
        const gy = Math.max(region.top - particle.y, particle.y - region.bottom, 0);
        nearby = Math.min(nearby, Math.max(gx, gy));
      }
      const mask = Math.min(envelope, .10 + .90 * smoothstep(4, 30, nearby));
      context.globalAlpha = Math.min(.86, .28 + .20 * particle.depth + .19 * particle.brightness + .19 * band) * mask;
      context.lineWidth = 1.8 + .4 * particle.depth + .5 * band;
      context.strokeStyle = particle.color;
      const speed = Math.max(.01, Math.hypot(particle.vx, particle.vy));
      const length = 5 + 8 * Math.min(1, speed / 105);
      const lx = particle.vx / speed * length / 2;
      const ly = particle.vy / speed * length / 2;
      context.beginPath();
      context.moveTo(particle.x - lx, particle.y - ly);
      context.lineTo(particle.x + lx, particle.y + ly);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function canAnimate() {
    return visible && !document.hidden && !userPaused && width > 0;
  }

  function tick(timestamp) {
    frame = 0;
    if (!canAnimate()) return;
    const step = lastFrame ? Math.min(.03333, (timestamp - lastFrame) / 1000) : 1 / 60;
    lastFrame = timestamp;
    time += step;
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
    const box = hero.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    sanctuary = measureSanctuary(box);
    if (box.width !== width || box.height !== height || scale !== ratio) {
      const previousWidth = width;
      const previousHeight = height;
      width = box.width;
      height = box.height;
      ratio = scale;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = "round";
      if (particles.length) {
        for (const particle of particles) {
          particle.x *= width / previousWidth;
          particle.y *= height / previousHeight;
        }
        focus.x *= width / previousWidth;
        focus.y *= height / previousHeight;
      } else {
        particles = seedParticles();
        focus.x = width / 2;
        focus.y = height * .44;
      }
      draw(0);
    }
    syncAnimation();
  }

  function pointerPosition(event) {
    const rect = hero.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  hero.addEventListener("pointermove", event => { pointer = pointerPosition(event); }, { passive: true });
  hero.addEventListener("pointerleave", () => { pointer = undefined; });
  hero.addEventListener("pointerdown", event => {
    if (userPaused || toggle.contains(event.target)) return;
    pointer = pointerPosition(event);
    wave = { ...pointer, start: time };
  }, { passive: true });
  hero.addEventListener("pointercancel", () => { pointer = undefined; });

  toggle.addEventListener("click", () => {
    userPaused = !userPaused;
    toggle.setAttribute("aria-pressed", String(userPaused));
    toggle.title = userPaused ? "Resume background animation" : "Pause background animation";
    syncAnimation();
  });
  toggle.hidden = false;

  const initial = hero.getBoundingClientRect();
  visible = initial.bottom > 0 && initial.top < innerHeight;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) pointer = undefined;
    syncAnimation();
  }).observe(hero);
  const observer = new ResizeObserver(resize);
  observer.observe(hero);
  observer.observe(copy);
  document.fonts?.ready.then(resize);
  document.addEventListener("visibilitychange", syncAnimation);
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
