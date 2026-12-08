import {
  avatar, dateText, element, isUuid, legacyProfile, link, postLink, profileLink, request, submit, viewsText,
} from "./portal.js";

const viewed = new Set();
let visitor;
const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio < 0.65) continue;
    visibility.unobserve(entry.target);
    recordView(entry.target.dataset.slug, entry.target.dataset.share);
  }
}, { threshold: 0.65 });

function recordView(slug, shareId) {
  const key = shareId || slug;
  if (viewed.has(key)) return;
  try {
    visitor ||= localStorage.getItem("imperio.visitor");
    if (!isUuid(visitor)) {
      visitor = crypto.randomUUID();
      localStorage.setItem("imperio.visitor", visitor);
    }
  } catch {
    // A leitura permanece disponível quando o navegador bloqueia o armazenamento.
    return;
  }
  viewed.add(key);
  const route = shareId ? "/api/compartilhamentos/" + shareId : "/api/posts/" + encodeURIComponent(slug);
  const visit = { method: "POST", body: { slug, visitorId: visitor } };
  request(route + "/views", visit).catch(error => {
    viewed.delete(key);
    if (shareId && error.status === 404) recordView(slug);
  });
}

export function feedItem(item, person, { full = false, views } = {}) {
  const { post, shareId, date } = item;
  const author = item.author || legacyProfile(post.authorId);
  const actor = item.actor || author;
  const card = element("article", "publication");
  const url = postLink(post.slug, shareId);

  const header = element("header", "publication-header");
  const identity = link(profileLink(actor), "", "publication-person");
  identity.append(avatar(actor), element("strong", "", actor.name || actor.username));
  header.append(identity);
  if (date || !shareId) {
    const when = date || post.publishedAt;
    const stamp = element("time", "muted", dateText(when));
    stamp.dateTime = when || "";
    header.append(stamp);
  }
  card.append(header);
  if (shareId && item.actor) {
    const note = element("p", "publication-origin");
    note.append("Compartilhou uma notícia de ", link(profileLink(author), author.name || author.username));
    card.append(note);
  }

  const content = element("div", "publication-content");
  const heading = element(full ? "h1" : "h2", "publication-title");
  if (full) heading.textContent = post.title;
  else heading.append(link(url, post.title));
  content.append(heading);
  const excerpt = post.excerpt || "";
  if (full && typeof post.description === "string") {
    if (post.description) content.append(element("p", "publication-description", post.description));
  } else if (!full && excerpt) {
    content.append(element("p", "publication-description", excerpt));
  }
  if (!post._missing && post.category === "noticias") {
    content.dataset.slug = post.slug;
    if (shareId) content.dataset.share = shareId;
    if (full) recordView(post.slug, shareId);
    else visibility.observe(content);
  }
  card.append(content);

  const images = post.images?.length ? post.images : post.coverImage ? [post.coverImage] : [];
  if (images.length) card.append(gallery(images, post.title, full, url));
  if (full && typeof post.description !== "string") {
    if (post.contentHtml) card.append(archiveBody(post.contentHtml));
    else if (excerpt) card.append(element("p", "publication-description archive-body", excerpt));
  }

  const footer = element("footer", "publication-actions");
  if (!full) footer.append(link(url, "Abrir notícia", "button secondary"));
  if (post._missing && full) footer.append(element("span", "muted", "O texto completo desta notícia não está disponível."));
  if (views != null) footer.append(element("span", "muted", viewsText(views)));
  if (person && person.id !== post.authorAccountId && post.authorAccountId && !post._missing && post.category === "noticias") {
    addShareAction(footer, post, shareId);
  }
  if (footer.childNodes.length) card.append(footer);
  return card;
}

function gallery(images, title, full, url) {
  const group = element("div", "publication-gallery");
  for (const [index, src] of images.entries()) {
    const image = element("img");
    image.src = src;
    image.alt = index === 0 ? title : "Foto " + (index + 1) + " de " + title;
    image.loading = "lazy";
    image.decoding = "async";
    if (full) {
      group.append(image);
    } else {
      const cell = link(url, "");
      cell.append(image);
      group.append(cell);
    }
  }
  if (images.length > 1 && !full) group.classList.add("gallery-grid");
  return group;
}

