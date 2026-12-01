const sizeKey = "imperivm.reading.size";

function buildIndex(index, content) {
  const headings = [...content.querySelectorAll("h2, h3")].filter(heading => heading.textContent.trim());
  if (headings.length < 2) return;
  const list = index.querySelector("ul");
  for (const heading of headings) {
    if (!heading.id) {
      const slug = heading.textContent.toLocaleLowerCase("pt-BR").normalize("NFD")
        .replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const base = "leitura-" + (slug || "secao");
      let id = base;
      let suffix = 1;
      while (document.getElementById(id)) id = base + "-" + ++suffix;
      heading.id = id;
    }
    const item = document.createElement("li");
    item.dataset.level = heading.tagName.slice(1);
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    item.append(link);
    list.append(item);
  }
  index.hidden = false;
}

export function mountReadingTools(root, content, signal) {
  const tools = root.querySelector("[data-reading-tools]");
  const size = tools.querySelector("[data-reading-size]");
  const progress = root.querySelector("[data-reading-progress]");
  buildIndex(tools.querySelector("[data-reading-index]"), content);
  for (const heading of content.querySelectorAll("h2[id], h3[id]")) heading.tabIndex = -1;

  try {
    const saved = localStorage.getItem(sizeKey);
    if ([...size.options].some(option => option.value === saved)) size.value = saved;
  } catch {
    // O tamanho escolhido continua disponível nesta leitura.
  }
  content.dataset.readingSize = size.value;
  size.addEventListener("change", () => {
    content.dataset.readingSize = size.value;
    try { localStorage.setItem(sizeKey, size.value); } catch { /* preferência opcional */ }
  });
  tools.hidden = false;
  progress.hidden = false;

  let frame;
  function update() {
    frame = undefined;
    const bounds = content.getBoundingClientRect();
    const radio = document.querySelector("[data-radio]");
    const obstruction = radio.dataset.radioMode === "minimized" ? 0 : radio.getBoundingClientRect().height + 12;
    const percent = 100 * (innerHeight - obstruction - bounds.top) / Math.max(1, bounds.height);
    progress.value = Math.max(0, Math.min(100, Math.round(percent)));
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(update);
  }
  window.addEventListener("scroll", schedule, { passive: true, signal });
  window.addEventListener("resize", schedule, { signal });
  const observer = new ResizeObserver(schedule);
  observer.observe(content);
  observer.observe(root);
  observer.observe(document.querySelector("[data-radio]"));
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  }, { once: true });
  schedule();
}
