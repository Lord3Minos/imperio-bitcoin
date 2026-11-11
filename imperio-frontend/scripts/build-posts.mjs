import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import matter from "gray-matter";
import { marked } from "marked";

const ROOT = process.cwd();

// =========================
// Paths (compatíveis com seu Vite: publicDir = src)
// =========================
const CONTENT_DIR = path.join(ROOT, "src/content");
const POSTS_JSON = path.join(CONTENT_DIR, "posts.json");
const POSTS_MD_DIR = path.join(CONTENT_DIR, "posts");
const OUT_JSON = path.join(CONTENT_DIR, "posts.compiled.json");

// STRICT=1 => falha build em erros/missing (bom pra CI)
// STRICT=0 => só avisa e gera mesmo assim (bom pra dev)
const STRICT = process.env.STRICT === "1";

// =========================
// Helpers
// =========================
function logInfo(msg) {
    console.log(`\x1b[36m[build-posts]\x1b[0m ${msg}`); // cyan
}
function logWarn(msg) {
    console.warn(`\x1b[33m[build-posts]\x1b[0m ${msg}`); // yellow
}
function logErr(msg) {
    console.error(`\x1b[31m[build-posts]\x1b[0m ${msg}`); // red
}

function ensureDir(p) {
    if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function readJsonSafe(p) {
    if (!fs.existsSync(p)) {
        throw new Error(`Arquivo não encontrado: ${path.relative(ROOT, p)}`);
    }
    const raw = fs.readFileSync(p, "utf8");
    try {
        return JSON.parse(raw);
    } catch (e) {
        throw new Error(`JSON inválido em ${path.relative(ROOT, p)}: ${e.message}`);
    }
}

function fileExists(p) {
    try {
        fs.accessSync(p);
        return true;
    } catch {
        return false;
    }
}

function isNonEmptyString(v) {
    return typeof v === "string" && v.trim().length > 0;
}

function safeSlug(slug) {
    // aceita a-z 0-9 e hífen. (evita path traversal/espaco)
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

function normalizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    return tags
    .filter(t => isNonEmptyString(t))
    .map(t => t.trim());
}

function normalizeCategory(cat) {
    if (!isNonEmptyString(cat)) return "";
    return cat.trim().toLowerCase();
}

function isValidISODate(d) {
    if (!isNonEmptyString(d)) return false;
    const t = Date.parse(d);
    return !Number.isNaN(t);
}

// =========================
// marked configuration
// =========================
marked.setOptions({
    gfm: true,
    breaks: false,
    headerIds: true,
    mangle: false
});

// Sanitização simples (não é um sanitizer total, mas evita script)
// Se você quiser sanitização completa depois: DOMPurify no build via JSDOM (mais pesado).
function stripDangerousHtml(html) {
    return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .replace(/on\w+='[^']*'/gi, "");
}

// =========================
// Validation
// =========================
function validatePosts(posts) {
    const errors = [];
    const warnings = [];

    const slugMap = new Map();

    posts.forEach((p, idx) => {
        const where = `posts[${idx}]`;

        // required
        if (!isNonEmptyString(p.slug)) errors.push(`${where}: faltando "slug"`);
        if (!isNonEmptyString(p.title)) errors.push(`${where}: faltando "title"`);
        if (!isNonEmptyString(p.category)) errors.push(`${where}: faltando "category"`);
        if (!isNonEmptyString(p.publishedAt)) errors.push(`${where}: faltando "publishedAt"`);

        if (isNonEmptyString(p.slug) && !safeSlug(p.slug.trim())) {
            errors.push(`${where}: slug inválido "${p.slug}". Use: a-z0-9 e hífen.`);
        }

        if (isNonEmptyString(p.publishedAt) && !isValidISODate(p.publishedAt)) {
            errors.push(`${where}: publishedAt inválido "${p.publishedAt}" (use ISO 8601)`);
        }

        // duplicates
        if (isNonEmptyString(p.slug)) {
            const s = p.slug.trim();
            if (slugMap.has(s)) {
                errors.push(`${where}: slug duplicado "${s}" (já existe em ${slugMap.get(s)})`);
            } else {
                slugMap.set(s, where);
            }
        }

        // normalize hints
        if (p.tags && !Array.isArray(p.tags)) warnings.push(`${where}: "tags" deveria ser array`);
        if (p.readingMinutes && typeof p.readingMinutes !== "number") warnings.push(`${where}: "readingMinutes" deveria ser number`);
    });

    return { errors, warnings };
}

// =========================
// Compilation
// =========================
function compileOnePost(post) {
    const slug = post.slug.trim();
    const mdPath = path.join(POSTS_MD_DIR, `${slug}.md`);

    // Normalizações úteis
    const normalized = {
        ...post,
        slug,
        category: normalizeCategory(post.category),
        tags: normalizeTags(post.tags)
    };

    // missing markdown
    if (!fileExists(mdPath)) {
        const msg = `MD ausente: ${path.relative(ROOT, mdPath)} (slug: ${slug})`;
        if (STRICT) {
            return { ...normalized, _missing: true, _error: msg, contentHtml: "" };
        }
        return {
            ...normalized,
            contentHtml: `<p><em>Conteúdo ainda não disponível para este post.</em></p>`,
            _missing: true
        };
    }

    const raw = fs.readFileSync(mdPath, "utf8");
    const parsed = matter(raw); // frontmatter opcional

    // Converte markdown -> html
    let html = marked.parse(parsed.content || "");
    html = stripDangerousHtml(html);

    // Se quiser permitir sobrescrever metadados via frontmatter futuramente:
    // const fm = parsed.data || {};
    // ...fm

    return {
        ...normalized,
        contentHtml: html
    };
}

function main() {
    // base dirs
    if (!fs.existsSync(CONTENT_DIR)) {
        throw new Error(`CONTENT_DIR não existe: ${path.relative(ROOT, CONTENT_DIR)}`);
    }
    ensureDir(POSTS_MD_DIR);

    // read json
    const data = readJsonSafe(POSTS_JSON);
    const posts = Array.isArray(data.posts) ? data.posts : null;
    if (!posts) throw new Error(`Formato inválido: esperado { "posts": [...] } em ${path.relative(ROOT, POSTS_JSON)}`);

    // validate
    const { errors, warnings } = validatePosts(posts);

    warnings.forEach(w => logWarn(w));

    if (errors.length) {
        errors.forEach(e => logErr(e));
        if (STRICT) {
            process.exitCode = 1;
            throw new Error(`Falha de validação em posts.json (STRICT=1).`);
        } else {
            logWarn(`Validação encontrou erros, mas STRICT=0 — vou gerar mesmo assim.`);
        }
    }

    // compile
    const compiled = posts.map(compileOnePost);

    const missing = compiled.filter(p => p._missing).map(p => p.slug);
    const errored = compiled.filter(p => p._error).map(p => `${p.slug}: ${p._error}`);

    // write output
    fs.writeFileSync(OUT_JSON, JSON.stringify({ posts: compiled }, null, 2), "utf8");
    logInfo(`Gerado: ${path.relative(ROOT, OUT_JSON)} (posts: ${compiled.length})`);

    if (missing.length) {
        logWarn(`MD faltando para ${missing.length} post(s): ${missing.join(", ")}`);
    }

    if (errored.length) {
        errored.forEach(e => logErr(e));
        if (STRICT) {
            process.exitCode = 1;
            throw new Error(`Há posts com erro (STRICT=1).`);
        }
    }

    // sanity hint
    logInfo(`Teste rápido: abra /content/posts.compiled.json no navegador.`);
}

// Run
main();
