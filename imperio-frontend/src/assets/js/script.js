/* Imperivm Bitcoin — scripts base
 * - nav (shrink + mobile)
 * - reveal on scroll
 * - rádio MVP
 * - catálogo do Editorial com acervo local durante indisponibilidade
 * - post (render + share + anterior/próximo)
 * - autor (MVP: autor.html?slug=... + lista posts do autor)
 */

"use strict";

const POSTS_INDEX_URL = "/content/posts.compiled.json";
const AUTHORS_URL = "/content/authors.json";
const RADIO_URL = "/content/radio.json";
const DEFAULT_COVER = "/assets/img/hero-imperivm.png";
const SESSION_KEY = "imperio.session";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/* =========================
 * Utils
 * ========================= */
function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDatePtShort(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  return d
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
    .replace(".", "");
}

function formatDatePtLong(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function timeAgo(iso) {
  const d = safeDate(iso);
  if (!d) return "";
  const now = Date.now();
  const diffMin = Math.max(0, Math.floor((now - d.getTime()) / 60000));
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return "ontem";
  return `há ${diffD} dias`;
}

function normalizedCategoryLabel(cat) {
  const c = (cat || "").toString().trim();
  if (!c) return "Arquivo vivo";
  return c.charAt(0).toUpperCase() + c.slice(1);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

function getQueryParam(name) {
  const sp = new URLSearchParams(window.location.search);
  return (sp.get(name) || "").trim();
}

function sessionToken() {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

/* =========================
 * Data loaders
 * ========================= */
async function loadCompiledPosts() {
  try {
    const editorial = await fetch("/api/posts", {
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (editorial.ok) {
      const data = await editorial.json();
      if (Array.isArray(data.posts)) return data.posts;
    }
  } catch {
    // O catálogo do build mantém a leitura disponível durante uma falha do Editorial.
  }
  const res = await fetch(POSTS_INDEX_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao carregar posts.compiled.json (${res.status})`);
  const data = await res.json();
  return Array.isArray(data.posts) ? data.posts : [];
}

async function loadPost(slug, catalog) {
  const response = await fetch(`/api/posts/${encodeURIComponent(slug)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(2000),
  }).catch(() => null);
  if (response?.status === 404) return null;
  if (response?.ok) {
    const post = await response.json().catch(() => null);
    if (post?.slug === slug) return post;
  }
  return (await catalog).find(post => post.slug === slug);
}

async function loadAuthors() {
  try {
    const res = await fetch(AUTHORS_URL, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    const arr = Array.isArray(data.authors) ? data.authors : [];
    // normaliza: aceita authors.json com `id` (e opcional `slug`)
    return arr.map((a) => (a && typeof a === "object" ? { ...a, slug: a.slug || a.id } : a));
  } catch {
    return [];
  }
}

function renderPostCards(container, posts) {
  if (!container) return;
  container.innerHTML = posts.map(post => {
    const category = { noticias: "Notícia", analises: "Análise", debates: "Debate" }[post.category];
    const badge = post.type === "video" ? "Vídeo" : category || normalizedCategoryLabel(post.category);
    const date = formatDatePtShort(post.publishedAt);
    const meta = [date, `${post.readingMinutes || 4} min`];
    if (post.profileViews != null) meta.push(`${post.profileViews} visualizações`);
    return `
      <article class="card">
        <a class="card-link" href="post.html?slug=${encodeURIComponent(post.slug)}">
          <div class="card-media">
            <img src="${escapeHtml(post.coverImage || DEFAULT_COVER)}" alt="" loading="lazy">
            <span class="badge">${escapeHtml(badge)}</span>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(post.title)}</h3>
            <p class="card-excerpt">${escapeHtml(post.excerpt || "")}</p>
            <div class="card-meta"><span>${escapeHtml(meta.filter(Boolean).join(" • "))}</span></div>
          </div>
        </a>
      </article>`;
  }).join("");
}

(function initHomeNews() {
  const cards = document.querySelector("[data-home-posts]");
  if (!cards) return;
  const status = document.querySelector("[data-home-status]");
  loadCompiledPosts().then(posts => {
    const latest = posts.filter(post => post.category === "noticias" && !post._missing)
      .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)).slice(0, 3);
    status.textContent = latest.length ? "" : "Nenhuma notícia publicada ainda.";
    renderPostCards(cards, latest);
  }).catch(() => {
    status.textContent = "As últimas notícias estão indisponíveis no momento.";
  });
})();

function resolveAuthor(post, authors) {
  const id = (post.authorId || "").trim();
  if (id && Array.isArray(authors)) {
    const found = authors.find((a) => a && a.id === id);
    if (found) return found;
  }
  // fallback: se ainda houver post.author como string
  if (post.author) return { id: "", slug: "", name: post.author };
  return null;
}

/* =========================
 * Share bars (5.3)
 * ========================= */
function renderShareBars(bars, { title, url }) {
  if (!bars || !bars.length) return;

  const baseText = `Império BTC | ${title} — ${url}`;
  const links = {
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(baseText)}`,
    wa: `https://wa.me/?text=${encodeURIComponent(baseText)}`,
    tg: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`Império BTC | ${title}`)}`,
  };

  const html = `
    <span class="share-label">Compartilhar</span>
    <a class="share-btn" data-share="x" href="${links.x}" target="_blank" rel="noopener noreferrer">X</a>
    <a class="share-btn" data-share="wa" href="${links.wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    <a class="share-btn" data-share="tg" href="${links.tg}" target="_blank" rel="noopener noreferrer">Telegram</a>
    <button class="share-btn is-ghost" type="button" data-share="copy">Copiar link</button>
  `.trim();

  bars.forEach((bar) => {
    bar.innerHTML = html;

    const btn = bar.querySelector('[data-share="copy"]');
    if (!btn) return;

    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(url);
      const old = btn.textContent;
      btn.textContent = ok ? "Link copiado" : "Falhou";
      window.setTimeout(() => (btn.textContent = old || "Copiar link"), 1200);
    });
  });
}

/* =========================
 * Prev/Next (4.3) — ordem "new"
 * ========================= */
function computePrevNext(posts, slug) {
  const sorted = [...posts].sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  const idx = sorted.findIndex((p) => p.slug === slug);
  if (idx === -1) return { prev: null, next: null };

  // Em "new": idx-1 é mais novo (próximo), idx+1 é mais antigo (anterior)
  const next = idx > 0 ? sorted[idx - 1] : null;
  const prev = idx < sorted.length - 1 ? sorted[idx + 1] : null;
  return { prev, next };
}

/* =========================
 * Share-bar inferior (fallback)
 * - Ideal: seu post.html já tem 2 [data-share-bar]
 * - Só cria se existir apenas 1 e houver .post-actions
 * ========================= */
function ensureBottomShareBar() {
  const bars = document.querySelectorAll("[data-share-bar]");
  if (bars.length >= 2) return;

  const actions = document.querySelector(".post-actions--share") || document.querySelector(".post-actions");
  if (!actions) return;

  const bottom = document.createElement("div");
  bottom.className = "share-bar share-bar-bottom";
  bottom.setAttribute("data-share-bar", "");
  actions.appendChild(bottom);
}

function initTrackedSharing(post, bars) {
  if (post.category !== "noticias" || post._missing) return;
  const panel = document.querySelector("[data-tracked-sharing]");
  if (!panel) return;
  panel.hidden = false;
  if (location.hash === "#compartilhar") panel.scrollIntoView({ block: "start" });

  const button = panel.querySelector("[data-create-share]");
  const account = panel.querySelector("[data-share-account]");
  const message = panel.querySelector("[data-share-message]");
  const input = panel.querySelector("[data-share-url]");
  const parentId = getQueryParam("scar");
  const validParent = UUID.test(parentId) ? parentId : null;
  const returnParams = new URLSearchParams({ noticia: post.slug });
  if (validParent) returnParams.set("scar", validParent);
  function showShareAction() {
    const signedIn = Boolean(sessionToken());
    button.hidden = !signedIn;
    account.href = signedIn ? "conta.html" : `conta.html?${returnParams}`;
    account.textContent = signedIn ? "Meus compartilhamentos" : "Entrar para gerar link rastreável";
  }
  showShareAction();
  window.addEventListener("pageshow", showShareAction);
  if (window.crypto?.randomUUID) {
    try {
      let visitorId = localStorage.getItem("imperio.visitor");
      if (!UUID.test(visitorId)) {
        visitorId = crypto.randomUUID();
        localStorage.setItem("imperio.visitor", visitorId);
      }
      const viewUrl = validParent ? `/api/compartilhamentos/${validParent}/views` : `/api/posts/${encodeURIComponent(post.slug)}/views`;
      fetch(viewUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: post.slug, visitorId }),
      }).catch(() => {});
    } catch {
      // A leitura continua quando o navegador bloqueia o armazenamento local.
    }
  }

  if (validParent) {
    fetch(`/api/compartilhamentos/${validParent}`).then(response => response.ok ? response.json() : null)
      .then(share => {
        if (share?.slug !== post.slug || !share.ownerId) return;
        const link = document.createElement("a");
        link.className = "post-author-link";
        link.href = `autor.html?${new URLSearchParams({ id: share.ownerId })}`;
        link.textContent = "Perfil de quem compartilhou";
        panel.append(link);
      }).catch(() => {});
  }

  button.addEventListener("click", async () => {
    const token = sessionToken();
    if (!token) {
      showShareAction();
      return;
    }
    button.disabled = true;
    message.textContent = "Gerando link…";
    try {
      const response = await fetch("/api/compartilhamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slug: post.slug, parentId: validParent }),
      });
      if (response.status === 401) {
        if (sessionStorage.getItem(SESSION_KEY) === token) sessionStorage.removeItem(SESSION_KEY);
        showShareAction();
        throw new Error("Sua sessão expirou. Entre novamente para compartilhar.");
      }
      if (response.status === 404) throw new Error("O link de origem ou a notícia não está disponível.");
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const detail = problem?.detail || "Não foi possível gerar o link rastreável.";
        const fallback = response.status === 503 ? " Você ainda pode usar os botões de compartilhamento da notícia." : "";
        throw new Error(detail + fallback);
      }
      const share = await response.json();
      const link = new URL("post.html", location.href);
      link.searchParams.set("slug", post.slug);
      link.searchParams.set("scar", share.id);
      input.value = link.href;
      input.hidden = false;
      renderShareBars(bars, { title: post.title, url: link.href });
      message.textContent = "Link criado. Use os botões de compartilhamento ou copie o endereço.";
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

/* =========================
 * Base: nav + reveal + rádio
 * ========================= */
document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".site-nav");
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.querySelector(".nav-menu");

  // NAV SHRINK AO SCROLL
  if (nav) {
    const onScroll = () => nav.classList.toggle("shrink", window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // TOGGLE MENU MOBILE
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      const isOpen = menu.classList.toggle("active");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });

    menu.addEventListener("click", (e) => {
      const t = e.target;
      if (t && t.tagName === "A") {
        menu.classList.remove("active");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // REVEAL AO SCROLL
  const reveals = document.querySelectorAll(".reveal");
  if (reveals.length) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("active");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.15 }
    );
    reveals.forEach((el) => revealObserver.observe(el));
  }

  /* =========================
   * Rádio (MVP)
   * ========================= */
  const radioBar = document.querySelector("[data-radio-bar]");
  const audio = document.querySelector("[data-radio-audio]");
  const btnToggle = document.querySelector("[data-radio-toggle]");
  const btnPrev = document.querySelector("[data-radio-prev]");
  const btnNext = document.querySelector("[data-radio-next]");
  const vol = document.querySelector("[data-radio-volume]");
  const trackEl = document.querySelector("[data-radio-track]");
  const subEl = document.querySelector("[data-radio-sub]");
  const openCtas = document.querySelectorAll("[data-radio-open]");

  // Se não tem rádio nessa página, apenas pula rádio (não aborta o resto)
  if (!(radioBar && audio && btnToggle && trackEl && subEl)) return;

  const STORAGE_KEY = "imperivm_radio_state_v1";

  /** @type {{ tracks: Array<{title:string,artist?:string,src:string}> }} */
  let playlist = {
    tracks: [{ title: "Rádio do Império (placeholder)", artist: "Adicione faixas em /content/radio.json", src: "" }],
  };

  let index = 0;
  let isReady = false;

  const setUI = (state) => {
    const t = playlist.tracks[index] || { title: "Rádio", artist: "Rádio do Império" };
    trackEl.textContent = state === "playing" ? t.title : "Desligada";
    subEl.textContent = state === "playing" ? (t.artist || "Rádio do Império") : "Toque para iniciar";
    btnToggle.textContent = state === "playing" ? "❚❚" : "▶";
    btnToggle.setAttribute("aria-label", state === "playing" ? "Pausar" : "Tocar");
  };

  const saveState = (playing) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ playing, index, volume: audio.volume }));
    } catch {
      // ignore
    }
  };

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.index === "number") index = parsed.index;
      if (typeof parsed.volume === "number") audio.volume = parsed.volume;
      if (vol) vol.value = String(audio.volume);
      setUI("paused");
    } catch {
      // ignore
    }
  };

  const ensurePlaylist = async () => {
    if (isReady) return;
    isReady = true;
    try {
      const res = await fetch(RADIO_URL, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.tracks) && json.tracks.length) {
          playlist = json;
          index = Math.min(index, playlist.tracks.length - 1);
        }
      }
    } catch {
      // ok
    }
  };

  const loadTrack = () => {
    const t = playlist.tracks[index];
    if (t && t.src) audio.src = t.src;
    setUI("paused");
  };

  const play = async () => {
    await ensurePlaylist();
    const t = playlist.tracks[index];
    if (!t || !t.src) {
      radioBar.hidden = false;
      setUI("paused");
      subEl.textContent = "Adicione faixas em /content/radio.json";
      return;
    }
    loadTrack();
    try {
      await audio.play();
      setUI("playing");
      saveState(true);
    } catch {
      setUI("paused");
      saveState(false);
    }
  };

  const pause = () => {
    audio.pause();
    setUI("paused");
    saveState(false);
  };

  const next = async () => {
    await ensurePlaylist();
    index = (index + 1) % playlist.tracks.length;
    saveState(!audio.paused);
    if (!audio.paused) return play();
    loadTrack();
  };

  const prev = async () => {
    await ensurePlaylist();
    index = (index - 1 + playlist.tracks.length) % playlist.tracks.length;
    saveState(!audio.paused);
    if (!audio.paused) return play();
    loadTrack();
  };

  openCtas.forEach((btn) =>
    btn.addEventListener("click", async () => {
      radioBar.hidden = false;
      await play();
    })
  );

  btnToggle.addEventListener("click", async () => {
    radioBar.hidden = false;
    if (audio.paused) await play();
    else pause();
  });

  if (btnNext) btnNext.addEventListener("click", next);
  if (btnPrev) btnPrev.addEventListener("click", prev);

  if (vol) {
    vol.addEventListener("input", () => {
      audio.volume = Number(vol.value);
      saveState(!audio.paused);
    });
  }

  audio.addEventListener("ended", () => next());

  audio.volume = 0.6;
  if (vol) vol.value = String(audio.volume);
  loadState();
  setUI("paused");
});

/* =========================
 * Notícias: render via JSON
 * ========================= */
(function initNoticiasPage() {
  const page = document.body?.dataset?.page;
  if (page !== "noticias" && page !== "analises" && page !== "debates") return;
  const CATEGORY =
  page === "analises" ? "analises" :
  page === "debates"  ? "debates"  :
  "noticias";

  const el = {
    layout: document.querySelector(".news-layout"),
    status: document.querySelector("[data-catalog-status]"),
    featured: document.querySelector("[data-featured]"),
    featuredLink: document.querySelector("[data-featured-link]"),
    featuredImg: document.querySelector("[data-featured-img]"),
    featuredKicker: document.querySelector("[data-featured-kicker]"),
    featuredTitle: document.querySelector("[data-featured-title]"),
    featuredExcerpt: document.querySelector("[data-featured-excerpt]"),
    featuredMeta: document.querySelector("[data-featured-meta]"),
    latestList: document.querySelector("[data-latest-list]"),
    cardsGrid: document.querySelector("[data-cards-grid]"),
    pagination: document.querySelector("[data-pagination]"),
    search: document.querySelector("[data-search]"),
    sort: document.querySelector("[data-sort]"),
    chips: Array.from(document.querySelectorAll("[data-tag]")),
  };

  const PER_PAGE = 9;

  function parseUrlState() {
    const sp = new URLSearchParams(window.location.search);
    return {
      q: (sp.get("q") || "").trim(),
      tag: (sp.get("tag") || "Todas").trim(),
      sort: (sp.get("sort") || "new").trim(), // new | old | popular
      page: Math.max(1, parseInt(sp.get("page"), 10) || 1),
    };
  }

  function setUrlState(next) {
    const sp = new URLSearchParams(window.location.search);
    if (next.q) sp.set("q", next.q);
    else sp.delete("q");

    if (next.tag && next.tag !== "Todas") sp.set("tag", next.tag);
    else sp.delete("tag");

    if (next.sort && next.sort !== "new") sp.set("sort", next.sort);
    else sp.delete("sort");

    if (next.page && next.page !== 1) sp.set("page", String(next.page));
    else sp.delete("page");

    const url = `${window.location.pathname}?${sp.toString()}`.replace(/\?$/, "");
    history.replaceState(null, "", url);
  }

  function sortPosts(items, sortMode) {
    const arr = [...items];
    if (sortMode === "old") {
      arr.sort((a, b) => new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0));
    } else if (sortMode === "popular") {
      arr.sort((a, b) => (b.views7d || 0) - (a.views7d || 0));
    } else {
      arr.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
    }
    return arr;
  }

  function filterPosts(items, state) {
    let out = items.filter((p) => p.category === CATEGORY && !p._missing);

    if (state.tag && state.tag !== "Todas") {
      out = out.filter((p) => Array.isArray(p.tags) && p.tags.includes(state.tag));
    }

    if (state.q) {
      const q = state.q.toLowerCase();
      out = out.filter(
        (p) =>
          (p.title || "").toLowerCase().includes(q) ||
          (p.excerpt || "").toLowerCase().includes(q) ||
          (Array.isArray(p.tags) ? p.tags.join(" ").toLowerCase().includes(q) : false)
      );
    }
    return out;
  }

  function renderFeatured(post) {
    if (!post || !el.featured) return;

    const labelByCategory =
    CATEGORY === "analises" ? "Análise" :
    CATEGORY === "debates"  ? "Debate"  :
    "Notícia";

  const kind = post.type === "video" ? "Vídeo" : labelByCategory;

  const kicker = `${kind} • ${post.tags && post.tags[0] ? post.tags[0] : "Arquivo Vivo"}`;

    if (el.featuredLink) el.featuredLink.href = `post.html?slug=${encodeURIComponent(post.slug)}`;
    if (el.featuredImg) el.featuredImg.src = post.coverImage || DEFAULT_COVER;
    if (el.featuredKicker) el.featuredKicker.textContent = kicker;
    if (el.featuredTitle) el.featuredTitle.textContent = post.title || "";
    if (el.featuredExcerpt) el.featuredExcerpt.textContent = post.excerpt || "";

    if (el.featuredMeta) {
      const date = post.publishedAt ? formatDatePtShort(post.publishedAt) : "";
      const mins = post.readingMinutes || 4;
      el.featuredMeta.textContent = `${date ? `${date} • ` : ""}${mins} min`;
    }
  }

  function renderLatest(list) {
    if (!el.latestList) return;
    el.latestList.innerHTML = list
      .map((p) => {
        const tag = p.tags && p.tags[0] ? p.tags[0] : "Atualização";
        return `
          <li class="latest-item">
            <a href="post.html?slug=${encodeURIComponent(p.slug)}">
              <span class="latest-tag">${escapeHtml(tag)}</span>
              <span class="latest-text">${escapeHtml(p.title)}</span>
              <span class="latest-time">${escapeHtml(timeAgo(p.publishedAt))}</span>
            </a>
          </li>
        `.trim();
      })
      .join("");
  }

  function renderPagination(totalItems, state) {
    if (!el.pagination) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / PER_PAGE));
    const current = Math.min(state.page, totalPages);

    const mkBtn = (label, page, disabled = false, active = false) => {
      const cls = ["page-btn", active ? "is-active" : ""].filter(Boolean).join(" ");
      const ariaDisabled = disabled ? `aria-disabled="true"` : "";
      const href = disabled
        ? "#"
        : `?${new URLSearchParams({
            ...(state.q ? { q: state.q } : {}),
            ...(state.tag && state.tag !== "Todas" ? { tag: state.tag } : {}),
            ...(state.sort && state.sort !== "new" ? { sort: state.sort } : {}),
            ...(page !== 1 ? { page: String(page) } : {}),
          }).toString()}`;

      return `<a class="${cls}" href="${href}" data-page="${page}" ${ariaDisabled}>${label}</a>`;
    };

    let html = "";
    html += mkBtn("←", current - 1, current <= 1);
    const start = Math.max(1, current - 2);
    const end = Math.min(totalPages, current + 2);
    for (let p = start; p <= end; p++) html += mkBtn(String(p), p, false, p === current);
    html += mkBtn("→", current + 1, current >= totalPages);

    el.pagination.innerHTML = html;

    el.pagination.querySelectorAll("a[data-page]").forEach((a) => {
      a.addEventListener("click", (ev) => {
        const disabled = a.getAttribute("aria-disabled") === "true";
        if (disabled) {
          ev.preventDefault();
          return;
        }
        ev.preventDefault();
        const nextPage = parseInt(a.dataset.page, 10);
        const next = { ...state, page: nextPage };
        setUrlState(next);
        mainRender(next);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function setActiveChip(tag) {
    el.chips.forEach((btn) => btn.classList.toggle("is-active", (btn.dataset.tag || "") === tag));
  }

  let ALL = [];

  function mainRender(state) {
    if (el.search && document.activeElement !== el.search) el.search.value = state.q || "";
    if (el.sort) el.sort.value = state.sort || "new";
    setActiveChip(state.tag || "Todas");

    const filtered = filterPosts(ALL, state);
    const sorted = sortPosts(filtered, state.sort);
    el.layout.hidden = sorted.length === 0;
    el.status.textContent = sorted.length ? "" : "Nenhuma publicação encontrada.";

    const featured = sorted[0];
    const latest = sorted.slice(1, 6);

    const remaining = sorted.slice(6);
    const totalItems = remaining.length;

    const totalPages = Math.max(1, Math.ceil(totalItems / PER_PAGE));
    const page = Math.min(state.page, totalPages);
    const start = (page - 1) * PER_PAGE;
    const pageItems = remaining.slice(start, start + PER_PAGE);

    renderFeatured(featured);
    renderLatest(latest);
    renderPostCards(el.cardsGrid, pageItems);
    if (totalPages > 1) renderPagination(totalItems, { ...state, page });
    else el.pagination.replaceChildren();
  }

  function bindUi() {
    let t = null;

    el.search?.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const state = parseUrlState();
        const next = { ...state, q: (el.search.value || "").trim(), page: 1 };
        setUrlState(next);
        mainRender(next);
      }, 180);
    });

    el.sort?.addEventListener("change", () => {
      const state = parseUrlState();
      const next = { ...state, sort: el.sort.value, page: 1 };
      setUrlState(next);
      mainRender(next);
    });

    el.chips.forEach((btn) => {
      btn.addEventListener("click", () => {
        const state = parseUrlState();
        const tag = btn.dataset.tag || "Todas";
        const next = { ...state, tag, page: 1 };
        setUrlState(next);
        mainRender(next);
      });
    });
  }

  (async () => {
    bindUi();
    ALL = await loadCompiledPosts();
    mainRender(parseUrlState());
  })().catch((err) => {
    console.error(err);
    el.layout.hidden = true;
    el.status.textContent = "O catálogo está indisponível no momento.";
  });
})();

/* =========================
 * Post: render + prev/next + share + author link
 * ========================= */
(function initPostPage() {
  const page = document.body?.dataset?.page;
  if (page !== "post") return;

  const el = {
    title: document.querySelector("[data-post-title]"),
    excerpt: document.querySelector("[data-post-excerpt]"),
    meta: document.querySelector("[data-post-meta]"),
    kicker: document.querySelector("[data-post-kicker]"),
    content: document.querySelector("[data-post-content]"),

    prevLink: document.querySelector("[data-post-prev]"),
    prevTitle: document.querySelector("[data-post-prev-title]"),
    nextLink: document.querySelector("[data-post-next]"),
    nextTitle: document.querySelector("[data-post-next-title]"),

    shareBars: Array.from(document.querySelectorAll("[data-share-bar]")),
  };

  function disableLink(a, titleEl, label) {
    if (!a) return;
    a.classList.add("is-disabled");
    a.setAttribute("aria-disabled", "true");
    a.href = "#";
    a.addEventListener("click", (e) => e.preventDefault());
    if (titleEl) titleEl.textContent = label;
  }

  (async () => {
    const slug = getQueryParam("slug");
    if (!slug) throw new Error("Slug ausente. Abra como post.html?slug=...");

    const catalog = loadCompiledPosts().catch(() => []);
    const [post, authors] = await Promise.all([loadPost(slug, catalog), loadAuthors()]);
    if (!post || post._missing) throw new Error("Publicação indisponível");

    if (el.title) el.title.textContent = post.title || "";
    if (el.excerpt) el.excerpt.textContent = post.excerpt || "";

    if (el.kicker) {
      const tag = Array.isArray(post.tags) && post.tags[0] ? post.tags[0] : "Arquivo vivo";
      el.kicker.textContent = `${normalizedCategoryLabel(post.category)} • ${tag}`;
    }

    if (el.meta) {
      const date = post.publishedAt ? formatDatePtLong(post.publishedAt) : "";
      const mins = post.readingMinutes || 4;

      const parts = [];
      if (date) parts.push(escapeHtml(date));
      parts.push(`${mins} min`);

      const author = resolveAuthor(post, authors);
      const authorHtml = post.authorAccountId
        ? `<a class="post-author-link" href="/autor.html?id=${encodeURIComponent(post.authorAccountId)}">${escapeHtml(author?.name || "Ver autor")}</a>`
        : author
        ? author.slug
          ? `<a class="post-author-link" href="/autor.html?slug=${encodeURIComponent(author.slug)}">${escapeHtml(
              author.name
            )}</a>`
          : `<span class="post-author-link">${escapeHtml(author.name)}</span>`
        : "";

      el.meta.innerHTML = `
        ${parts.join(" • ")}
        ${authorHtml ? `<span aria-hidden="true"> • </span>${authorHtml}` : ""}
      `.trim();
    }

    document.title = `${post.title || "Post"} — Imperivm Bitcoin`;

    const html = post.contentHtml || "<p><em>Conteúdo ainda não disponível.</em></p>";
    if (el.content) el.content.innerHTML = html;

    // links externos no conteúdo
    if (el.content) {
      el.content.querySelectorAll("a").forEach((a) => {
        const href = a.getAttribute("href") || "";
        if (/^https?:\/\//i.test(href)) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        }
      });
    }

    // Share topo + (fallback cria o de baixo fora do markdown)
    ensureBottomShareBar();
    el.shareBars = Array.from(document.querySelectorAll("[data-share-bar]"));
    const shareUrl = new URL(location.href);
    shareUrl.hash = "";
    renderShareBars(el.shareBars, {
      title: post.title || "Imperivm Bitcoin",
      url: shareUrl.href,
    });
    initTrackedSharing(post, el.shareBars);

    // Prev/Next
    const { prev, next } = computePrevNext((await catalog).filter(item => !item._missing), slug);

    if (prev && el.prevLink) {
      el.prevLink.classList.remove("is-disabled");
      el.prevLink.removeAttribute("aria-disabled");
      el.prevLink.href = `post.html?slug=${encodeURIComponent(prev.slug)}`;
      if (el.prevTitle) el.prevTitle.textContent = prev.title || "";
    } else {
      disableLink(el.prevLink, el.prevTitle, "Sem anterior");
    }

    if (next && el.nextLink) {
      el.nextLink.classList.remove("is-disabled");
      el.nextLink.removeAttribute("aria-disabled");
      el.nextLink.href = `post.html?slug=${encodeURIComponent(next.slug)}`;
      if (el.nextTitle) el.nextTitle.textContent = next.title || "";
    } else {
      disableLink(el.nextLink, el.nextTitle, "Sem próximo");
    }
  })().catch((err) => {
    console.error(err);
    if (el.title) el.title.textContent = "Post indisponível";
    document.querySelectorAll(".post-actions").forEach(element => { element.hidden = true; });
    if (el.content) {
      el.content.innerHTML = `
        <p>Esta publicação não está disponível no momento.</p>
        <p><a href="noticias.html">Voltar para Notícias</a></p>
      `.trim();
    }
  });
})();

/* =========================
 * Autor (MVP): autor.html?slug=...
 * Requisitos de markup (mínimo):
 * - body data-page="autor"
 * - [data-author-name], [data-author-role], [data-author-bio]
 * - [data-author-avatar] (img) opcional
 * - [data-author-x], [data-author-tg], [data-author-site] (links individuais)
 * - [data-author-count] opcional
 * - [data-author-posts] container (cards)
 * ========================= */
(function initAutorPage() {
  const page = document.body?.dataset?.page;
  if (page !== "autor") return;

  const el = {
    name: document.querySelector("[data-author-name]"),
    role: document.querySelector("[data-author-role]"),
    bio: document.querySelector("[data-author-bio]"),
    avatar: document.querySelector("[data-author-avatar]"),

    // links individuais (como no seu HTML)
    linkX: document.querySelector("[data-author-x]"),
    linkTg: document.querySelector("[data-author-tg]"),
    linkSite: document.querySelector("[data-author-site]"),

    count: document.querySelector("[data-author-count]"),
    posts: document.querySelector("[data-author-posts]"),
    shares: document.querySelector("[data-author-shares]"),
  };

  function pickXHandle(links) {
    // Preferências (se você quiser guardar isso no JSON no futuro):
    // links.xHandle / links.handle / links.username
    const h = (links?.xHandle || links?.handle || links?.username || "").toString().trim();
    if (h) return h.replace(/^@/, "");

    const xUrl = (links?.x || "").toString().trim();
    if (!xUrl) return "";
    // tenta extrair da URL
    const m = xUrl.match(/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})/i);
    if (!m) return "";
    const handle = (m[1] || "").trim();
    if (!handle) return "";
    if (/SEU_USUARIO/i.test(handle)) return "";
    return handle;
  }

  function renderAuthorLinks(linksObj) {
    const links = linksObj && typeof linksObj === "object" ? linksObj : {};

    const setLink = (elLink, href, label) => {
      if (!elLink) return;
      const has = !!(href && String(href).trim() && String(href).trim() !== "#");
      if (has) {
        elLink.hidden = false;
        elLink.href = String(href).trim();
        if (label) elLink.textContent = label;
      } else {
        elLink.hidden = true;
        elLink.removeAttribute("href");
      }
    };

    // X (opcional: troca X por @handle quando der)
    const handle = pickXHandle(links);
    setLink(el.linkX, links.x, handle ? `@${handle}` : "X");

    // Telegram / Site (mantém rótulos do HTML se existirem)
    setLink(el.linkTg, links.telegram);
    setLink(el.linkSite, links.site);
  }

  (async () => {
    const id = getQueryParam("id");
    if (id) {
      const response = await fetch(`/api/perfis/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(4000) });
      if (!response.ok) throw new Error("Perfil indisponível");
      const { profile, posts, shares, totalViews } = await response.json();
      el.name.textContent = profile.name;
      el.role.textContent = `@${profile.username}`;
      el.bio.textContent = profile.bio;
      if (profile.avatar) el.avatar.src = profile.avatar;
      renderAuthorLinks();
      renderPostCards(el.posts, posts.map(({ post, views }) => ({ ...post, profileViews: views })));
      el.count.textContent = totalViews == null
        ? `${posts.length} publicações · visualizações indisponíveis`
        : `${posts.length} publicações · ${totalViews} visualizações`;
      el.shares.hidden = false;
      const list = el.shares.querySelector("ul");
      if (!shares?.length) {
        const item = document.createElement("li");
        item.textContent = shares ? "Nenhum compartilhamento." : "Compartilhamentos indisponíveis.";
        list.append(item);
      }
      if (shares?.length) {
        const catalog = await loadCompiledPosts().catch(() => []);
        const titles = new Map(catalog.map(post => [post.slug, post.title]));
        for (const share of shares) {
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = `post.html?${new URLSearchParams({ slug: share.slug, scar: share.id })}`;
          link.textContent = titles.get(share.slug) || share.slug;
          item.append(link);
          list.append(item);
        }
      }
      document.title = `${profile.name} — Imperivm Bitcoin`;
      return;
    }
    const slug = getQueryParam("slug");
    if (!slug) throw new Error("Autor sem slug. Abra como autor.html?slug=...");

    const [authors, posts] = await Promise.all([loadAuthors(), loadCompiledPosts()]);

    const author = authors.find((a) => a && a.slug === slug);
    if (!author) throw new Error(`Autor não encontrado: ${slug}`);

    if (el.name) el.name.textContent = author.name || "Autor";
    if (el.role) el.role.textContent = author.role || "";
    if (el.bio) el.bio.textContent = author.bio || "";
    if (el.avatar && author.avatar) el.avatar.src = author.avatar;

    renderAuthorLinks(author.links);

    // posts do autor (pelo authorId)
    const list = posts
      .filter((p) => {
        const aid = (p.authorId || p.author || "").toString().trim();
        return !p._missing && (aid === author.id || aid === (author.slug || author.id) || aid === (author.name || ""));
      })
      .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

    renderPostCards(el.posts, list);
    if (el.count) {
      const n = list.length;
      el.count.textContent = n === 1 ? "1 publicação" : `${n} publicações`;
    }

    document.title = `${author.name || "Autor"} — Imperivm Bitcoin`;
  })().catch((err) => {
    console.error(err);
    if (el.name) el.name.textContent = "Autor indisponível";
    if (el.bio) el.bio.textContent = "Não foi possível carregar este autor.";
    if (el.posts) el.posts.innerHTML = "";
    if (el.count) el.count.textContent = "";
    // se links estavam com # no HTML, esconde para não ficar feio
    if (el.linkX) el.linkX.hidden = true;
    if (el.linkTg) el.linkTg.hidden = true;
    if (el.linkSite) el.linkSite.hidden = true;
  });
})();
