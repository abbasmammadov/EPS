/* EPS project page: tables built from the camera-ready data, interactive viewers, and page chrome. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const IMG = "assets/img/";

  /* ------------------------------------------------------------ math */
  function renderMath(root) {
    if (window.renderMathInElement) {
      window.renderMathInElement(root || document.body, {
        delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "$", right: "$", display: false }],
        throwOnError: false,
      });
    }
  }

  /* ------------------------------------------------------------ tab groups (role=tab buttons) */
  function tabs(container, onSelect) {
    const buttons = $$("button", container);
    function select(btn, focus) {
      buttons.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      buttons.forEach((b) => (b.tabIndex = b === btn ? 0 : -1));
      if (focus) btn.focus();
      onSelect(btn.dataset.value, btn);
    }
    buttons.forEach((b, i) => {
      b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
      b.addEventListener("click", () => select(b));
      b.addEventListener("keydown", (e) => {
        const k = e.key;
        if (k !== "ArrowRight" && k !== "ArrowLeft" && k !== "ArrowDown" && k !== "ArrowUp") return;
        e.preventDefault();
        const step = k === "ArrowRight" || k === "ArrowDown" ? 1 : -1;
        select(buttons[(i + step + buttons.length) % buttons.length], true);
      });
    });
    return { select: (value) => select(buttons.find((b) => b.dataset.value === value) || buttons[0]) };
  }

  function makeButtons(container, items, cls) {
    container.innerHTML = "";
    items.forEach((it, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(i === 0));
      b.dataset.value = it.value;
      if (cls) b.className = cls;
      b.innerHTML = it.html;
      container.appendChild(b);
    });
  }

  function preload(srcs) { srcs.forEach((s) => { const i = new Image(); i.src = s; }); }

  /* ------------------------------------------------------------ results (camera-ready numbers) */
  function mainTable(data) {
    const tbody = $("#main-table tbody");
    const chips = $('[data-group="task"]');
    const tasks = Object.keys(data.imagenet64);
    let ds = "imagenet64";
    let task = tasks[0];
    makeButtons(chips, [{ value: "all", html: "All tasks" }].concat(tasks.map((t) => ({ value: t, html: t }))));
    $$("button", chips).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.value === task)));

    function cell(v, bold, under) {
      const cls = [bold ? "b" : "", under ? "u" : ""].filter(Boolean).join(" ");
      return `<td${cls ? ` class="${cls}"` : ""}><span>${v.replace("-", "−")}</span></td>`;
    }
    function render() {
      const list = task === "all" ? tasks : [task];
      let html = "";
      list.forEach((t) => {
        if (task === "all") html += `<tr class="task-row"><td colspan="10">${t}</td></tr>`;
        let firstEps = true;
        data[ds][t].forEach((r) => {
          const cls = r.eps ? (firstEps ? "eps eps-first" : "eps") : "";
          if (r.eps) firstEps = false;
          html += `<tr${cls ? ` class="${cls}"` : ""}><td class="l">${r.method}</td><td>${r.nfe}</td>` +
            r.values.map((v, i) => cell(v, r.bold[i], r.under[i])).join("") + "</tr>";
        });
      });
      tbody.innerHTML = html;
    }
    tabs($('[data-group="dataset"]'), (v) => { ds = v; render(); });
    tabs(chips, (v) => { task = v; render(); });
    render();
  }

  function table1024(rows) {
    $("#table-1024 tbody").innerHTML = rows.map((r) =>
      `<tr class="${r.eps ? "eps" : ""}"><td class="l">${r.method}</td>` +
      r.values.map((v, i) => `<td class="${r.bold[i] ? "b" : ""}"><span>${v}</span></td>`).join("") + "</tr>").join("");
  }

  function runtime(rows) {
    const max = Math.max(...rows.map((r) => parseFloat(r.avg)));
    $("#runtime").innerHTML = `<div class="rt">` + rows.map((r) => {
      const w = (100 * parseFloat(r.avg)) / max;
      const c = r.eps ? "eps" : r.ref ? "ref" : "";
      return `<span class="rt-name ${r.ref ? "ref" : ""}">${r.method}</span>` +
        `<span class="rt-bar" title="${r.avg} s per image"><i class="${c}" style="width:${w.toFixed(1)}%"></i></span>` +
        `<span class="rt-x ${c}">${r.x}</span>`;
    }).join("") + `</div>`;
  }

  function human(hs) {
    const box = $("#human-bars");
    function render(key) {
      const rows = hs[key].slice().sort((a, b) => b.share - a.share);
      const max = 40;
      box.innerHTML = rows.map((r) => {
        const eps = r.method.startsWith("EPS");
        return `<div class="bar ${eps ? "eps" : ""}"><span class="bar-name">${eps ? "EPS" : r.method}</span>` +
          `<span class="bar-track"><i style="width:${((100 * r.share) / max).toFixed(1)}%"></i>` +
          `<span class="bar-uniform" style="left:${((100 * 12.5) / max).toFixed(1)}%" title="uniform choice, 12.5%"></span></span>` +
          `<span class="bar-val">${r.share.toFixed(1)}%</span></div>`;
      }).join("") + `<p class="note">Dashed line: a uniform choice among eight methods (12.5%).</p>`;
    }
    tabs($('[data-group="human"]'), render);
    render("imagenet_sr4");
  }

  /* ------------------------------------------------------------ before / after slider (1024 px SR) */
  function srViewer(items) {
    const ba = $("#ba");
    const range = $(".ba-range", ba);
    const before = $(".ba-before", ba);
    const after = $(".ba-after", ba);
    const right = $("#ba-right");
    let current = items[0];
    let side = "eps";
    const thumbs = $("#sr-thumbs");
    makeButtons(thumbs, items.map((it) => ({
      value: it.id,
      html: `<img src="${IMG}sr/${it.id}_t.webp" alt="${it.label}" loading="lazy"><span>${it.factor}×</span>`,
    })));
    function setPos(v) { ba.style.setProperty("--pos", v + "%"); }
    range.addEventListener("input", () => setPos(range.value));
    range.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[e.key];
      if (!d) return;
      e.preventDefault();
      range.value = Math.min(100, Math.max(0, +range.value + d));
      setPos(range.value);
    });
    function show(it) {
      current = it;
      before.src = `${IMG}sr/${it.id}_y.png`;
      after.src = `${IMG}sr/${it.id}_${side}.webp`;
      after.alt = side === "eps" ? `EPS sample: ${it.label}` : `Ground truth: ${it.label}`;
      before.alt = `Measurement, ${it.y}×${it.y} pixels`;
      $("#ba-left").textContent = `Measurement · ${it.y}×${it.y}`;
      $("#sr-title").textContent = it.label;
      $("#sr-meta").textContent = `Super-resolution ${it.factor}× · ${it.y}×${it.y} → 1024×1024 pixels`;
      preload([`${IMG}sr/${it.id}_eps.webp`, `${IMG}sr/${it.id}_gt.webp`]);
    }
    tabs(thumbs, (v) => show(items.find((it) => it.id === v)));
    tabs($('[data-group="srright"]'), (v) => {
      side = v;
      right.textContent = v === "eps" ? "EPS sample" : "Ground truth";
      right.className = `tag tag-right ${v === "eps" ? "tag-eps" : "tag-gt"}`;
      after.src = `${IMG}sr/${current.id}_${side}.webp`;
    });
    show(items[0]);
    setPos(50);
  }

  /* ------------------------------------------------------------ posterior samples of one measurement */
  function seedsViewer(items) {
    const root = $("#seeds");
    const img = $(".seeds-img", root);
    const tag = $("#seed-tag");
    const yimg = $(".seeds-y img", root);
    const itemBox = $("#seed-items");
    const seedBox = $("#seed-buttons");
    let it = items[0];
    let timer = null;
    let idx = 0;
    let userPaused = false;
    makeButtons(itemBox, items.map((x) => ({ value: x.id, html: x.label })));

    function setSeed(k) {
      idx = k;
      const gt = k === it.n;
      img.src = gt ? `${IMG}seeds/${it.id}_gt.webp` : `${IMG}seeds/${it.id}_s${k}.webp`;
      img.alt = gt ? `Ground truth: ${it.label}` : `Posterior sample ${k + 1} of ${it.n}: ${it.label}`;
      tag.textContent = gt ? "Ground truth" : `Sample ${k + 1} of ${it.n}`;
      tag.className = `tag tag-left ${gt ? "tag-gt" : ""}`;
      $$("button", seedBox).forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.value === k)));
    }
    function buildSeeds() {
      const list = [];
      for (let s = 0; s < it.n; s++) list.push({ value: String(s), html: `Sample ${s + 1}` });
      list.push({ value: String(it.n), html: "Ground truth" });
      makeButtons(seedBox, list);
      tabs(seedBox, (v) => { userPaused = true; stop(); setSeed(+v); });
    }
    function showItem(x) {
      it = x;
      yimg.src = `${IMG}seeds/${x.y}`;
      yimg.classList.toggle("pixelated", !!x.pixelated);
      buildSeeds();
      const srcs = [];
      for (let s = 0; s < x.n; s++) srcs.push(`${IMG}seeds/${x.id}_s${s}.webp`);
      preload(srcs.concat(`${IMG}seeds/${x.id}_gt.webp`));
      setSeed(0);
    }
    function start() {
      if (timer || userPaused) return;
      timer = setInterval(() => setSeed((idx + 1) % it.n), 1400);
    }
    function stop() { clearInterval(timer); timer = null; }
    tabs(itemBox, (v) => { stop(); showItem(items.find((x) => x.id === v)); if (!userPaused) start(); });
    showItem(items[0]);
    const stage = $(".seeds-stage", root);
    stage.addEventListener("mouseenter", stop);
    stage.addEventListener("mouseleave", () => start());
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { threshold: 0.35 })
      .observe(stage);
  }

  /* ------------------------------------------------------------ text-guided editing */
  function editor(items) {
    const root = $("#editor");
    const imgs = $$(".edit-img", root);
    const yimg = $(".edit-y img", root);
    const itemBox = $("#edit-items");
    const promptBox = $("#edit-prompts");
    let front = 0;
    let it = items[0];
    makeButtons(itemBox, items.map((x) => ({ value: x.id, html: x.short })));

    function swap(src, alt) {
      const next = imgs[1 - front];
      const done = () => {
        next.onload = null; // run once: a cached image may also fire its load event later
        next.style.opacity = "1";
        imgs[front].style.opacity = "0";
        next.removeAttribute("aria-hidden");
        imgs[front].setAttribute("aria-hidden", "true");
        front = 1 - front;
      };
      next.onload = done;
      next.alt = alt;
      next.src = src;
      if (next.complete && next.naturalWidth && next.onload) done();
    }
    function showPrompt(p) {
      const v = it.variants.find((x) => String(x.p) === String(p));
      swap(`${IMG}edit/${it.id}_p${v.p}.webp`, `${it.label}, ${v.label}`);
    }
    function showItem(x) {
      it = x;
      $("#edit-meta").textContent = x.label;
      yimg.src = `${IMG}edit/${x.y}`;
      yimg.classList.toggle("pixelated", !!x.pixelated);
      makeButtons(promptBox, x.variants.map((v) => ({
        value: String(v.p),
        html: v.p === 0 ? `<span>The image's own caption</span>` : `<span><code>, ${v.suffix}</code></span>`,
      })));
      tabs(promptBox, showPrompt);
      preload(x.variants.map((v) => `${IMG}edit/${x.id}_p${v.p}.webp`));
      showPrompt(x.variants[0].p);
    }
    tabs(itemBox, (v) => showItem(items.find((x) => x.id === v)));
    imgs[0].style.opacity = "1";
    showItem(items[0]);
  }

  /* ------------------------------------------------------------ videos play only while visible */
  function videos() {
    const vids = $$("video.autoplay-visible, #teaser");
    const userPaused = new WeakSet();
    vids.forEach((v) => {
      v.addEventListener("pause", () => { if (!v.dataset.auto) userPaused.add(v); delete v.dataset.auto; });
      v.addEventListener("play", () => userPaused.delete(v));
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!userPaused.has(v)) { v.muted = true; const p = v.play(); if (p) p.catch(() => {}); }
      } else if (!v.paused) { v.dataset.auto = "1"; v.pause(); }
    }), { threshold: 0.4 });
    vids.forEach((v) => io.observe(v));
  }

  /* ------------------------------------------------------------ lightbox */
  function lightbox() {
    const lb = $("#lightbox");
    const img = $("img", lb);
    let last = null;
    function close() { lb.hidden = true; document.body.style.overflow = ""; if (last) last.focus(); }
    $$("img.zoom").forEach((el) => {
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      const open = () => { last = el; img.src = el.currentSrc || el.src; img.alt = el.alt; lb.hidden = false; document.body.style.overflow = "hidden"; $(".lightbox-close", lb).focus(); };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    lb.addEventListener("click", close);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) close(); });
  }

  /* ------------------------------------------------------------ navigation */
  function nav() {
    const bar = $("#nav");
    const onScroll = () => bar.classList.toggle("scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const toggle = $(".nav-toggle");
    toggle.addEventListener("click", () => {
      const open = bar.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    $$(".nav-links a, .nav-cta a").forEach((a) => a.addEventListener("click", () => {
      bar.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }));
    const links = $$(".nav-links a");
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    links.forEach((a) => { const s = $(a.getAttribute("href")); if (s) io.observe(s); });
  }

  function copyBib() {
    const btn = $("#copy-bib");
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("#bibtex").textContent);
        btn.textContent = "Copied";
      } catch (e) {
        const r = document.createRange();
        r.selectNodeContents($("#bibtex"));
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        btn.textContent = "Selected";
      }
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    });
  }

  /* ------------------------------------------------------------ boot */
  function boot() {
    renderMath();
    nav();
    lightbox();
    copyBib();
    videos();
    // The data is a plain script (assets/data/results.js sets window.EPS_DATA), so the page also works when
    // index.html is opened directly from disk, where browsers block fetch().
    const data = window.EPS_DATA;
    if (!data) {
      console.error("assets/data/results.js did not load");
      return;
    }
    mainTable(data);
    table1024(data.ffhq1024);
    runtime(data.runtime);
    human(data.human);
    srViewer(data.samples.sr);
    seedsViewer(data.samples.seeds);
    editor(data.samples.edits);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
