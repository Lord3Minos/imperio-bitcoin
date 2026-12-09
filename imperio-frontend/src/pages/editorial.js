import {
  avatar, dateText, element, isUuid, legacyProfile, link, loginLink, params, postLink,
  request, session, submit, viewsText,
} from "./portal.js";
import { feedItem, mountComposer } from "./publicacoes.js";

const status = document.querySelector("[data-status]");
const list = document.querySelector("[data-publications]");
const page = document.body.dataset.page;

async function archive() {
  const response = await fetch("/content/posts.compiled.json");
  if (!response.ok) throw new Error("O acervo está indisponível no momento.");
  return (await response.json()).posts;
}

function render(items, person, counts = new Map(), empty = "Ainda não há publicações.") {
  list.replaceChildren(...items.map(item => feedItem(item, person, {
    views: !item.shareId ? counts.get(item.post.slug) : undefined,
  })));
  if (!items.length) list.append(element("p", "empty", empty));
}

async function news() {
  const person = await session.catch(() => null);
  if (person) mountComposer(document.querySelector("[data-compose]"));
  try {
    render(await request("/api/feed"), person);
    status.textContent = "";
  } catch {
    const posts = (await archive()).filter(post => post.category === "noticias");
    posts.sort((first, second) => Date.parse(second.publishedAt) - Date.parse(first.publishedAt));
    render(posts.map(post => ({ post })), null);
    status.textContent = "Mostrando o acervo enquanto o Editorial está indisponível.";
  }
}

async function detail() {
  const slug = params.get("slug");
  if (!slug || slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Notícia não encontrada.");
  let post;
  let online = true;
  try {
    post = await request("/api/posts/" + encodeURIComponent(slug));
  } catch (error) {
    post = (await archive().catch(() => [])).find(entry => entry.slug === slug);
    if (!post) throw error;
    online = false;
  }
  document.title = post.title + " — Imperivm Bitcoin";
  const requestedShare = params.get("scar");
  const [person, author, shared] = await Promise.all([
    online ? session.catch(() => null) : null,
    isUuid(post.authorAccountId) ? request("/api/perfis/" + post.authorAccountId + "/resumo").catch(() => null) : null,
    online && isUuid(requestedShare) ? request("/api/compartilhamentos/" + requestedShare).catch(() => null) : null,
  ]);
  const matchingShare = shared?.slug === slug ? shared : null;
  const shareId = online && isUuid(requestedShare) && (!shared || matchingShare) ? requestedShare : null;
  const actor = matchingShare
    ? await request("/api/perfis/" + matchingShare.ownerId + "/resumo").catch(() => null)
    : null;
  list.append(feedItem({ post, author, actor, shareId, date: matchingShare?.sharedAt },
    person, { full: true }));
  if (requestedShare && !shareId) status.textContent = "Exibindo a notícia original.";
  else status.textContent = "";
}

async function requireProfile() {
  const person = await session;
  if (!person) location.replace(loginLink());
  return person;
}

async function profile() {
  const person = await session.catch(() => null);
  const legacy = params.get("autor") || params.get("slug");
  const ownRoute = params.has("meu") || (!params.has("id") && !legacy);
  const key = params.get("id");
  if (ownRoute && !person) {
    await requireProfile();
    return;
  }
  if (!ownRoute && params.has("id") && !isUuid(key)) throw new Error("Perfil não encontrado.");
  const id = ownRoute ? person.id : key;
  const own = Boolean(person && person.id === id);
  let data;
  let items;
  if (id) {
    if (own) {
      await request("/api/compartilhamentos/meus", { auth: true }).catch(() => null);
      data = await request("/api/perfis/me", { auth: true });
    } else {
      data = await request("/api/perfis/" + id);
    }
    items = await request("/api/feed?" + new URLSearchParams({ autor: id }));
  } else {
    const catalog = await request("/api/feed").catch(async () => (await archive())
      .filter(post => post.category === "noticias").map(post => ({ post })));
    items = catalog.filter(item => !item.shareId && item.post.authorId === legacy);
    if (!items.length) throw new Error("Perfil não encontrado.");
    data = { profile: legacyProfile(legacy), posts: [], totalViews: null };
  }

  const header = document.querySelector("[data-profile]");
  const details = data.profile;
  document.title = details.name + " — Imperivm Bitcoin";
  header.querySelector("[data-avatar]").replaceWith(avatar(details, "profile-avatar"));
  header.querySelector("[data-name]").textContent = details.name;
  header.querySelector("[data-username]").textContent = details.username ? "@" + details.username : "";
  header.querySelector("[data-bio]").textContent = details.bio || "";
  const published = items.filter(item => !item.shareId).length;
  const shared = items.length - published;
  const stats = header.querySelector("[data-stats]");
  stats.append(element("span", "", published + (published === 1 ? " publicação" : " publicações")),
    element("span", "", shared + (shared === 1 ? " compartilhamento" : " compartilhamentos")));
  if (data.totalViews != null) stats.append(element("span", "", viewsText(data.totalViews)));
  if (own) {
    header.querySelector("[data-settings]").hidden = false;
    mountComposer(header.querySelector("[data-compose]"));
  }
  header.hidden = false;

  const counts = new Map(data.posts.map(item => [item.post.slug, item.views]));
  const filters = document.querySelector("[data-profile-tabs]");
  filters.hidden = false;
  const buttons = filters.querySelectorAll("button");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      buttons.forEach(tab => tab.setAttribute("aria-pressed", String(tab === button)));
      const subset = items.filter(item => button.value === "all" || (button.value === "shared") === Boolean(item.shareId));
      render(subset, person, counts, "Nenhuma publicação nesta seção.");
    });
  }
  render(items, person, counts);
  status.textContent = "";
}

