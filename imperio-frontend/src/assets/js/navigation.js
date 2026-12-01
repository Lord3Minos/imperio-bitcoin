const headMetadata = "meta[name='description'], meta[property^='og:'], meta[name^='twitter:']";

export function startNavigation(pages, mountPage) {
  const directory = new URL(".", location.href);
  const destinations = new Set(pages.map(page => new URL(page + ".html", directory).pathname));
  const home = directory.pathname;
  const stateKey = "imperivmEntry";
  const positions = new Map();
  const status = document.querySelector("[data-route-status]");
  let route = document.querySelector("[data-route]");
  let activeResource = resource(new URL(location.href));
  let view = new AbortController();
  let request;
  let serial = 0;
  const prefix = Date.now().toString(36);
  let activeEntry = entryId();

  history.scrollRestoration = "manual";

  function resource(url) {
    return url.pathname + url.search;
  }

  function accepts(url) {
    return url.protocol === directory.protocol && url.origin === directory.origin
      && (url.pathname === home || destinations.has(url.pathname));
  }

  function entryId() {
    if (typeof history.state?.[stateKey] === "string") return history.state[stateKey];
    const id = prefix + "-" + ++serial;
    history.replaceState({ ...history.state, [stateKey]: id }, "");
    return id;
  }

  function position() {
    return { left: scrollX, top: scrollY };
  }

  function anchor(hash) {
    if (!hash) return null;
    try {
      return document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch {
      return null;
    }
  }

  function reveal(url, restore, main) {
    if (restore) scrollTo({ ...restore, behavior: "instant" });
    else {
      const target = anchor(url.hash);
      if (target?.getClientRects().length) target.scrollIntoView({ behavior: "instant" });
      else if (main) scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }

  async function mount(signal) {
    try {
      await mountPage(route, signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      status.textContent = "Parte da página não pôde ser inicializada. Recarregue para tentar novamente.";
    }
  }

  function abortRequest() {
    request?.abort();
    request = null;
    status.textContent = "";
  }

  async function navigate(url, traversal = false) {
    abortRequest();
    const controller = new AbortController();
    request = controller;
    status.textContent = "Carregando página…";
    try {
      const response = await fetch(resource(url), {
        headers: { Accept: "text/html" },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html") || response.redirected) {
        throw new Error("Resposta incompatível com navegação interna.");
      }
      const parsed = new DOMParser().parseFromString(await response.text(), "text/html");
      controller.signal.throwIfAborted();
      const incoming = parsed.querySelector("body > [data-route]");
      const expected = url.pathname === home ? "index.html" : url.pathname.split("/").at(-1);
      if (incoming?.dataset.route !== expected) throw new Error("Página sem componente de navegação.");

      positions.set(activeEntry, position());
      if (!traversal) history.pushState({ [stateKey]: prefix + "-" + ++serial }, "", url);
      view.abort();
      view = new AbortController();
      const signal = view.signal;
      activeEntry = entryId();
      activeResource = resource(url);
      const restore = traversal ? positions.get(activeEntry) : null;
      document.documentElement.lang = parsed.documentElement.lang;
      document.title = parsed.title;
      document.head.querySelectorAll(headMetadata).forEach(node => node.remove());
      document.head.append(...parsed.head.querySelectorAll(headMetadata));
      if (parsed.body.hasAttribute("data-page")) document.body.dataset.page = parsed.body.dataset.page;
      else delete document.body.dataset.page;
      route.replaceWith(incoming);
      route = incoming;
      const main = route.querySelector("main");
      main.focus({ preventScroll: true });
      reveal(url, restore, main);
      const firstPosition = position();
      const loadedEntry = activeEntry;
      status.textContent = "";
      await mount(signal);
      if (!signal.aborted && loadedEntry === activeEntry && (restore || url.hash)
          && scrollY === firstPosition.top && scrollX === firstPosition.left) reveal(url, restore);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (traversal) location.reload();
      else location.assign(url.href);
    } finally {
      if (request === controller) request = null;
    }
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]");
    if (!link || !route.contains(link) || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
    const url = new URL(link.href, location.href);
    if (!accepts(url)) return;
    event.preventDefault();
    if (resource(url) === activeResource && url.hash) {
      abortRequest();
      if (url.href !== location.href) {
        positions.set(activeEntry, position());
        history.pushState({ [stateKey]: prefix + "-" + ++serial }, "", url);
        activeEntry = entryId();
      }
      anchor(url.hash)?.focus({ preventScroll: true });
      reveal(url);
      route.dispatchEvent(new Event("imperivm:fragment"));
      return;
    }
    if (url.href === location.href) {
      abortRequest();
      reveal(url, null, route.querySelector("main"));
      return;
    }
    navigate(url);
  });

  document.addEventListener("submit", event => {
    const form = event.target;
    if (event.defaultPrevented || !route.contains(form) || !form.matches("[data-route-search]")) return;
    const url = new URL(form.action);
    if (!accepts(url)) return;
    event.preventDefault();
    url.search = new URLSearchParams(new FormData(form));
    navigate(url);
  });

  window.addEventListener("popstate", () => {
    const url = new URL(location.href);
    if (resource(url) !== activeResource) {
      navigate(url, true);
      return;
    }
    abortRequest();
    positions.set(activeEntry, position());
    activeEntry = entryId();
    reveal(url, positions.get(activeEntry));
    route.dispatchEvent(new Event("imperivm:fragment"));
  });

  document.addEventListener("imperivm:query", () => { activeResource = resource(new URL(location.href)); });
  const initial = new URL(location.href);
  const initialSignal = view.signal;
  mount(initialSignal).then(() => {
    if (!initialSignal.aborted && initial.href === location.href) reveal(initial);
  });
}
