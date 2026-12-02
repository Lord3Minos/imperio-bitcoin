import { Marked } from "marked";

const markdown = new Marked({
  renderer: {
    html() {
      return "";
    },
  },
});
const allowed = new Set(
  "p h1 h2 h3 h4 h5 h6 strong em del blockquote pre code ol ul li hr br a img table thead tbody tr td th".split(
    " ",
  ),
);

function clean(node) {
  if (node.nodeType === Node.TEXT_NODE)
    return document.createTextNode(node.textContent);
  const name = node.localName;
  const element = allowed.has(name)
    ? document.createElement(name)
    : document.createDocumentFragment();
  if (name === "a") {
    const href = node.getAttribute("href") || "";
    try {
      const url = new URL(href, location.href);
      if (["https:", "http:"].includes(url.protocol)) element.href = url.href;
    } catch {
      /* Conteúdo do link continua legível. */
    }
  }
  if (name === "img") {
    const src = node.getAttribute("src") || "";
    if (
      !/^\/assets\/img\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|avif)$/i.test(
        src,
      )
    )
      return document.createTextNode(node.getAttribute("alt") || "");
    element.src = src;
    element.alt = node.getAttribute("alt") || "";
    element.loading = "lazy";
  }
  for (const child of node.childNodes) element.append(clean(child));
  return element;
}

export function renderMarkdown(source) {
  const template = document.createElement("template");
  template.innerHTML = markdown.parse(source);
  return clean(template.content);
}
