import legacyAuthors from "../content/authors.json";

const SESSION_KEY = "imperio.session";
const AVATAR = "/assets/img/logo.png";
const DATE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });
export const params = new URLSearchParams(location.search);
export const isUuid = value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function link(href, text, className) {
  const node = element("a", className, text);
  node.href = href;
  return node;
}

export function token() {
  return sessionStorage.getItem(SESSION_KEY);
}

export function storeSession(value) {
  sessionStorage.setItem(SESSION_KEY, value);
}

export async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  const currentToken = auth ? token() : null;
  if (currentToken) headers.Authorization = "Bearer " + currentToken;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(path, { method, headers, body: isForm ? body : JSON.stringify(body), cache: "no-store" });
  } catch {
    throw new Error("Não foi possível conectar ao portal. Tente novamente.");
  }
  if (response.ok) return response.status === 204 ? null : response.json();
  if (response.status === 401 && currentToken && token() === currentToken) {
    sessionStorage.removeItem(SESSION_KEY);
  }
  const detail = await response.json().catch(() => null);
  const error = new Error(detail?.detail || "Não foi possível concluir a operação.");
  error.status = response.status;
  throw error;
}

async function currentProfile() {
  if (!token()) return null;
  try {
    return await request("/api/perfis/me/resumo", { auth: true });
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

export const session = currentProfile();

export function loginLink() {
  return "conta.html?" + new URLSearchParams({ voltar: location.pathname + location.search });
}

export function afterLogin() {
  const value = params.get("voltar");
  if (value) {
    try {
      const destination = new URL(value, location.href);
      if (destination.origin === location.origin
          && /\/(noticias|autor|post|configuracoes|notificacoes)\.html$/.test(destination.pathname)) {
        return destination.pathname + destination.search + destination.hash;
      }
    } catch {
      // Um link antigo ou incompleto volta ao feed.
    }
  }
  if (params.has("noticia")) return postLink(params.get("noticia"), params.get("scar"));
  return "noticias.html";
}

export function legacyProfile(id) {
  return legacyAuthors.authors.find(author => author.id === id)
    || { id, name: id || "Imperivm Bitcoin", avatar: AVATAR };
}

export function profileLink(profile) {
  return "autor.html?" + new URLSearchParams(isUuid(profile.id) ? { id: profile.id } : { autor: profile.id || "imperivm" });
}

export function postLink(slug, shareId) {
  const query = new URLSearchParams({ slug });
  if (shareId) query.set("scar", shareId);
  return "post.html?" + query;
}

export function avatar(person, className = "avatar") {
  const photo = element("img", className);
  photo.src = person?.avatar || AVATAR;
  photo.alt = "";
  photo.addEventListener("error", () => { photo.src = AVATAR; }, { once: true });
  return photo;
}

export function dateText(value) {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime()) ? "" : DATE.format(date);
}

export function viewsText(number) {
  return new Intl.NumberFormat("pt-BR").format(number) + (number === 1 ? " visualização" : " visualizações");
}

export async function submit(form, status, action) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.textContent = "";
  try {
    await action();
  } catch (error) {
    status.textContent = error.status === 401 && !token() ? "Sua sessão expirou. Entre novamente." : error.message;
  } finally {
    button.disabled = false;
  }
}

const header = document.querySelector(".site-nav");
if (header) {
  const inner = element("div", "nav-inner");
  const brand = link("noticias.html", "", "brand");
  brand.setAttribute("aria-label", "Imperivm Bitcoin, notícias");
  brand.append(avatar(null, "brand-logo"), element("span", "", "Imperivm Bitcoin"));
  const actions = element("nav", "nav-actions");
  actions.setAttribute("aria-label", "Navegação principal");
  const news = link("noticias.html", "Notícias");
  if (document.body.dataset.page === "news") news.setAttribute("aria-current", "page");
  const guest = link("conta.html", "Entrar", "nav-entry");
  actions.append(news, guest);
  const feedback = element("p", "nav-feedback");
  feedback.setAttribute("role", "status");
  inner.append(brand, actions);
  header.append(inner, feedback);

  session.then(person => {
    if (!person) return;
    guest.remove();
    const notices = link("notificacoes.html", "Notificações");
    if (document.body.dataset.page === "notices") notices.setAttribute("aria-current", "page");
    const profile = link("autor.html?meu=1", "", "nav-profile");
    profile.setAttribute("aria-label", "Meu perfil");
    profile.append(avatar(person), element("span", "nav-profile-label", "Perfil"));
    const exit = element("button", "nav-exit", "Sair");
    exit.type = "button";
    exit.addEventListener("click", async () => {
      exit.disabled = true;
      feedback.textContent = "";
      try {
        await request("/api/auth/logout", { method: "POST", auth: true });
      } catch (error) {
        if (error.status !== 401) {
          feedback.textContent = error.message;
          exit.disabled = false;
          return;
        }
      }
      sessionStorage.removeItem(SESSION_KEY);
      location.assign("noticias.html");
    });
    actions.append(notices, profile, exit);
  }).catch(() => {
    guest.textContent = "Conta";
  });
}
