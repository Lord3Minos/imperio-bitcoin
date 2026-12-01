import { localRadioProvider } from "./radio-provider.js";
import { createRadio } from "./radio-state.js";

export function mountRadio(panel) {
  const find = name => panel.querySelector(`[data-radio-${name}]`);
  const audio = find("audio");
  const stationControl = find("station");
  const previous = find("prev");
  const next = find("next");
  const toggle = find("toggle");
  const description = find("station-description");
  const title = find("track");
  const credit = find("sub");
  const status = find("status");
  const volume = find("volume");
  const seek = find("seek");
  const time = find("time");
  const shuffle = find("shuffle");
  const beacon = find("beacon");
  const playbackLabel = find("playback-label");
  const credits = panel.querySelector("ul[data-radio-credits]");
  const summary = panel.querySelector(".radio-summary");
  const expand = panel.querySelector('[data-radio-show="expanded"]');
  const collapse = panel.querySelector('.radio-mode[data-radio-show="compact"]');
  let renderedStations;
  let renderedStation;
  let renderedTrack;
  let mode = "minimized";

  function durationLabel(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  function link(text, href) {
    const item = document.createElement("a");
    item.href = href;
    item.textContent = text;
    return item;
  }

  function showCredits(station) {
    credits.replaceChildren();
    for (const item of station.tracks) {
      const row = document.createElement("li");
      row.append(`${item.title} · ${item.attribution || item.performer || item.artist || ""}`);
      if (item.sourceUrl) row.append(" · ", link("Gravação original", item.sourceUrl));
      if (item.licenseUrl) row.append(" · ", link(item.license, item.licenseUrl));
      if (item.localFormat) row.append(` · ${item.localFormat}`);
      credits.append(row);
    }
  }

  function render(state) {
    if (renderedStations !== state.stations) {
      stationControl.replaceChildren(...state.stations.map(item => new Option(item.name, item.id)));
      stationControl.disabled = !state.stations.length;
      renderedStations = state.stations;
    }
    if (state.station && renderedStation !== state.station) {
      stationControl.value = state.station.id;
      description.textContent = state.station.description || "";
      showCredits(state.station);
      renderedStation = state.station;
    }
    if (renderedTrack !== state.track) {
      title.textContent = state.track?.title || "Escolha uma estação";
      credit.textContent = [...new Set([state.track?.composer, state.track?.performer || state.track?.artist].filter(Boolean))].join(" · ");
      renderedTrack = state.track;
    }
    const label = state.playing ? "Pausar" : state.loading ? "Aguarde…" : !state.stations.length && state.message ? "Tentar novamente" : "Tocar";
    if (toggle.textContent !== label) toggle.textContent = label;
    toggle.disabled = state.loading || (Boolean(state.station) && !state.track);
    previous.disabled = next.disabled = !state.track;
    beacon.dataset.playing = String(state.playing);
    playbackLabel.textContent = state.playing ? "Em reprodução" : "Em pausa";
    if (status.textContent !== state.message) status.textContent = state.message;
    volume.value = state.volume;
    shuffle.checked = state.shuffle;
    seek.disabled = !state.duration;
    seek.max = state.duration;
    seek.value = state.position;
    time.textContent = durationLabel(state.position);
    seek.setAttribute("aria-valuetext", `${time.textContent} de ${durationLabel(state.duration)}`);
  }

  const radio = createRadio(audio, localRadioProvider, render);

  function setMode(value) {
    mode = value;
    panel.dataset.radioMode = mode;
    if (mode === "minimized") {
      summary.focus();
      return;
    }
    (mode === "expanded" ? collapse : expand).focus();
    radio.load();
  }

  panel.addEventListener("click", event => {
    const control = event.target.closest("[data-radio-show]");
    if (control) setMode(control.dataset.radioShow);
  });
  document.addEventListener("click", event => {
    if (!event.target.closest?.("[data-radio-open]")) return;
    if (mode === "minimized") setMode("compact");
    else (mode === "expanded" ? collapse : expand).focus();
  });
  panel.addEventListener("keydown", event => {
    if (event.key !== "Escape" || mode === "minimized") return;
    event.preventDefault();
    setMode(mode === "expanded" ? "compact" : "minimized");
  });
  toggle.addEventListener("click", radio.toggle);
  previous.addEventListener("click", () => radio.step(-1));
  next.addEventListener("click", () => radio.step(1));
  stationControl.addEventListener("change", () => radio.station(stationControl.value));
  seek.addEventListener("input", () => radio.seek(Number(seek.value)));
  volume.addEventListener("input", () => radio.volume(Number(volume.value)));
  shuffle.addEventListener("change", () => radio.shuffle(shuffle.checked));

  render(radio.snapshot());
  panel.hidden = false;
  document.documentElement.dataset.radioReady = "";
  const observer = new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty("--radio-dock-space", `${entry.target.offsetHeight + 24}px`);
  });
  observer.observe(panel);
  radio.restore();
}