async function settings() {
  const person = await requireProfile();
  if (!person) return;
  const forms = document.querySelector("[data-settings-forms]");
  const profileForm = forms.querySelector("[data-profile-form]");
  const photoForm = forms.querySelector("[data-photo-form]");
  profileForm.elements.namedItem("name").value = person.name;
  profileForm.elements.namedItem("bio").value = person.bio;
  const portrait = avatar(person, "profile-avatar");
  photoForm.querySelector("[data-avatar]").replaceWith(portrait);
  forms.hidden = false;
  status.textContent = "";
  profileForm.addEventListener("submit", event => {
    event.preventDefault();
    submit(profileForm, status, async () => {
      await request("/api/perfis/me", {
        method: "PUT", auth: true, body: Object.fromEntries(new FormData(profileForm)),
      });
      status.textContent = "Perfil salvo.";
    });
  });
  photoForm.addEventListener("submit", event => {
    event.preventDefault();
    submit(photoForm, status, async () => {
      const updated = await request("/api/perfis/me/foto", {
        method: "PUT", auth: true, body: new FormData(photoForm),
      });
      const photo = updated.avatar + "?v=" + Date.now();
      portrait.src = photo;
      document.querySelector(".nav-profile img").src = photo;
      photoForm.reset();
      status.textContent = "Foto atualizada.";
    });
  });
}

async function notices() {
  const person = await requireProfile();
  if (!person) return;
  const dashboard = document.querySelector("[data-inbox]");
  const messages = dashboard.querySelector("[data-notice-list]");
  const metrics = dashboard.querySelector("[data-metrics]");
  const refresh = dashboard.querySelector("[data-refresh]");
  dashboard.hidden = false;

  function noticeItem(notice) {
    const item = element("li", "notice");
    if (!notice.readAt) item.classList.add("unread");
    item.append(element("strong", "", notice.title || "Nova visualização"),
      element("time", "muted", dateText(notice.occurredAt)));
    if (notice.message) item.append(element("p", "", notice.message));
    const actions = element("div", "notice-actions");
    if (notice.slug) {
      const share = ["POST_SHARED", "SHARE_VIEWED"].includes(notice.type) ? notice.referenceId : null;
      actions.append(link(postLink(notice.slug, share), "Ver notícia", "button secondary"));
    }
    if (!notice.readAt) {
      const read = element("button", "button secondary", "Marcar como lida");
      read.type = "button";
      read.addEventListener("click", async () => {
        read.disabled = true;
        status.textContent = "";
        try {
          await request("/api/notificacoes/" + notice.id + "/lida", { method: "PATCH", auth: true });
          item.classList.remove("unread");
          read.remove();
        } catch (error) {
          status.textContent = error.message;
          read.disabled = false;
        }
      });
      actions.append(read);
    }
    if (actions.childNodes.length) item.append(actions);
    return item;
  }

  async function load() {
    refresh.disabled = true;
    status.textContent = "";
    const [inbox, profileStats] = await Promise.allSettled([
      request("/api/notificacoes", { auth: true }),
      request("/api/perfis/me", { auth: true }),
    ]);
    if ([inbox, profileStats].some(result => result.reason?.status === 401)) {
      location.replace(loginLink());
      return;
    }
    if (inbox.status === "fulfilled") {
      messages.replaceChildren(...inbox.value.map(noticeItem));
      if (!inbox.value.length) messages.append(element("li", "empty", "O seu histórico de notificações está vazio."));
    } else {
      status.textContent = inbox.reason.message;
    }
    if (profileStats.status === "fulfilled") {
      const { posts, totalViews } = profileStats.value;
      metrics.replaceChildren(element("strong", "", viewsText(totalViews) + " no total"));
      const counts = element("ul", "metric-list");
      for (const { post, views } of posts) {
        const row = element("li");
        row.append(link(postLink(post.slug), post.title), element("span", "muted", viewsText(views)));
        counts.append(row);
      }
      if (counts.childNodes.length) metrics.append(counts);
    } else {
      metrics.textContent = "Visualizações indisponíveis no momento.";
    }
    refresh.disabled = false;
  }
  refresh.addEventListener("click", load);
  await load();
}

const screens = { news, detail, profile, settings, notices };
screens[page]().catch(error => { status.textContent = error.message; });
