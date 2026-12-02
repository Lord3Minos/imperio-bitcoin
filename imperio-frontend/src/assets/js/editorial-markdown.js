import { Marked } from "marked";

const markdown = new Marked({
  renderer: {
    html() {
      return "";
    },
  },
});

const allowed = new Set(
  "p h1 h2 h3 h4 h5 h6 strong em del blockquote pre code ol ul li hr br a img table thead tbody tr td th".split(" ")
);

const managedMedia =
  /^\/api\/editorial\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const staticImage =
  /^\/assets\/img\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|avif)$/i;

function externalImage(src) {
  try {
    const url = new URL(src);

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function editorialVideo(src) {
  try {
    const url = new URL(src);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    if (["www.youtube.com", "youtube.com", "youtu.be"].includes(url.hostname)) {
      const id = url.hostname === "youtu.be" ? url.pathname.slice(1) :
        url.pathname === "/watch" ? url.searchParams.get("v") : null;
      return /^[\w-]{11}$/.test(id || "") ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (["vimeo.com", "www.vimeo.com"].includes(url.hostname) && /^\/\d{1,12}$/.test(url.pathname))
      return `https://player.vimeo.com/video${url.pathname}`;
  } catch {
    return null;
  }
  return null;
}

async function privateImage(img, src, signal) {
  const token = sessionStorage.getItem("imperio.session");

  if (!token) return;

  try {
    const response = await fetch(src + "/draft", {
      headers: {
        Authorization: "Bearer " + token
      },
      cache: "no-store",
      signal
    });

    if (!response.ok || !["image/png", "image/jpeg"].includes(response.headers.get("Content-Type"))) {
      throw new Error("Imagem indisponivel.");
    }

    const blob = await response.blob();

    if (signal?.aborted || sessionStorage.getItem("imperio.session") !== token) return;

    const url = URL.createObjectURL(blob);

    const release = () => {
      URL.revokeObjectURL(url);
      signal?.removeEventListener("abort", release);
    };

    img.addEventListener("load", release, { once: true });
    img.addEventListener("error", release, { once: true });
    signal?.addEventListener("abort", release, { once: true });

    img.src = url;

  } catch {
    if (!signal?.aborted) {
      img.title = "Nao foi possivel carregar a imagem privada.";
    }
  }
}

export function configureEditorialImage(
  img, src, options = {}
) {
  const managed = managedMedia.test(src);

  if (
    !managed &&
    !staticImage.test(src) &&
    !externalImage(src)
  ) {
    return false;
  }

  img.decoding = "async";
  img.referrerPolicy = "no-referrer";

  if (managed && options.privateMedia) {
    img.loading = "eager";
    void privateImage(img, src, options.signal);
  } else {
    img.loading = "lazy";
    img.src = src;
  }

  return true;
}

function clean(node, options) {
  if (node.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(node.textContent);
  }

  const name = node.localName;

  const element = allowed.has(name)
    ? document.createElement(name)
    : document.createDocumentFragment();

  if (name === "a") {
    const href = node.getAttribute("href") || "";
    const video = node.getAttribute("title") === "video" && editorialVideo(href);
    if (video) {
      const frame = document.createElement("iframe");
      frame.className = "editorial-video";
      frame.src = video;
      frame.title = node.textContent || "Vídeo editorial";
      frame.loading = "lazy";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      frame.allowFullscreen = true;
      return frame;
    }

    try {
      const url = new URL(href, location.href);

      if (["https:", "http:"].includes(url.protocol)) {
        element.href = url.href;
      }
    } catch {
      // Preserve the visible link text.
    }
  }

  if (name === "img") {
    const src = node.getAttribute("src") || "";
    const alt = node.getAttribute("alt") || "";

    element.alt = alt;

    if (!configureEditorialImage(element, src, options)) {
      return document.createTextNode(alt);
    }
  }

  for (const child of node.childNodes) {
    element.append(clean(child, options));
  }

  return element;
}

export function renderMarkdown(source, options = {}) {
  const template = document.createElement("template");
  template.innerHTML = markdown.parse(source);

  return clean(template.content, options);
}
