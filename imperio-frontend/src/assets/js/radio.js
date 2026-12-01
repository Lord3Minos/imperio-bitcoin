(() => {
  const panel = document.querySelector("[data-radio-bar]");
  if (!panel) return;

  const find = name => panel.querySelector(`[data-radio-${name}]`);
  const opener = document.querySelector("[data-radio-open]");
  const audio = document.querySelector("[data-radio-audio]");
  const stationControl = find("station");
  const description = find("station-description");
  const trackTitle = find("track");
  const trackCredit = find("sub");
  const status = find("status");
  const previous = find("prev");
  const playButton = find("toggle");
  const next = find("next");
  const volume = find("volume");
  const seek = find("seek");
  const shuffle = find("shuffle");
  const time = find("time");
  const credits = find("credits");
  const key = "imperivm_radio_state_v1";
  let stations = [];
  let station;
  let trackIndex = 0;
  let pending = false;
  let resumeTime = 0;
  let lastSaved = 0;
  let trackRevision = 0;
  let preferences = {};

  try {
    preferences = JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    // A rádio também funciona com preferências só nesta página.
  }

  function save() {
    const track = station?.tracks[trackIndex];
    try {
      localStorage.setItem(key, JSON.stringify({
        station: station?.id ?? preferences.station,
        track: track?.id ?? preferences.track,
        position: track ? (audio.readyState ? audio.currentTime : resumeTime) : preferences.position,
        volume: Number(volume.value),
        shuffle: shuffle.checked,
      }));
    } catch {
      // Armazenamento bloqueado.
    }
  }

  if (Number.isFinite(preferences.volume)) volume.value = String(Math.max(0, Math.min(1, preferences.volume)));
  audio.volume = Number(volume.value);
  shuffle.checked = preferences.shuffle === true;

  function durationLabel(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  function showPosition() {
    const duration = audio.duration;
    seek.disabled = !Number.isFinite(duration) || duration <= 0;
    seek.max = seek.disabled ? "0" : String(duration);
    seek.value = String(audio.currentTime || 0);
    time.textContent = durationLabel(audio.currentTime || 0);
    seek.setAttribute("aria-valuetext", `${time.textContent} de ${durationLabel(seek.disabled ? 0 : duration)}`);
  }

  function link(text, href) {
    const item = document.createElement("a");
    item.href = href;
    item.textContent = text;
    return item;
  }

  function showCredits() {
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

  function applyTrack(index, position = 0) {
    trackRevision += 1;
    audio.pause();
    updatePlaybackLabel();
    trackIndex = index;
    const track = station.tracks[trackIndex];
    [playButton, previous, next].forEach(button => { button.disabled = !track; });
    seek.disabled = true;
    description.textContent = station.description || "";
    if (!track) {
      audio.removeAttribute("src");
      audio.load();
      trackTitle.textContent = "Estação sem faixas";
      trackCredit.textContent = "";
      status.textContent = "Nenhuma faixa está disponível nesta estação.";
      return;
    }
    trackTitle.textContent = track.title;
    trackCredit.textContent = [...new Set([track.composer, track.performer || track.artist].filter(Boolean))].join(" · ");
    audio.src = track.audioUrl || track.src;
    resumeTime = Math.max(0, Number(position) || 0);
    time.textContent = durationLabel(resumeTime);
    seek.value = "0";
    status.textContent = "";
  }

  function chooseStation(id, savedTrack, position) {
    station = stations.find(item => item.id === id) || stations[0];
    if (!station) return;
    stationControl.value = station.id;
    const savedIndex = station.tracks.findIndex(item => item.id === savedTrack);
    applyTrack(Math.max(0, savedIndex), savedIndex >= 0 ? position : 0);
    showCredits();
  }

  async function loadStations() {
    if (pending || stations.length) return;
    pending = true;
    status.textContent = "Carregando estações…";
    try {
      const response = await fetch("/content/radio.json", { signal: AbortSignal.timeout(4500) });
      if (!response.ok) throw new Error("Catálogo indisponível.");
      const data = await response.json();
      const list = Array.isArray(data.stations) ? data.stations
        : [{ id: "classica", name: "Classica", tracks: data.tracks }];
      stations = list.filter(item => item?.id && item.name && Array.isArray(item.tracks)).map(item => ({
        ...item, tracks: item.tracks.filter(track => track?.title && (track.audioUrl || track.src)),
      }));
      if (!stations.length) throw new Error("Nenhuma estação cadastrada.");
      stationControl.replaceChildren(...stations.map(item => new Option(item.name, item.id)));
      stationControl.disabled = false;
      chooseStation(preferences.station, preferences.track, preferences.position);
    } catch {
      status.textContent = "Estações indisponíveis. Reabra o player para tentar novamente.";
    } finally {
      pending = false;
    }
  }

  function updatePlaybackLabel() {
    playButton.textContent = audio.paused ? "Tocar" : "Pausar";
  }

  async function play() {
    const revision = trackRevision;
    try {
      await audio.play();
      if (revision === trackRevision && !panel.hidden) status.textContent = "";
    } catch (error) {
      if (revision === trackRevision && error.name !== "AbortError" && !panel.hidden) {
        status.textContent = "Não foi possível reproduzir a faixa. Tente novamente.";
      }
    }
  }

  async function step(direction, keepPlaying = !audio.paused) {
    const length = station?.tracks.length || 0;
    if (!length) return;
    const offset = shuffle.checked && length > 1 ? 1 + Math.floor(Math.random() * (length - 1)) : direction;
    applyTrack((trackIndex + offset + length) % length);
    save();
    if (keepPlaying) await play();
  }

  opener.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    opener.setAttribute("aria-expanded", String(!panel.hidden));
    if (panel.hidden) {
      audio.pause();
      save();
    } else {
      loadStations();
    }
  });
  panel.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    opener.click();
    opener.focus();
  });
  stationControl.addEventListener("change", () => { chooseStation(stationControl.value); save(); });
  playButton.addEventListener("click", () => { if (audio.paused) play(); else audio.pause(); });
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  volume.addEventListener("input", () => { audio.volume = Number(volume.value); save(); });
  shuffle.addEventListener("change", save);
  seek.addEventListener("input", () => { audio.currentTime = Number(seek.value); save(); });
  audio.addEventListener("loadedmetadata", () => {
    if (resumeTime > 0 && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(resumeTime, Math.max(0, audio.duration - .25));
    }
    resumeTime = 0;
    showPosition();
  });
  audio.addEventListener("play", updatePlaybackLabel);
  audio.addEventListener("pause", updatePlaybackLabel);
  audio.addEventListener("ended", () => step(1, true));
  audio.addEventListener("error", () => {
    if (audio.getAttribute("src")) status.textContent = "A faixa não pôde ser carregada.";
  });
  audio.addEventListener("timeupdate", () => {
    showPosition();
    if (Date.now() - lastSaved < 1500) return;
    lastSaved = Date.now();
    save();
  });
  window.addEventListener("pagehide", save);
})();
