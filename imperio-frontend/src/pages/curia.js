import { editorialClient } from "./curia-api.js";
import {
  renderMarkdown,
  configureEditorialImage
} from "../assets/js/editorial-markdown.js";

const states = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  ARCHIVED: "Arquivado",
  PENDING: "Em avaliação",
  APPROVED: "Aprovada",
  REJECTED: "Rejeitada",
  WITHDRAWN: "Retirada",
};
function element(tag, text) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
}
function option(select, value, label) {
  select.add(new Option(label, value));
}
function checked(parent) {
  return [...parent.querySelectorAll("[name=areaChoice]:checked")].map(
    (input) => input.value,
  );
}

export async function mountCuria(root, signal) {
  const byId = (id) => root.querySelector("#" + id);
  const api = editorialClient(signal);
  const status = byId("curia-status");
  const application = byId("application-form"),
    editor = byId("article-form"),
    edict = byId("notice-form");
  let member, notices, areas, current;
  const message = (text, kind = "") => {
    status.textContent = text;
    status.dataset.kind = kind;
  };
  function failed(error) {
    if (!signal.aborted) message(error.message, "error");
  }
  function action(parent, label, handler) {
    const button = element("button", label);
    button.type = "button";
    button.className = "ui-button";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await handler();
      } catch (error) {
        failed(error);
      } finally {
        button.disabled = false;
      }
    });
    parent.append(button);
    return button;
  }
  function formAction(form, handler) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.dataset.busy) return;
      form.dataset.busy = "true";
      const buttons = [...form.querySelectorAll("button")];
      buttons.forEach((b) => (b.disabled = true));
      try {
        await handler(Object.fromEntries(new FormData(form)), event.submitter);
      } catch (error) {
        failed(error);
      } finally {
        delete form.dataset.busy;
        buttons.forEach((b) => (b.disabled = false));
      }
    });
  }
  function choices(container, selected = [], offered = areas.map((a) => a.id)) {
    container.querySelectorAll("label").forEach((l) => l.remove());
    for (const a of areas.filter((a) => offered.includes(a.id))) {
      const label = element("label"),
        input = element("input");
      input.type = "checkbox";
      input.name = "areaChoice";
      input.value = a.id;
      input.checked = selected.includes(a.id);
      label.append(input, " " + a.label);
      container.append(label);
    }
  }
  async function listNotices() {
    notices = await api("/admission/notices");
    const list = byId("notice-list");
    list.replaceChildren();
    for (const notice of notices) {
      const item = element("article"),
        d = notice.description;
      item.append(
        element("h3", notice.title),
        element(
          "p",
          "Imperivm Bitcoin · " + (notice.open ? "Aberto" : "Encerrado"),
        ),
        element("p", d.purpose),
      );
      const details = element("details");
      details.append(element("summary", "Áreas, critérios e compromissos"));
      details.append(
        element(
          "p",
          areas
            .filter((a) => d.areas.includes(a.id))
            .map((a) => a.label)
            .join(" · "),
        ),
      );
      for (const key of ["criteria", "modalities", "commitments"])
        details.append(element("p", d[key]));
      item.append(details);
      list.append(item);
    }
    edict.elements.id.length = 1;
    application.elements.noticeId.replaceChildren();
    for (const n of notices) {
      option(edict.elements.id, n.id, n.title);
      if (n.open) option(application.elements.noticeId, n.id, n.title);
    }
  }
  function formVisibility() {
    const invite = application.elements.mode.value === "invite";
    for (const [selector, visible] of [
      ["[data-exam]", !invite],
      ["[data-invite]", invite],
      [
        "[data-btc]",
        ["BTC", "BOTH"].includes(application.elements.payment.value),
      ],
      [
        "[data-fiat]",
        ["FIAT", "BOTH"].includes(application.elements.payment.value),
      ],
    ]) {
      application.querySelectorAll(selector).forEach((group) => {
        group.hidden = !visible;
        group
          .querySelectorAll("input,textarea,select")
          .forEach((control) => (control.disabled = !visible));
      });
    }
    application.elements.code.required = invite;
    application.elements.btc.required = !application.elements.btc.disabled;
  }
  function offeredAreas() {
    const n = notices.find((n) => n.id === application.elements.noticeId.value);
    choices(
      application.querySelector("[data-area-choices]"),
      [],
      n?.description.areas || [],
    );
  }
  async function myApplications() {
    const items = await api("/admission/applications/me");
    const list = byId("my-applications");
    list.replaceChildren();
    for (const item of items) {
      const p = element(
        "p",
        item.form.name + " · " + states[item.status] + " ",
      );
      if (item.status === "PENDING")
        action(p, "Retirar candidatura", async () => {
          await api("/admission/applications/" + item.id + "/withdraw", "POST");
          await myApplications();
          message("Candidatura retirada.");
        });
      list.append(p);
    }
  }
  async function administration() {
    const [apps, invites, credentials] = await Promise.all(
      ["applications", "invites", "credentials"].map((key) =>
        api("/admin/" + key),
      ),
    );
    const list = byId("admin-applications");
    list.replaceChildren();
    if (!apps.length)
      list.append(element("p", "Nenhuma candidatura recebida."));
    for (const a of apps) {
      const panel = element("details"),
        f = a.form;
      panel.append(element("summary", f.name + " · " + states[a.status]));
      for (const [key, label] of Object.entries({
        username: "Usuário",
        bio: "Biografia",
        experience: "Experiência",
        portfolio: "Portfólio",
        specialty: "Especialização",
        sources: "Fontes",
        opinion: "Opinião e fato",
        sample: "Produção",
        payment: "Remuneração",
        btc: "Bitcoin demonstrativo",
        fiat: "Modalidade fictícia",
      })) {
        if (f[key]) panel.append(element("p", label + " · " + f[key]));
      }
      if (a.status === "PENDING") {
        const field = element("fieldset");
        field.append(element("legend", "Áreas de admissão"));
        choices(field, f.areas, f.areas);
        panel.append(field);
        for (const [route, label] of [
          ["approve", "Aprovar"],
          ["reject", "Rejeitar"],
        ])
          action(panel, label, async () => {
            await api("/admin/applications/" + a.id + "/" + route, "POST", {
              areas: checked(field),
            });
            await administration();
            message("Decisão registrada.");
          });
      }
      list.append(panel);
    }
    const links = byId("admin-invites");
    links.replaceChildren();
    for (const i of invites) {
      const row = element(
        "p",
        i.id.slice(0, 8) +
          " · " +
          i.remaining +
          "/" +
          i.max_uses +
          " disponíveis · " +
          (i.revoked
            ? "Revogado"
            : "Expira em " +
              new Date(i.expires_at).toLocaleDateString("pt-BR")) +
          " ",
      );
      if (!i.revoked && i.remaining)
        action(row, "Revogar convite", async () => {
          await api("/admin/invites/" + i.id + "/revoke", "POST");
          await administration();
        });
      links.append(row);
    }
    const roster = byId("admin-credentials");
    roster.replaceChildren();
    for (const c of credentials) {
      const panel = element("details");
      panel.append(element("summary", c.public_name + " · Centurio"));
      const field = element("fieldset");
      field.append(element("legend", "Áreas autorizadas"));
      choices(field, c.areas || []);
      panel.append(field);
      action(panel, "Atualizar áreas", async () => {
        await api("/admin/credentials/" + c.account_id + "/areas", "PUT", {
          areas: checked(field),
        });
        message("Áreas atualizadas.");
      });
      action(panel, "Revogar credencial", async () => {
        if (
          confirm("Revogar a credencial editorial de " + c.public_name + "?")
        ) {
          await api("/admin/credentials/" + c.account_id + "/revoke", "POST");
          await administration();
        }
      });
      roster.append(panel);
    }
  }
  let previewController;
  let coverController;
  let previewTimer;
  let draftEpoch = 0;

  const preview = () => {
    clearTimeout(previewTimer);
    previewController?.abort();
    previewController = new AbortController();

    byId("curia-preview-content").replaceChildren(
      renderMarkdown(editor.elements.markdown.value, {
        privateMedia: true,
        signal: AbortSignal.any([
          signal,
          previewController.signal
        ])
      })
    );
  };

  function previewCover() {
    coverController?.abort();
    coverController = new AbortController();

    const container = byId("curia-cover-preview");

    if (!container) return;

    container.replaceChildren();

    const src = editor.elements.coverImage.value.trim();

    if (!src) {
      container.hidden = true;
      return;
    }

    const img = element("img");
    img.alt = "Previa da capa editorial";

    container.hidden = !configureEditorialImage(
      img,
      src,
      {
        privateMedia: true,
        signal: AbortSignal.any([
          signal,
          coverController.signal
        ])
      }
    );

    if (!container.hidden) {
      container.append(img);
    }
  }

  signal.addEventListener("abort", () => {
    clearTimeout(previewTimer);
    previewController?.abort();
    coverController?.abort();
  }, { once: true });

  function openDraft(post) {
    draftEpoch++;
    current = post;
    editor.reset();
    for (const key of [
      "title",
      "excerpt",
      "authorId",
      "category",
      "area",
      "coverImage",
      "markdown",
    ]) {
      if (post?.[key] != null) editor.elements[key].value = post[key];
    }
    editor.elements.tags.value = post?.tags?.join(", ") || "";
    preview();
    previewCover();
  }
  async function listArticles() {
    const posts = await api("/articles/me");
    const list = byId("article-list");

    list.replaceChildren();
    list.classList.add("curia-publication-grid");

    const categoryLabels = {
      noticias: "Notícias",
      analises: "Análises Técnicas",
      debates: "Debates",
      mercado: "Mercado"
    };

    if (!posts.length) {
      list.append(element("p", "Você ainda não tem artigos."));
    }

    for (const p of posts) {
      const row = element("article");
      row.className = "curia-publication-card";

      const metadata = element("div");
      metadata.className = "curia-publication-meta";

      const category = element(
        "span", categoryLabels[p.category] || p.category || "Editorial"
      );

      const state = element("span", states[p.state] || p.state);
      state.className = "curia-publication-state";
      state.dataset.state = p.state;

      metadata.append(category, state);

      const title = element("h3", p.title);

      const controls = element("div");
      controls.className = "curia-publication-actions";

      if (p.state === "DRAFT") {
        action(controls, "Editar rascunho", async () => {
          openDraft(await api("/articles/" + p.id));
          editor.elements.title.focus();
        });
      }

      if (p.state === "PUBLISHED") {
        const link = element("a", "Ler publicação");
        link.className = "ui-button";
        link.href = "post.html?slug=" + encodeURIComponent(p.slug);

        controls.append(link);

        action(controls, "Arquivar", async () => {
          if (confirm("Arquivar esta publicação e retirá-la do catálogo?")) {
            await api("/articles/" + p.id + "/archive", "POST");
            await listArticles();
            message("Artigo arquivado.");
          }
        });
      }

      row.append(metadata, title, controls);
      list.append(row);
    }
  }

  function installMarkdownToolbar() {
    const field = editor.elements.markdown;

    if (editor.querySelector(".curia-markdown-toolbar")) return;

    const toolbar = element("div");
    toolbar.className = "curia-markdown-toolbar";
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "Formatação Markdown");

    function insert(before, after = "", placeholder = "Texto") {
      const start = field.selectionStart;
      const end = field.selectionEnd;

      const selected =
        field.value.slice(start, end) || placeholder;

      const replacement = before + selected + after;

      field.setRangeText(replacement, start, end, "end");
      field.focus();

      field.setSelectionRange(
        start + before.length,
        start + before.length + selected.length
      );

      preview();
    }

    const tools = [
      ["H1", "Título principal", "# ", "", "Título"],
      ["H2", "Título de seção", "## ", "", "Seção"],
      ["H3", "Subseção", "### ", "", "Subseção"],
      ["B", "Negrito", "**", "**", "Texto"],
      ["I", "Itálico", "*", "*", "Texto"],
      ["❝", "Citação", "> ", "", "Citação"],
      ["• Lista", "Lista", "- ", "", "Item"],
      ["1. Lista", "Lista numerada", "1. ", "", "Item"],
      ["Link", "Hiperlink", "[", "](https://)", "Descrição"],
      ["</>", "Código", "`", "`", "codigo"],
      ["―", "Separador", "\\n---\\n", "", ""]
    ];

    for (const [label, description, before, after, placeholder] of tools) {
      const button = element("button", label);

      button.type = "button";
      button.className = "curia-markdown-tool";
      button.title = description;
      button.setAttribute("aria-label", description);

      button.addEventListener("click", () => {
        insert(before, after, placeholder);
      }, { signal });

      toolbar.append(button);
    }


    const imageButton = element("button", "Imagem");
    imageButton.type = "button";
    imageButton.className = "curia-markdown-tool";
    imageButton.title = "Inserir imagem externa";
    imageButton.setAttribute(
      "aria-label", "Inserir imagem externa"
    );

    imageButton.addEventListener("click", () => {
      const value = window.prompt(
        "Endereço HTTPS da imagem:"
      );

      if (!value) return;

      let url;

      try {
        url = new URL(value);

        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password
        ) {
          throw new Error();
        }
      } catch {
        message("Informe uma URL HTTPS válida.", "error");
        return;
      }

      const description = window.prompt(
        "Descrição da imagem:", "Imagem editorial"
      );

      if (description === null) return;

      const alt = description.replace(
        /[\\\[\]]/g, "\\$&"
      ).replace(/[\r\n]/g, " ");

      const markdown =
        "\n\n![" + alt + "](<" + url.href + ">)\n\n";

      field.setRangeText(
        markdown,
        field.selectionStart,
        field.selectionEnd,
        "end"
      );

      field.focus();
      preview();

    }, { signal });

    toolbar.append(imageButton);

    const container = field.closest("label") || field;
    container.before(toolbar);
  }

  function installMediaControls() {
    if (byId("curia-cover-preview")) return;

    const cover = editor.elements.coverImage;
    const field = editor.elements.markdown;
    const toolbar = editor.querySelector(
      ".curia-markdown-toolbar"
    );

    cover.placeholder = "Envie ou selecione uma imagem do acervo";

    const controls = element("div");
    controls.className = "curia-media-controls";

    const coverPreview = element("div");
    coverPreview.id = "curia-cover-preview";
    coverPreview.hidden = true;

    const library = element("div");
    library.className = "curia-media-library";

    const title = element("h3", "Tabularium");
    const hint = element(
      "p", "Reutilize as imagens do seu acervo editorial."
    );

    const select = element("select");
    select.setAttribute("aria-label", "Selecionar imagem do acervo");

    const libraryActions = element("div");
    libraryActions.className = "curia-actions";

    const media = new Map();

    async function refreshLibrary(selected = "") {
      try {
        const items = await api("/media/mine");

        media.clear();
        select.replaceChildren();

        option(select, "", "Selecionar imagem");

        for (const item of items) {
          media.set(item.url, item);
          option(select, item.url, item.filename);
        }

        select.value = selected;

      } catch {
        select.replaceChildren();
        option(select, "", "Acervo indisponivel");
      }
    }

    function makeButton(label, handler) {
      const button = element("button", label);

      button.type = "button";
      button.className = "ui-button";

      button.addEventListener("click", handler, { signal });

      return button;
    }

    function useMedia(item, destination) {
      if (!item) {
        message("Selecione uma imagem.", "error");
        return;
      }

      if (destination === "cover") {
        cover.value = item.url;
        previewCover();

      } else {
        const alt = String(item.filename || "Imagem editorial")
          .replace(/[\\\[\]\r\n]/g, " ");

        field.setRangeText(
          "\n\n![" + alt + "](" + item.url + ")\n\n",
          field.selectionStart,
          field.selectionEnd,
          "end"
        );

        field.focus();
        preview();
      }
    }

    libraryActions.append(
      makeButton("Usar como capa", () => {
        useMedia(media.get(select.value), "cover");
      }),
      makeButton("Inserir no texto", () => {
        useMedia(media.get(select.value), "body");
      }),
      makeButton("Atualizar acervo", () => {
        void refreshLibrary(select.value);
      })
    );

    library.append(title, hint, select, libraryActions);

    function uploadControl(parent, label, destination) {
      const input = element("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png";
      input.hidden = true;

      const button = makeButton(label, () => {
        if (!editor.dataset.mediaBusy) {
          input.click();
        }
      });

      input.addEventListener("change", async () => {
        const file = input.files[0];

        if (!file) return;

        if (
          editor.dataset.mediaBusy ||
          editor.dataset.busy
        ) {
          input.value = "";
          return;
        }

        const token = sessionStorage.getItem("imperio.session");
        const epoch = draftEpoch;

        if (!token) {
          message("Entre em Conta para continuar.", "error");
          input.value = "";
          return;
        }

        editor.dataset.mediaBusy = "true";
        button.disabled = true;

        try {
          if (file.size > 2 * 1024 * 1024) {
            throw new Error("A imagem deve ter ate 2 MiB.");
          }

          const payload = new FormData();
          payload.append("file", file);

          message("Enviando imagem ao Tabularium...");

          const response = await fetch("/api/editorial/media", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token
            },
            body: payload,
            signal: AbortSignal.any([
              signal,
              AbortSignal.timeout(30000)
            ])
          });

          const result = await response.json().catch(() => ({}));

          if (!response.ok) {
            throw new Error(
              result.detail ||
              "Falha no upload. HTTP " + response.status
            );
          }

          signal.throwIfAborted();

          if (
            sessionStorage.getItem("imperio.session") !== token
          ) return;

          if (draftEpoch === epoch) {
            useMedia(result, destination);
            message("Imagem inserida. Salve o rascunho.", "success");
          } else {
            message("Imagem enviada ao acervo.", "success");
          }

          await refreshLibrary(result.url);

        } catch (error) {
          failed(error);

        } finally {
          delete editor.dataset.mediaBusy;
          button.disabled = false;
          input.value = "";
        }
      }, { signal });

      parent.append(button, input);
    }

    uploadControl(controls, "Enviar imagem de capa", "cover");

    if (toolbar) {
      uploadControl(toolbar, "Enviar imagem", "body");
    }

    const coverLabel = cover.closest("label") || cover;

    coverLabel.after(controls, coverPreview, library);

    cover.addEventListener("input", previewCover, { signal });

    previewCover();
    void refreshLibrary();
  }

  async function setupWriting() {
    const [categories, tags] = await Promise.all([
      api("/categories"),
      api("/tags"),
    ]);
    for (const c of categories) option(editor.elements.category, c.id, c.label);
    for (const a of areas.filter((a) => member.areas.includes(a.id)))
      option(editor.elements.area, a.id, a.label);
    option(editor.elements.authorId, member.authorId, member.publicName);
    if (member.rank === "IMPERATOR")
      option(editor.elements.authorId, "imperivm", "Imperivm Bitcoin");
    for (const tag of tags)
      action(byId("tag-options"), tag, () => {
        const field = editor.elements.tags;
        const names = field.value
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
        if (!names.some((n) => n.toLowerCase() === tag.toLowerCase()))
          names.push(tag);
        field.value = names.join(", ");
      });
    byId("publicacoes").hidden = byId("officium").hidden = false;
    byId("new-draft").onclick = () => {
      openDraft(null);
      editor.elements.title.focus();
    };
    editor.elements.markdown.addEventListener("input", () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(preview, 250);
    }, { signal });
    installMarkdownToolbar();
    installMediaControls();
    const workspace = editor.querySelector(
      ".curia-writing-workspace"
    );

    if (workspace) {
      const viewButtons = workspace.querySelectorAll(
        "[data-curia-view]"
      );

      for (const button of viewButtons) {
        button.addEventListener("click", () => {
          workspace.dataset.view = button.dataset.curiaView;

          for (const item of viewButtons) {
            item.setAttribute(
              "aria-pressed",
              String(item === button)
            );
          }
        }, { signal });
      }
    }

    byId("curia-import").onchange = async (event) => {
      try {
        const file = event.target.files[0];
        if (!file) return;
        if (file.size > 1024 * 1024 || !/\.(md|markdown)$/i.test(file.name))
          throw new Error("Escolha um arquivo Markdown de até 1 MB.");
        if (
          editor.elements.markdown.value &&
          !confirm("Substituir o texto aberto?")
        )
          return;
        const raw = await file.text();
        signal.throwIfAborted();
        editor.elements.markdown.value = raw.replace(
          /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,
          "",
        );
        preview();
        message("Texto importado. Salve o rascunho.");
      } catch (error) {
        failed(error);
      } finally {
        event.target.value = "";
      }
    };
    byId("curia-export").onclick = () => {
      const url = URL.createObjectURL(
        new Blob([editor.elements.markdown.value], {
          type: "text/markdown;charset=utf-8",
        }),
      );
      const link = element("a");
      link.href = url;
      link.download = (current?.slug || "rascunho") + ".md";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    formAction(editor, async (values, submitter) => {
      if (editor.dataset.mediaBusy) {
        throw new Error(
          "Aguarde a conclusao do upload antes de salvar."
        );
      }

      values.tags = values.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (current) values.version = current.version;
      current = await api(
        current ? "/articles/" + current.id : "/articles",
        current ? "PUT" : "POST",
        values,
      );
      if (submitter?.name === "publish") {
        await api("/articles/" + current.id + "/publish", "POST");
        openDraft(null);
        message("Artigo publicado no portal.", "success");
      } else message("Rascunho salvo no Editorial.", "success");
      await listArticles();
    });
    await listArticles();
  }
  try {
    areas = await api("/areas");
    await listNotices();
    message("");
    if (!sessionStorage.getItem("imperio.session")) return;
    member = await api("/me");
    byId("guest-link").hidden = true;
    if (member.rank === "CIVIS") {
      byId("admissao").hidden = false;
      byId("candidate-user").textContent = "Usuário · " + member.username;
      offeredAreas();
      formVisibility();
      application.elements.noticeId.onchange = offeredAreas;
      application.elements.mode.onchange = formVisibility;
      application.elements.payment.onchange = formVisibility;
      formAction(application, async (values) => {
        const invite = values.mode === "invite";
        values.areas = checked(application);
        values.commitment = application.elements.commitment.checked;
        await api(
          invite ? "/admission/invites/redeem" : "/admission/applications",
          "POST",
          values,
        );
        if (invite) {
          member = await api("/me");
          byId("admissao").hidden = true;
          await setupWriting();
        } else await myApplications();
        message(
          invite ? "Credencial Centurio concedida." : "Candidatura recebida.",
          "success",
        );
      });
      await myApplications();
    } else await setupWriting();
    if (member.rank === "IMPERATOR") {
      byId("administracao").hidden = false;
      for (const field of byId("administracao").querySelectorAll(
        "[data-area-choices]",
      ))
        choices(field);
      edict.elements.id.onchange = () => {
        const n = notices.find((n) => n.id === edict.elements.id.value);
        if (!n) {
          edict.reset();
          choices(edict.querySelector("fieldset"));
          return;
        }
        edict.elements.title.value = n.title;
        edict.elements.open.checked = n.open;
        for (const k of ["purpose", "criteria", "modalities", "commitments"])
          edict.elements[k].value = n.description[k];
        choices(edict.querySelector("fieldset"), n.description.areas);
      };
      formAction(edict, async (v) => {
        await api(
          "/admin/notices" + (v.id ? "/" + v.id : ""),
          v.id ? "PUT" : "POST",
          { ...v, open: edict.elements.open.checked, areas: checked(edict) },
        );
        await listNotices();
        message("Edital publicado.", "success");
      });
      const invites = byId("invite-form");
      formAction(invites, async (v) => {
        const issued = await api("/admin/invites", "POST", {
          days: Number(v.days),
          uses: Number(v.uses),
          areas: checked(invites),
        });
        byId("invite-code").textContent =
          "Código de uso restrito · " + issued.code;
        await administration();
        message("Convite emitido.", "success");
      });
      await administration();
    }
  } catch (error) {
    failed(error);
  }
}
