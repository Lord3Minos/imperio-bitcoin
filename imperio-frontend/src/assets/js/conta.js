"use strict";

const SESSION_KEY = "imperio.session";
const statusText = document.getElementById("account-status");
const guest = document.getElementById("account-guest");
const member = document.getElementById("account-member");
const register = document.getElementById("register-form");
const login = document.getElementById("login-form");
const phrase = document.getElementById("new-mnemonic");
const phraseResult = document.getElementById("mnemonic-result");
const shares = document.getElementById("share-list");
const notices = document.getElementById("notification-list");

async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { method, headers, body: JSON.stringify(body) });
  if (response.ok) return response.status === 204 ? null : response.json();

  const detail = await response.json().catch(() => null);
  const error = new Error(detail?.detail || "Não foi possível concluir a operação.");
  error.status = response.status;
  throw error;
}

function showSession(token) {
  guest.hidden = Boolean(token);
  member.hidden = !token;
  if (!token) {
    shares.replaceChildren();
    notices.replaceChildren();
  }
}

function clearPhrase() {
  phrase.textContent = "";
  phraseResult.hidden = true;
}

function entry(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
}

function newsLink(slug, shareId) {
  const link = document.createElement("a");
  link.href = `post.html?${new URLSearchParams({ slug, scar: shareId })}`;
  link.textContent = slug;
  return link;
}

function showShares(items) {
  shares.replaceChildren();
  if (!items.length) shares.append(entry("Você ainda não compartilhou notícias."));
  for (const share of items) {
    const item = entry("");
    item.append(newsLink(share.slug, share.id), ` · ${share.views} visualizações`);
    if (share.parentId) {
      const source = document.createElement("small");
      source.textContent = ` · Link de origem ${share.parentId.slice(0, 8)}`;
      item.append(source);
    }
    shares.append(item);
  }
}

function showNotifications(items, token) {
  notices.replaceChildren();
  if (!items.length) notices.append(entry("Nenhuma notificação."));
  for (const notice of items) {
    const item = entry("Nova visualização de ");
    item.append(newsLink(notice.slug, notice.shareId), ` · ${new Date(notice.occurredAt).toLocaleString("pt-BR")}`);
    if (!notice.readAt) {
      const read = document.createElement("button");
      read.type = "button";
      read.className = "share-btn";
      read.textContent = "Marcar como lida";
      read.addEventListener("click", async () => {
        read.disabled = true;
        try {
          await request(`/api/notificacoes/${notice.id}/lida`, { method: "PATCH", token });
          read.replaceWith(document.createTextNode(" · Lida"));
        } catch (error) {
          statusText.textContent = error.message;
          read.disabled = false;
        }
      });
      item.append(" ", read);
    } else {
      item.append(" · Lida");
    }
    notices.append(item);
  }
}

async function refresh() {
  const token = sessionStorage.getItem(SESSION_KEY);
  showSession(token);
  if (!token) return;
  const [sharing, notifications] = await Promise.allSettled([
    request("/api/compartilhamentos/meus", { token }),
    request("/api/notificacoes", { token }),
  ]);
  if (sessionStorage.getItem(SESSION_KEY) !== token) return;
  if ([sharing, notifications].some(result => result.reason?.status === 401)) {
    sessionStorage.removeItem(SESSION_KEY);
    showSession(null);
    statusText.textContent = "Sua sessão expirou. Entre novamente.";
    return;
  }
  if (sharing.status === "fulfilled") showShares(sharing.value);
  else shares.replaceChildren(entry("Compartilhamentos indisponíveis."));
  if (notifications.status === "fulfilled") showNotifications(notifications.value, token);
  else notices.replaceChildren(entry("Notificações indisponíveis."));
}

function onSubmit(form, submit) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    statusText.textContent = "";
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (error) {
      statusText.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit(register, async body => {
  clearPhrase();
  const data = await request("/api/auth/cadastro", { method: "POST", body });
  phrase.textContent = data.mnemonic;
  phraseResult.hidden = false;
  login.elements.username.value = data.account.username;
  statusText.textContent = "Conta criada. Use a frase para entrar.";
});

onSubmit(login, async body => {
  const data = await request("/api/auth/login", { method: "POST", body });
  sessionStorage.setItem(SESSION_KEY, data.token);
  login.reset();
  clearPhrase();
  statusText.textContent = `Sessão iniciada como ${data.account.username}.`;
  await refresh();
});

document.getElementById("refresh-account").addEventListener("click", refresh);
document.getElementById("logout").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await request("/api/auth/logout", { method: "POST", token: sessionStorage.getItem(SESSION_KEY) });
    sessionStorage.removeItem(SESSION_KEY);
    showSession(null);
    statusText.textContent = "Sessão encerrada.";
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

refresh();