function addShareAction(footer, post, parentId) {
  const button = element("button", "button share-action", "Compartilhar");
  button.type = "button";
  const message = element("span", "muted share-status");
  message.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    button.disabled = true;
    message.textContent = "";
    try {
      const share = await request("/api/compartilhamentos", {
        method: "POST", auth: true, body: { slug: post.slug, parentId },
      });
      const href = postLink(share.slug, share.id);
      const copy = element("button", "button secondary", "Copiar link");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(new URL(href, location.href).href);
          message.textContent = "Link copiado.";
        } catch {
          const input = element("input", "share-address");
          input.readOnly = true;
          input.value = new URL(href, location.href).href;
          input.setAttribute("aria-label", "Link do compartilhamento");
          message.replaceChildren(input);
          input.select();
        }
      });
      button.replaceWith(link(href, "Ver compartilhamento", "button secondary"), copy);
      message.textContent = "Notícia compartilhada no seu perfil.";
    } catch (error) {
      message.textContent = error.message;
      button.disabled = false;
    }
  });
  footer.append(button, message);
}

// O acervo contém Markdown compilado. Mantemos os elementos de leitura e mídias locais.
function archiveBody(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const body = element("div", "archive-body");
  const allowed = new Set(["P", "H1", "H2", "H3", "H4", "UL", "OL", "LI", "BLOCKQUOTE",
    "STRONG", "EM", "DEL", "BR", "HR", "CODE", "PRE", "A", "IMG", "VIDEO", "SOURCE",
    "FIGURE", "FIGCAPTION", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD"]);
  function copy(source, target) {
    for (const child of source.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        target.append(document.createTextNode(child.textContent));
      } else if (allowed.has(child.tagName)) {
        const safe = element(child.tagName.toLowerCase());
        if (child.tagName === "A") {
          const href = child.getAttribute("href") || "";
          if (/^(https?:\/\/|#)/i.test(href)) safe.href = href;
        }
        if (["IMG", "VIDEO", "SOURCE"].includes(child.tagName)) {
          const src = child.getAttribute("src") || "";
          if (src.startsWith("/assets/")) safe.src = src;
        }
        if (child.tagName === "IMG") {
          safe.alt = child.alt;
          safe.loading = "lazy";
        }
        if (child.tagName === "VIDEO") safe.controls = true;
        copy(child, safe);
        target.append(safe);
      }
    }
  }
  copy(template.content, body);
  return body;
}

export function mountComposer(button) {
  const dialog = element("dialog", "composer");
  dialog.setAttribute("aria-labelledby", "compose-title");
  dialog.innerHTML = `
    <form method="post" enctype="multipart/form-data">
      <header class="composer-header">
        <h2 id="compose-title">Nova notícia</h2>
        <button type="button" class="button secondary" data-close>Cancelar</button>
      </header>
      <label for="new-title">Título</label>
      <input id="new-title" name="title" required maxlength="160">
      <label for="new-description">Descrição</label>
      <textarea id="new-description" name="body" rows="6" maxlength="30000"></textarea>
      <label for="new-photos">Fotos</label>
      <input id="new-photos" name="fotos" type="file" multiple accept="image/png,image/jpeg">
      <p class="muted">Até 4 fotos PNG ou JPEG de 2 MB cada, com até 2.000 × 2.000 pixels.</p>
      <div class="upload-preview" data-preview></div>
      <button class="button primary" type="submit">Publicar</button>
      <p class="form-status" role="status"></p>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const photos = form.elements.fotos;
  const preview = dialog.querySelector("[data-preview]");
  const status = dialog.querySelector("[role=status]");
  let urls = [];

  function resetPreview() {
    urls.forEach(url => URL.revokeObjectURL(url));
    urls = [];
    preview.replaceChildren();
  }

  button.hidden = false;
  button.addEventListener("click", () => {
    status.textContent = "";
    dialog.showModal();
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    form.reset();
    resetPreview();
  });
  photos.addEventListener("change", () => {
    resetPreview();
    status.textContent = "";
    if (photos.files.length > 4) {
      status.textContent = "Escolha até quatro fotos.";
      photos.value = "";
      return;
    }
    for (const file of photos.files) {
      const photo = element("img");
      photo.alt = file.name;
      photo.src = URL.createObjectURL(file);
      urls.push(photo.src);
      preview.append(photo);
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    submit(form, status, async () => {
      if (!form.elements.body.value.trim() && !photos.files.length) {
        throw new Error("Escreva uma descrição ou adicione uma foto.");
      }
      if ([...photos.files].some(photo => photo.size > 2 * 1024 * 1024)) {
        throw new Error("Cada foto pode ter até 2 MB.");
      }
      const data = new FormData(form);
      if (!photos.files.length) data.delete("fotos");
      const post = await request("/api/posts", { method: "POST", auth: true, body: data });
      location.assign(postLink(post.slug));
    });
  });
}
