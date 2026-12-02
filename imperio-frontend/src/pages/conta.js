import { HDNodeWallet, Mnemonic, randomBytes } from "ethers";
import { loadCompiledPosts } from "../assets/js/script.js";

const SESSION_KEY = "imperio.session";

export function mountAccount(root, signal) {
  const byId = id => root.querySelector("#" + id);
  const statusText = byId("account-status");
  const guest = byId("account-guest");
  const member = byId("account-member");
  const register = byId("register-form");
  const login = byId("login-form");
  const authButtons = [register, login].map(form => form.querySelector("button"));
  const refreshButton = byId("refresh-account");
  const shareStatus = byId("share-status");
  const noticeStatus = byId("notification-status");
  const articleTitles = new Map();
  const noticeDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

  function feedback(message, kind = "") {
    statusText.textContent = message;
    statusText.dataset.kind = kind;
  }

  function panelStatus(element, message, state = "") {
    element.textContent = message;
    element.dataset.state = state;
  }
  const phrase = byId("new-mnemonic");
  const phraseResult = byId("mnemonic-result");
  const shares = byId("share-list");
  const notices = byId("notification-list");
  let pendingCredential;
  let refreshingToken;

  async function request(path, { method = "GET", body, token } = {}) {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(path, { method, headers, body: JSON.stringify(body), signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
    if (response.ok) {
      const data = response.status === 204 ? null : await response.json();
      signal.throwIfAborted();
      return data;
    }

    const detail = await response.json().catch(() => null);
    const error = new Error(detail?.detail || "Não foi possível concluir a operação.");
    error.status = response.status;
    throw error;
  }

  function showSession(token) {
    guest.hidden = Boolean(token);
    member.hidden = !token;
    if (!token) {
      byId("institution-profile").replaceChildren();
      byId("institution-tools").replaceChildren();
      byId("application-state").textContent = "";
      byId("institution-status").textContent = "";
      shares.replaceChildren();
      notices.replaceChildren();
    }
  }

  function clearPhrase() {
    phrase.textContent = "";
    phraseResult.hidden = true;
  }

  function newPhrase(username, operation) {
    const name = username.trim().toLowerCase();
    if (pendingCredential?.username !== name || pendingCredential?.operation !== operation) {
      clearPhrase();
      pendingCredential = { username: name, operation, mnemonic: Mnemonic.entropyToPhrase(randomBytes(16)) };
    }
    return pendingCredential.mnemonic;
  }

  async function signChallenge(username, wallet) {
    const { nonce, message } = await request("/api/auth/desafio", { method: "POST", body: { username } });
    return { nonce, signature: wallet.signMessageSync(message) };
  }

  async function saveCredential(operation, username, legacyMnemonic) {
    const mnemonic = newPhrase(username, operation);
    const wallet = HDNodeWallet.fromPhrase(mnemonic, "", "m");
    const proof = await signChallenge(username, wallet);
    phrase.textContent = mnemonic;
    phraseResult.hidden = false;
    const { account } = await request(`/api/auth/${operation}`, {
      method: "POST",
      body: { username, publicAddress: wallet.address, ...proof, mnemonic: legacyMnemonic },
    });
    pendingCredential = undefined;
    return account;
  }

  function entry(text) {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }

  function newsLink(slug, shareId) {
    const link = document.createElement("a");
    link.href = `post.html?${new URLSearchParams({ slug, scar: shareId })}`;
    link.dataset.articleSlug = slug;
    link.textContent = articleTitles.get(slug) || slug.replaceAll("-", " ");
    return link;
  }

  function showShares(items) {
    shares.replaceChildren();
    panelStatus(shareStatus, items.length ? "" : "Você ainda não compartilhou notícias.");
    for (const share of items) {
      const item = entry("");
      const metrics = document.createElement("dl");
      metrics.className = "share-metrics";
      for (const [label, value] of [["Visualizações diretas", share.views], ["Total da cadeia", share.totalViews]]) {
        const metric = document.createElement("div");
        const term = document.createElement("dt");
        const amount = document.createElement("dd");
        term.textContent = label;
        amount.textContent = value == null ? "Indisponível" : value.toLocaleString("pt-BR");
        amount.classList.toggle("metric-unavailable", value == null);
        metric.append(term, amount);
        metrics.append(metric);
      }
      item.append(newsLink(share.slug, share.id), metrics);
      if (share.parentId) {
        const source = document.createElement("small");
        source.textContent = `Link de origem ${share.parentId.slice(0, 8)}`;
        item.append(source);
      }
      shares.append(item);
    }
  }

  function showNotifications(items, token) {
    notices.replaceChildren();
    let unread = items.filter(notice => !notice.readAt).length;
    const updateCount = () => {
      if (!items.length) panelStatus(noticeStatus, "Nenhuma notificação.");
      else {
        const received = items.length === 1 ? "1 notificação recebida" : `${items.length} notificações recebidas`;
        const pending = unread === 1 ? "1 não lida" : `${unread} não lidas`;
        panelStatus(noticeStatus, `${received} · ${pending}.`);
      }
    };
    updateCount();
    for (const notice of items) {
      const labels = { ADMISSION_SUBMITTED: "Candidatura recebida", ADMISSION_APPROVED: "Candidatura aprovada",
        ADMISSION_REJECTED: "Candidatura rejeitada", EDITORIAL_CREDENTIAL_GRANTED: "Credencial editorial concedida",
        EDITORIAL_CREDENTIAL_REVOKED: "Credencial editorial revogada", ARTICLE_PUBLISHED: "Artigo publicado" };
      const item = entry(labels[notice.type] || "Nova visualização de ");
      const received = new Date(notice.occurredAt);
      if (notice.shareId) item.append(newsLink(notice.slug, notice.shareId));
      else if (notice.type === "ARTICLE_PUBLISHED") {
        const link = document.createElement("a"); link.href = "post.html?slug=" + encodeURIComponent(notice.slug);
        link.textContent = articleTitles.get(notice.slug) || notice.slug;
        item.append(" · ", link);
      }
      const metadata = document.createElement("p");
      metadata.className = "account-metrics";
      if (Number.isFinite(received.getTime())) {
        const time = document.createElement("time");
        time.dateTime = received.toISOString();
        time.textContent = noticeDate.format(received);
        metadata.append(time, " · ");
      }
      const state = document.createElement("span");
      state.textContent = notice.readAt ? "Lida" : "Não lida";
      metadata.append(state);
      item.append(metadata);

      if (!notice.readAt) {
        const read = document.createElement("button");
        read.type = "button";
        read.className = "share-btn";
        read.textContent = "Marcar como lida";
        read.addEventListener("click", async () => {
          read.disabled = true;
          try {
            await request(`/api/notificacoes/${notice.id}/lida`, { method: "PATCH", token });
            if (sessionStorage.getItem(SESSION_KEY) !== token || !item.isConnected) return;
            state.textContent = "Lida";
            read.remove();
            unread -= 1;
            updateCount();
            feedback("Notificação marcada como lida.", "success");
            item.tabIndex = -1;
            item.focus();
          } catch (error) {
            if (signal.aborted || sessionStorage.getItem(SESSION_KEY) !== token) return;
            if (error.status === 401) expireSession();
            else feedback("Não foi possível marcar como lida. Tente novamente.", "error");
            read.disabled = false;
          }
        });
        item.append(read);
      }
      notices.append(item);
    }
  }

  function showInstitution(member) {
    byId("institution-status").textContent = member.publicName + " · " + member.rank;
    const profile = byId("institution-profile");
    profile.textContent = "Usuário " + member.username + " · " + (member.rank === "CIVIS" ? "Sem credencial editorial" : "Credencial editorial ativa") +
      (member.areas.length ? " · Áreas: " + member.areas.join(", ") : "") + " · Permissões: " + member.permissions.join(", ");
    const tools = byId("institution-tools");
    const items = [["Edital", "edictum"]];

    if (member.authorId) {
      items.unshift([
        "Meu perfil público",
        "autor.html?slug=" + encodeURIComponent(member.authorId)
      ]);
    }

    if (member.rank === "IMPERATOR") {
      items.unshift([
        "Perfil institucional",
        "autor.html?slug=imperivm"
      ]);
    }
    if (member.rank === "CIVIS") items.push(["Candidatura e convite", "admissao"]);
    else items.push(["Criar artigo", "officium"], ["Rascunhos e publicações", "publicacoes"]);
    if (member.rank === "IMPERATOR") items.push(["Administração institucional", "administracao"]);
    tools.replaceChildren(...items.map(([label, id]) => {
      const link = document.createElement("a");
      link.href = id.startsWith("autor.html?")
        ? id
        : "curia.html#" + id;
      link.textContent = label;
      return link;
    }));
  }

  function expireSession() {
    sessionStorage.removeItem(SESSION_KEY);
    showSession(null);
    const lead = login.elements.username;
    lead.focus();
    feedback("Sua sessão expirou. Entre novamente.", "error");
  }

  async function loadPanel(path, token, status, render, errorMessage) {
    try {
      const items = await request(path, { token });
      if (signal.aborted || sessionStorage.getItem(SESSION_KEY) !== token) return;
      render(items, token);
    } catch (error) {
      if (signal.aborted || sessionStorage.getItem(SESSION_KEY) !== token) return;
      if (error.status === 401) expireSession();
      else panelStatus(status, errorMessage, "error");
    }
  }

  async function refresh() {
    const token = sessionStorage.getItem(SESSION_KEY);
    if (token && refreshingToken === token) return;
    const fromNotifications = location.hash === "#notificacoes";
    showSession(token);
    if (!token) {
      if (fromNotifications) feedback("Entre para ver suas notificações.");
      return;
    }

    refreshingToken = token;
    refreshButton.disabled = true;
    panelStatus(shareStatus, "Carregando compartilhamentos…");
    panelStatus(noticeStatus, "Carregando notificações…");
    try {
      await Promise.all([
        loadPanel("/api/editorial/me", token, byId("institution-status"), showInstitution, "Identidade editorial indisponível."),
        loadPanel("/api/editorial/admission/applications/me", token, byId("application-state"), items => {
          const states = { PENDING: "em avaliação", APPROVED: "aprovada", REJECTED: "rejeitada", WITHDRAWN: "retirada" };
          byId("application-state").textContent = items.length ? "Candidatura " + states[items[0].status] : "Sem candidatura registrada.";
        }, "Consulta de candidaturas indisponível."),
        loadPanel("/api/compartilhamentos/meus", token, shareStatus, showShares, "Compartilhamentos indisponíveis. Use Atualizar para tentar novamente."),
        loadPanel("/api/notificacoes", token, noticeStatus, showNotifications, "Notificações indisponíveis. Use Atualizar para tentar novamente."),
      ]);
      if (!signal.aborted && fromNotifications && sessionStorage.getItem(SESSION_KEY) === token) {
        notices.closest("section").scrollIntoView({ block: "nearest" });
      }
    } finally {
      if (refreshingToken === token) {
        refreshingToken = undefined;
        refreshButton.disabled = false;
      }
    }
  }

  function onSubmit(form, submit) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector("button");
      const label = button.textContent;
      const fieldError = form.querySelector("[data-state=error]");
      const field = form === login ? login.elements.mnemonic : register.elements.username;
      authButtons.forEach(control => { control.disabled = true; });
      button.textContent = "Aguarde…";
      field.removeAttribute("aria-invalid");
      fieldError.hidden = true;
      feedback("");
      try {
        await submit(Object.fromEntries(new FormData(form)));
      } catch (error) {
        if (signal.aborted) return;
        if (error.field) {
          fieldError.textContent = error.message;
          fieldError.hidden = false;
          field.setAttribute("aria-invalid", "true");
          field.focus();
        } else {
          feedback(error.name === "TimeoutError" ? "O serviço demorou a responder. Tente novamente." : error.message, "error");
        }
      } finally {
        button.textContent = label;
        authButtons.forEach(control => { control.disabled = false; });
      }
    });
  }

  onSubmit(register, async ({ username }) => {
    const account = await saveCredential("cadastro", username);
    login.elements.username.value = account.username;
    feedback("Conta criada. Use a frase para entrar.", "success");
    byId("mnemonic-heading").focus();
  });

  onSubmit(login, async ({ username, mnemonic }) => {
    const normalized = mnemonic.trim().toLowerCase().replace(/\s+/g, " ");
    const wordCount = normalized.split(" ").length;
    if (wordCount === 22) {
      const account = await saveCredential("migracao", username, normalized);
      login.elements.username.value = account.username;
      login.elements.mnemonic.value = "";
      feedback("Conta atualizada. Guarde a nova frase de 12 palavras e entre com ela.", "success");
      byId("mnemonic-heading").focus();
      return;
    }
    if (wordCount !== 12 || !Mnemonic.isValidMnemonic(normalized)) {
      throw Object.assign(new Error("Frase mnemônica inválida."), { field: "mnemonic" });
    }
    const wallet = HDNodeWallet.fromPhrase(normalized, "", "m");
    const proof = await signChallenge(username, wallet);
    const data = await request("/api/auth/login", { method: "POST", body: { username, ...proof } });
    sessionStorage.setItem(SESSION_KEY, data.token);
    login.reset();
    pendingCredential = undefined;
    clearPhrase();
    feedback(`Sessão iniciada como ${data.account.username}.`, "success");
    showSession(data.token);
    byId(location.hash === "#notificacoes" ? "notification-heading" : "account-heading").focus();
    await refresh();
  });

  refreshButton.addEventListener("click", refresh);
  byId("logout").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await request("/api/auth/logout", { method: "POST", token: sessionStorage.getItem(SESSION_KEY) });
      sessionStorage.removeItem(SESSION_KEY);
      showSession(null);
      feedback("Sessão encerrada.", "success");
      login.elements.username.focus();
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 401) expireSession();
      else feedback(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  loadCompiledPosts(signal).then(posts => {
      if (signal.aborted) return;
      for (const post of posts) articleTitles.set(post.slug, post.title);
      root.querySelectorAll("[data-article-slug]").forEach(link => {
        link.textContent = articleTitles.get(link.dataset.articleSlug) || link.textContent;
      });
    }).catch(() => { /* As listas continuam navegáveis com os slugs. */ });
  root.addEventListener("imperivm:fragment", () => {
    if (location.hash === "#notificacoes" && !sessionStorage.getItem(SESSION_KEY)) {
      feedback("Entre para ver suas notificações.");
    }
  }, { signal });
  return refresh();
}
