const storageKey = "imperivm_radio_state_v1";
const tabKey = "imperivm.radio.tab";

function preference(storage, key) {
  try {
    return JSON.parse(window[storage].getItem(key)) || {};
  } catch {
    return {};
  }
}

function store(storage, key, state) {
  try {
    window[storage].setItem(key, JSON.stringify(state));
  } catch {
    // O áudio e as preferências em memória seguem disponíveis.
  }
}

export function createRadio(audio, provider, render) {
  const tabState = preference("sessionStorage", tabKey);
  const saved = { ...preference("localStorage", storageKey), ...tabState };
  let stations = [];
  let station;
  let index = 0;
  let pending;
  let revision = 0;
  let resumeTime = 0;
  let shouldResume = false;
  let seekable = true;
  let shuffle = saved.shuffle === true;
  let lastSaved = 0;
  let message = "";
  const restored = performance.getEntriesByType("navigation")[0]?.type === "reload" && tabState.playing === true;
  audio.volume = Number.isFinite(saved.volume) ? Math.min(1, Math.max(0, saved.volume)) : 0.6;

  function current() {
    return station?.tracks[index];
  }

  function snapshot() {
    return {
      stations,
      station,
      track: current(),
      loading: Boolean(pending),
      playing: !audio.paused && !audio.ended,
      position: audio.readyState ? audio.currentTime : resumeTime,
      duration: seekable && Number.isFinite(audio.duration) ? audio.duration : 0,
      volume: audio.volume,
      shuffle,
      message,
    };
  }

  function publish() {
    render(snapshot());
  }

  function save() {
    const track = current();
    const settings = {
      station: station?.id ?? saved.station,
      track: track?.id ?? saved.track,
      position: track ? snapshot().position : saved.position,
      volume: audio.volume,
      shuffle,
    };
    store("localStorage", storageKey, settings);
    store("sessionStorage", tabKey, { ...settings, playing: shouldResume });
  }

  function selectTrack(next, position = 0) {
    revision++;
    audio.pause();
    index = next;
    resumeTime = Number.isFinite(position) ? Math.max(0, position) : 0;
    const track = current();
    const source = track && provider.source(track);
    seekable = source?.seekable !== false;
    audio.preload = resumeTime > 0 ? "metadata" : "none";
    if (source) audio.src = source.url;
    else {
      audio.removeAttribute("src");
      audio.load();
    }
    message = track ? "" : "Nenhuma faixa está disponível nesta estação.";
    publish();
  }

  async function play() {
    const expected = revision;
    if (!current()) return;
    try {
      await audio.play();
      if (revision !== expected || audio.paused) return;
      shouldResume = true;
      message = "";
    } catch (error) {
      if (revision !== expected || error.name === "AbortError") return;
      shouldResume = false;
      message = error.name === "NotAllowedError"
        ? "Use Tocar para iniciar a reprodução."
        : "Não foi possível reproduzir a faixa. Tente novamente.";
    }
    save();
    publish();
  }

  function load() {
    if (stations.length) return Promise.resolve();
    if (pending) return pending;
    message = "Carregando estações…";
    pending = provider.catalogue().then(list => {
      stations = list;
      station = list.find(item => item.id === saved.station) || list[0];
      const savedIndex = station.tracks.findIndex(item => item.id === saved.track);
      selectTrack(Math.max(0, savedIndex), savedIndex >= 0 ? saved.position : 0);
    }).catch(() => {
      message = "Estações indisponíveis. Use Tentar novamente.";
    }).finally(() => {
      pending = undefined;
      publish();
    });
    publish();
    return pending;
  }

  function step(direction, keepPlaying = !audio.paused) {
    const length = station?.tracks.length || 0;
    if (!length) return;
    const offset = shuffle && length > 1 ? 1 + Math.floor(Math.random() * (length - 1)) : direction;
    selectTrack((index + offset + length) % length);
    save();
    if (keepPlaying) return play();
  }

  audio.addEventListener("loadedmetadata", () => {
    if (resumeTime > 0 && seekable && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(resumeTime, Math.max(0, audio.duration - 0.25));
    }
    resumeTime = 0;
    publish();
  });
  ["play", "pause", "durationchange"].forEach(event => audio.addEventListener(event, publish));
  audio.addEventListener("ended", () => step(1, true));
  audio.addEventListener("error", () => {
    if (!audio.getAttribute("src")) return;
    shouldResume = false;
    message = "A faixa não pôde ser carregada.";
    publish();
  });
  audio.addEventListener("timeupdate", () => {
    publish();
    if (Date.now() - lastSaved < 1500) return;
    lastSaved = Date.now();
    save();
  });
  window.addEventListener("pagehide", () => {
    shouldResume &&= !audio.paused;
    save();
  });

  return {
    snapshot,
    load,
    restore: async () => {
      if (!restored) return;
      await load();
      await play();
    },
    toggle: () => {
      if (!stations.length) return load();
      if (audio.paused) return play();
      shouldResume = false;
      audio.pause();
      save();
    },
    step,
    station: id => {
      const next = stations.find(item => item.id === id);
      if (!next || station === next) return;
      const playing = !audio.paused;
      station = next;
      selectTrack(0);
      save();
      if (playing) return play();
    },
    seek: value => { if (seekable && Number.isFinite(audio.duration)) { audio.currentTime = value; save(); } },
    volume: value => { audio.volume = value; save(); },
    shuffle: enabled => { shuffle = enabled; save(); },
  };
}
