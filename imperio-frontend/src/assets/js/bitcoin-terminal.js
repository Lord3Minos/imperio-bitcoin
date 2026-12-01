const requestedAt = new Map();
const loadErrors = new Set();

export function mountBitcoinTerminal(root, signal) {
  const panel = root.querySelector("[data-network-panel]");
  if (!panel) return;

  const wide = matchMedia("(min-width: 48rem)");
  const updateLayout = () => { panel.open = wide.matches; };
  updateLayout();
  wide.addEventListener("change", updateLayout, { signal });

  const status = panel.querySelector("[data-network-status]");
  const source = panel.querySelector("[data-network-source]");
  const fields = Object.fromEntries([...panel.querySelectorAll("[data-metric]")].map(node =>
    [node.dataset.metric, node]
  ));
  const provider = "https://mempool.space";
  const currency = code => new Intl.NumberFormat("pt-BR", { style: "currency", currency: code, maximumFractionDigits: 0 });
  const integer = new Intl.NumberFormat("pt-BR");
  const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const timestamp = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const dollars = currency("USD");
  const reais = currency("BRL");
  const positive = value => typeof value === "number" && Number.isFinite(value) && value > 0;
  const money = (format, value) => positive(value) ? format.format(value) : null;
  const rate = value => positive(value) ? `${decimal.format(value)} sat/vB` : null;
  const halvingInterval = 210000;
  const lookup = {
    price: {
      url: "/api/v1/prices", interval: 60000, fields: ["usd", "brl"],
      decode: async response => {
        const price = await response.json();
        return [money(dollars, price.USD), money(reais, price.BRL)];
      },
    },
    fees: {
      url: "/api/v1/fees/recommended", interval: 30000, fields: ["economy", "normal", "priority"],
      decode: async response => {
        const fees = await response.json();
        return [rate(fees.economyFee), rate(fees.halfHourFee), rate(fees.fastestFee)];
      },
    },
    height: {
      url: "/api/blocks/tip/height", interval: 60000, fields: ["height", "halving", "cycle"],
      decode: async response => {
        const raw = (await response.text()).trim();
        if (!/^\d+$/.test(raw)) throw new Error("Altura inválida.");
        const height = Number(raw);
        if (!Number.isSafeInteger(height) || height < 1) throw new Error("Altura inválida.");
        const next = (Math.floor(height / halvingInterval) + 1) * halvingInterval;
        return [integer.format(height), `Bloco ${integer.format(next)}`,
          `${decimal.format((height % halvingInterval) / halvingInterval * 100)}%`];
      },
    },
    mining: {
      url: "/api/v1/mining/hashrate/1w", interval: 900000, fields: ["hashrate", "difficulty"],
      decode: async response => {
        const stats = await response.json();
        return [positive(stats.currentHashrate) ? `${decimal.format(stats.currentHashrate / 1e18)} EH/s` : null,
          positive(stats.currentDifficulty) ? `${decimal.format(stats.currentDifficulty / 1e12)} T` : null];
      },
    },
  };
  const cacheKey = "imperivm.utxo.terminal.v1";
  const groups = Object.entries(lookup);
  const values = new Map();
  let refreshing = false;

  try {
    const stored = JSON.parse(localStorage.getItem(cacheKey));
    for (const [key, config] of groups) {
      const entry = stored?.[key];
      if (Number.isFinite(entry?.checkedAt) && entry.checkedAt <= Date.now()
          && Array.isArray(entry.values) && entry.values.length === config.fields.length
          && entry.values.every(value => value === null || typeof value === "string")) values.set(key, entry);
    }
  } catch {
    // O cache é opcional.
  }

  function paint() {
    const time = Date.now();
    let available = 0;
    let stale = false;
    const lastChecks = [];
    for (const [key, config] of groups) {
      const entry = values.get(key);
      const age = entry ? time - entry.checkedAt : Infinity;
      const usable = age <= Math.max(config.interval * 8, 900000);
      const groupHasValue = usable && entry.values.some(value => value !== null);
      if (groupHasValue) {
        lastChecks.push(entry.checkedAt);
        stale ||= loadErrors.has(key) || age > config.interval * 2;
      }
      config.fields.forEach((field, index) => {
        const data = usable ? entry.values[index] : null;
        if (!fields[field]) return;
        fields[field].textContent = data ?? "—";
        fields[field].ariaLabel = data ? null : "Indisponível";
        if (data) available += 1;
      });
    }
    const total = Object.keys(fields).length;
    const label = !available ? (refreshing ? "Consultando dados…" : "Dados indisponíveis")
      : stale ? "Dados em cache" : available < total ? "Dados parciais" : "Dados da rede";
    if (status.textContent !== label) status.textContent = label;
    const brl = values.get("price")?.values;
    const currencyHint = brl?.[0] && !brl[1] && fields.usd?.textContent !== "—" ? " BTC/BRL sem cotação na fonte." : "";
    source.textContent = lastChecks.length
      ? `Dados consultados a partir de ${timestamp.format(Math.min(...lastChecks))}.${currencyHint}`
      : loadErrors.size && !refreshing ? "A fonte não respondeu com dados disponíveis." : "Aguardando dados da rede.";
  }

  async function fetchGroup([key, config]) {
    requestedAt.set(key, Date.now() + config.interval);
    try {
      const response = await fetch(provider + config.url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (response.status === 429) {
        const seconds = Number(response.headers.get("Retry-After"));
        requestedAt.set(key, Date.now() + Math.max(120000, Number.isFinite(seconds) ? seconds * 1000 : 0));
      }
      if (!response.ok) throw new Error("O provedor está indisponível.");
      const decoded = await config.decode(response);
      if (signal.aborted) return;
      if (!decoded.some(value => value !== null)) throw new Error("Sem indicadores disponíveis.");
      values.set(key, { values: decoded, checkedAt: Date.now() });
      loadErrors.delete(key);
    } catch {
      if (signal.aborted) {
        requestedAt.set(key, Date.now() + 1000);
        return;
      }
      loadErrors.add(key);
    }
    paint();
  }

  async function refresh() {
    if (signal.aborted || refreshing || document.hidden || !panel.open) return;
    const pending = groups.filter(([key, config]) => {
      const now = Date.now();
      return now >= (requestedAt.get(key) ?? 0) && now - (values.get(key)?.checkedAt ?? 0) >= config.interval;
    });
    if (!pending.length) return;
    refreshing = true;
    paint();
    await Promise.all(pending.map(fetchGroup));
    if (signal.aborted) return;
    refreshing = false;
    try {
      localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries(values)));
    } catch {
      // Ainda é possível consultar sem gravar uma cópia.
    }
    paint();
  }

  panel.addEventListener("toggle", refresh);
  document.addEventListener("visibilitychange", refresh, { signal });
  const timer = setInterval(refresh, 5000);
  signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  paint();
  refresh();
}
