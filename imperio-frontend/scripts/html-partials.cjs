const { readFileSync } = require("node:fs");
const { basename, resolve } = require("node:path");

const sections = [
  ["index.html", "Capa"],
  ["noticias.html", "Notícias"],
  ["debates.html", "Debates"],
  ["analises.html", "Análises Técnicas"],
  ["mercado.html", "Mercado"],
  ["biblioteca.html", "Biblioteca"],
];

function sectionSelector(page) {
  const current = sections.find(([url]) => url === page);
  return `<div class="section-selector" data-section-selector>
    <button type="button" class="section-toggle" aria-expanded="false" aria-controls="editorial-sections">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      Seções
    </button>
    ${current ? `<span class="section-current">${current[1]}</span>` : ""}
    <ul class="section-links" id="editorial-sections">
      ${sections.map(([url, label]) => `<li><a href="${url}"${url === page ? ' aria-current="page"' : ""}>${label}</a></li>`).join("\n      ")}
    </ul>
  </div>`;
}

module.exports = {
  name: "imperivm-html-partials",
  transformIndexHtml: {
    order: "pre",
    handler(html, { filename }) {
      return html.replace(/<!-- (section-selector|catalogue|bitcoin-terminal|site-footer) -->/g, (_, partial) => {
        if (partial === "section-selector") return sectionSelector(basename(filename));
        return readFileSync(resolve(__dirname, "../templates", partial + ".html"), "utf8").trim();
      });
    },
  },
};
