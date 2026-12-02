export function mountProfileEditor({
  actions, signal, token, author, onSaved
}) {
  const form = document.createElement("form");
  form.className = "author-edit-form";
  form.hidden = true;

  const heading = document.createElement("h2");
  heading.textContent = "Editar perfil público";
  form.append(heading);

  function field(label, name, value, options = {}) {
    const wrapper = document.createElement("label");
    wrapper.className = "author-edit-field";

    const caption = document.createElement("span");
    caption.textContent = label;

    const input = document.createElement(
      options.multiline ? "textarea" : "input"
    );

    input.name = name;

    if (options.multiline) {
      input.rows = 5;
    } else {
      input.type = options.type || "text";
    }

    if (options.maxLength) {
      input.maxLength = options.maxLength;
    }

    if (options.accept) {
      input.accept = options.accept;
    }

    input.required = Boolean(options.required);

    if (input.type !== "file") {
      input.value = value || "";
    }

    wrapper.append(caption, input);
    form.append(wrapper);

    return input;
  }

  function existingLink(value) {
    try {
      if (/SEU_(SITE|CANAL|USUARIO)/i.test(value)) return "";
      const url = new URL(value);

      return url.protocol === "https:"
        && !url.hostname.includes("_")
        ? value : "";
    } catch {
      return "";
    }
  }

  const name = field(
    "Nome público", "name", author.name,
    { required: true, maxLength: 100 }
  );

  const biography = field(
    "Biografia", "biography", author.bio,
    { multiline: true, maxLength: 3000 }
  );

  const photo = field(
    "Nova fotografia", "avatar", "",
    { type: "file", accept: "image/jpeg,image/png" }
  );

  const photoHint = document.createElement("small");
  photoHint.textContent =
    "JPEG ou PNG, até 2 MB e 2048 × 2048 pixels.";
  form.append(photoHint);

  const x = field(
    "Perfil no X", "x",
    existingLink(author.links?.x),
    { type: "url", maxLength: 500 }
  );

  const telegram = field(
    "Telegram", "telegram",
    existingLink(author.links?.telegram),
    { type: "url", maxLength: 500 }
  );

  const website = field(
    "Site pessoal", "website",
    existingLink(author.links?.site),
    { type: "url", maxLength: 500 }
  );

  const feedback = document.createElement("p");
  feedback.className = "author-edit-feedback";
  feedback.setAttribute("role", "status");

  const controls = document.createElement("div");
  controls.className = "author-edit-controls";

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "ui-button";
  save.textContent = "Salvar alterações";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ui-button";
  cancel.textContent = "Fechar";

  controls.append(save, cancel);
  form.append(controls, feedback);

  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "chip";
  edit.textContent = "Editar perfil público";
  edit.setAttribute("aria-expanded", "false");

  actions.append(edit);
  actions.after(form);

  function toggle(open) {
    form.hidden = !open;
    edit.setAttribute("aria-expanded", String(open));
    if (open) name.focus();
  }

  edit.addEventListener("click", () => {
    toggle(form.hidden);
  }, { signal });

  cancel.addEventListener("click", () => {
    toggle(false);
    edit.focus();
  }, { signal });

  function encodeFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        resolve(String(reader.result).split(",")[1]);
      };

      reader.onerror = () => {
        reject(new Error("Não foi possível ler a fotografia."));
      };

      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (sessionStorage.getItem("imperio.session") !== token) {
      feedback.textContent = "Sua sessão foi encerrada.";
      return;
    }

    save.disabled = true;
    feedback.textContent = "Salvando alterações…";
    feedback.dataset.kind = "";

    try {
      const file = photo.files[0];
      let avatarBase64 = null;

      if (file) {
        if (file.size > 2 * 1024 * 1024) {
          throw new Error("A fotografia deve ter até 2 MB.");
        }

        if (!["image/jpeg", "image/png"].includes(file.type)) {
          throw new Error("Utilize uma fotografia JPEG ou PNG.");
        }

        avatarBase64 = await encodeFile(file);
      }

      signal.throwIfAborted();

      const response = await fetch(
        "/api/editorial/authors/"
        + encodeURIComponent(author.id)
        + "/profile",
        {
          method: "PUT",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          cache: "no-store",
          signal: AbortSignal.any([
            signal,
            AbortSignal.timeout(15000)
          ]),
          body: JSON.stringify({
            name: name.value.trim(),
            biography: biography.value.trim(),
            x: x.value.trim(),
            telegram: telegram.value.trim(),
            website: website.value.trim(),
            avatarBase64
          })
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail ||
          "Não foi possível atualizar o perfil. HTTP " +
          response.status
        );
      }

      signal.throwIfAborted();

      if (sessionStorage.getItem("imperio.session") !== token) {
        return;
      }

      onSaved(result);

      name.value = result.name;
      biography.value = result.bio;
      x.value = result.links?.x || "";
      telegram.value = result.links?.telegram || "";
      website.value = result.links?.site || "";
      photo.value = "";

      feedback.textContent = "Perfil atualizado com sucesso.";
      feedback.dataset.kind = "success";

    } catch (error) {
      if (!signal.aborted) {
        feedback.textContent = error.message;
        feedback.dataset.kind = "error";
      }
    } finally {
      save.disabled = false;
    }
  }, { signal });
}
