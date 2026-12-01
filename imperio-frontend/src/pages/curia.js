import { Marked } from "marked";

const renderer = {
  html() { return ""; },
  heading({ depth, tokens }) {
    const level = Math.min(depth + 2, 6);
    return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>`;
  },
  link({ tokens }) { return this.parser.parseInline(tokens); },
  image({ text }) {
    const caption = document.createElement("span");
    caption.textContent = text ? `[Imagem: ${text}]` : "[Imagem]";
    return caption.outerHTML;
  },
};
const markdown = new Marked({ renderer });

export function mountCuria(root, signal) {
  const byId = id => root.querySelector("#" + id);
  const editor = byId("curia-markdown");
  const fileInput = byId("curia-import");
  const workspace = root.querySelector(".curia-workspace");
  const preview = byId("curia-preview-content");
  const status = byId("curia-status");
  const draftKey = "imperivm.curia.draft.v1";
  let filename = "rascunho.md";

  function message(text, kind = "") {
    status.textContent = text;
    status.dataset.kind = kind;
  }

  function render() {
    const source = editor.value.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
    preview.innerHTML = source.trim() ? markdown.parse(source) : "<p>O rascunho está vazio.</p>";
  }

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (typeof draft?.markdown === "string") editor.value = draft.markdown;
    if (typeof draft?.filename === "string") filename = draft.filename;
  } catch {
    // O editor continua disponível durante a visita.
  }

  render();
  editor.addEventListener("input", render);

  fileInput.addEventListener("change", async () => {
    const [file] = fileInput.files;
    if (!file) return;
    try {
      if (!/\.(markdown|md)$/i.test(file.name) || file.size > 1024 * 1024) {
        message("Escolha um arquivo Markdown de até 1 MB.", "error");
        return;
      }
      if (editor.value.trim() && !window.confirm("Substituir o rascunho aberto pelo arquivo selecionado?")) return;
      const source = await file.text();
      if (signal.aborted) return;
      editor.value = source;
      filename = file.name;
      render();
      message("Arquivo importado.", "success");
    } catch {
      message("O arquivo não pôde ser lido.", "error");
    } finally {
      fileInput.value = "";
    }
  });

  byId("curia-save").addEventListener("click", () => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ markdown: editor.value, filename }));
      message("Rascunho salvo neste navegador.", "success");
    } catch {
      message("O navegador bloqueou o armazenamento. Use Exportar Markdown para guardar o rascunho.", "error");
    }
  });

  byId("curia-export").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([editor.value], { type: "text/markdown;charset=utf-8" }));
    const download = document.createElement("a");
    download.href = url;
    download.download = filename;
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message("Arquivo Markdown preparado para download.", "success");
  });

  const modes = [...root.querySelectorAll("[data-curia-mode]")];
  for (const control of modes) {
    control.addEventListener("click", () => {
      const mode = control.dataset.curiaMode;
      workspace.dataset.mode = mode;
      modes.forEach(button => button.setAttribute("aria-pressed", String(button === control)));
    });
  }
}
