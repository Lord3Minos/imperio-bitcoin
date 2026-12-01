/**
 * Um provedor entrega estações com faixas e resolve uma faixa em
 * { url, seekable }. A origem pode devolver uma URL atualizada a cada seleção.
 */
export const localRadioProvider = {
  async catalogue() {
    const response = await fetch("/content/radio.json", { signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error("Catálogo indisponível.");
    const data = await response.json();
    const list = Array.isArray(data.stations) ? data.stations
      : [{ id: "classica", name: "Classica", tracks: data.tracks }];
    const stations = list.filter(item => item?.id && item.name && Array.isArray(item.tracks)).map(item => ({
      ...item, tracks: item.tracks.filter(track => track?.title && (track.audioUrl || track.src)),
    }));
    if (!stations.length) throw new Error("Nenhuma estação cadastrada.");
    return stations;
  },

  source(track) {
    const url = track.audioUrl || track.src;
    return { url, seekable: true };
  },
};
