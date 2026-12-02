/* global role, application, dump */
(async () => {
  const $ = (s) => document.querySelector(s);
  const until = async (check, label) => {
    const start = Date.now();
    while (!check()) {
      if (Date.now() - start > 7000)
        throw new Error(
          label + " · " + ($("#curia-status")?.textContent || ""),
        );
      await new Promise((r) => setTimeout(r, 40));
    }
  };
  const go = async (url) => {
    const a = document.createElement("a");
    a.href = url;
    $("main").append(a);
    a.click();
    await until(
      () => $("[data-route]").dataset.route === url.split("?")[0],
      url,
    );
  };
  function snapshot(name, anchor) {
    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll("script").forEach((s) => s.remove());
    const form = $("[id=article-form]");
    if (form)
      for (const field of form.elements) {
        if (!field.name) continue;
        const copy = clone.querySelector(
          '#article-form [name="' + field.name + '"]',
        );
        if (copy?.matches("input")) copy.setAttribute("value", field.value);
        if (copy?.matches("textarea")) copy.textContent = field.value;
      }
    clone.querySelectorAll("input,textarea").forEach((input) => {
      if (input.name === "mnemonic") input.textContent = "";
    });
    dump(
      "CURIA_SNAPSHOT " +
        name +
        " " +
        anchor +
        " " +
        encodeURIComponent(clone.outerHTML) +
        "\n",
    );
  }
  const audio = $("[data-radio-audio]");
  audio.muted = true;
  $(".radio-summary").click();
  const play = $("[data-radio-toggle]");
  await until(() => !play.disabled && audio.hasAttribute("src"), "estação");
  play.click();
  await until(() => audio.currentTime > 0.1, "áudio");
  const initial = audio.currentTime,
    src = audio.currentSrc;
  let reload = false;
  audio.addEventListener("loadstart", () => (reload = true));
  $("[data-radio-show=minimized]").click();
  await go("curia.html");
  await until(() => !$("#admissao").hidden, "formulário");
  snapshot("admissao", "admissao");
  const form = $("#application-form");
  for (const [key, value] of Object.entries({
    name: "Joãozinho33",
    bio: "Pesquisador de Bitcoin.",
    specialty: "Jornalismo de dados",
    sources: "Documentos originais",
    opinion: "Identifico hipóteses e evidências.",
    sample: "## Observações",
  }))
    form.elements[key].value = value;
  form.querySelector("[name=areaChoice]").checked = true;
  form.elements.commitment.checked = true;
  form.requestSubmit();
  await until(
    () => $("#my-applications").textContent.includes("Em avaliação"),
    "Examen",
  );
  role = "CENTURIO";
  application.status = "APPROVED";
  await go("conta.html");
  await until(
    () => $("#institution-status").textContent.includes("CENTURIO"),
    "credencial",
  );
  await until(() => $("#application-state").textContent.includes("aprovada") && $("#notification-status").textContent.includes("Nenhuma"), "painéis da Conta");
  snapshot("conta-centurio", "account-heading");
  await go("curia.html");
  await until(() => !$("#officium").hidden, "redação");
  const editor = $("#article-form");
  const transfer = new DataTransfer();
  transfer.items.add(
    new File(
      ["## Bloco de referência\n\nUm registro **verificável**."],
      "artigo.md",
      { type: "text/markdown" },
    ),
  );
  $("#curia-import").files = transfer.files;
  $("#curia-import").dispatchEvent(new Event("change"));
  await until(
    () => $("#curia-preview-content strong")?.textContent === "verificável",
    "importação Markdown",
  );
  editor.elements.title.value = "Caderno de Bitcoin";
  editor.elements.excerpt.value = "Notas sobre a verificação de fontes.";
  editor.elements.tags.value = "Pesquisa";
  editor.elements.markdown.value +=
    "\n\n[referência](javascript:void)\n\n<iframe></iframe>";
  editor.elements.markdown.dispatchEvent(new Event("input"));
  if ($("#curia-preview-content iframe") || $("#curia-preview-content a[href]"))
    throw new Error("política de conteúdo");
  editor.querySelector("details").open = true;
  editor.elements.markdown.value = "## Bloco de referência\n\nUm registro **verificável**.";
  editor.elements.markdown.dispatchEvent(new Event("input"));
  snapshot("officium", "officium");
  editor.requestSubmit($("#curia-save"));
  await until(
    () => $("#article-list").textContent.includes("Rascunho"),
    "salvar",
  );
  editor.requestSubmit(editor.elements.publish);
  await until(
    () => $("#article-list").textContent.includes("Publicado"),
    "publicar",
  );
  await go("post.html?slug=caderno-de-bitcoin");
  await until(() => document.title.includes("Caderno de Bitcoin"), "leitura");
  await until(() => audio.currentTime > initial + 0.4, "avanço");
  if (
    audio !== $("[data-radio-audio]") ||
    audio.paused ||
    audio.currentSrc !== src ||
    reload
  )
    throw new Error("continuidade da rádio");
  dump(
    "CURIA_PASS " +
      initial.toFixed(2) +
      " -> " +
      audio.currentTime.toFixed(2) +
      " s\n",
  );
})().catch((e) => dump("CURIA_FAIL " + e.message + "\n"));
