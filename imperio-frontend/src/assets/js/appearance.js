(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const themes = { auto: "Automático", light: "Claro", dark: "Escuro" };
  const accents = {
    "ouro-imperial": "Ouro imperial",
    carmesim: "Carmesim",
    escarlate: "Escarlate",
    "purpura-imperial": "Púrpura imperial",
    solferino: "Solferino",
  };
  const themeKey = "imperivm.ui.theme";
  const accentKey = "imperivm.ui.accent";
  let theme = "auto";
  let accent = "ouro-imperial";

  function readPreferences() {
    try {
      const savedTheme = localStorage.getItem(themeKey) ?? localStorage.getItem("imperivm.edition.theme");
      const savedAccent = localStorage.getItem(accentKey);
      theme = Object.hasOwn(themes, savedTheme) ? savedTheme : "auto";
      accent = Object.hasOwn(accents, savedAccent) ? savedAccent : "ouro-imperial";
    } catch {
      // As preferências continuam utilizáveis durante a visita.
    }
  }

  function apply() {
    root.dataset.theme = theme;
    root.dataset.effectiveTheme = theme === "auto" ? (system.matches ? "dark" : "light") : theme;
    root.dataset.accent = accent;
  }

  readPreferences();
  apply();
  system.addEventListener("change", apply);

  window.imperivmAppearance = (route, signal) => {
    const panel = route.querySelector("[data-appearance]");
    if (!panel) return;

    const themeOptions = Object.entries(themes).map(([value, label]) =>
      `<option value="${value}">${label}</option>`).join("");
    const accentOptions = Object.entries(accents).map(([value, label]) =>
      `<label class="accent-option"><input type="radio" name="acento" value="${value}"><span class="accent-sample" data-sample="${value}" aria-hidden="true"></span>${label}</label>`).join("");

    const controls = document.createElement("div");
    controls.className = "appearance-controls";
    controls.innerHTML = `
      <label for="site-theme">Tema</label>
      <select id="site-theme" name="tema">${themeOptions}</select>
      <fieldset><legend>Cor de destaque</legend>${accentOptions}</fieldset>
    `;
    panel.append(controls);
    const themeInput = controls.querySelector("select");
    const syncControls = () => {
      themeInput.value = theme;
      controls.querySelector(`[value="${accent}"]`).checked = true;
    };

    syncControls();
    panel.hidden = false;

    controls.addEventListener("change", (event) => {
      const { name, value } = event.target;
      if (name === "tema") theme = value;
      else accent = value;
      apply();
      try {
        localStorage.setItem(name === "tema" ? themeKey : accentKey, value);
      } catch {
        // O valor já foi aplicado à página.
      }
    });

    panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !panel.open) return;
      event.stopPropagation();
      panel.open = false;
      panel.querySelector("summary").focus();
    });

    document.addEventListener("click", (event) => {
      if (!panel.contains(event.target)) panel.open = false;
    }, { signal });

    window.addEventListener("storage", (event) => {
      if (event.key !== null && event.key !== themeKey && event.key !== accentKey) return;
      readPreferences();
      apply();
      syncControls();
    }, { signal });

    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      readPreferences();
      apply();
      syncControls();
    }, { signal });
  };
})();
