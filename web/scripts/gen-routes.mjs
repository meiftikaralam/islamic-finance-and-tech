#!/usr/bin/env node
// Scans content/ and writes src/generated/routes.json + src/generated/search.json.
// Run: npm run gen:routes  (also runs automatically before prerender)
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "fs";
import { join, basename, dirname } from "path";
import matter from "gray-matter";

const ROOT = new URL("../..", import.meta.url).pathname;
const OUT = join(ROOT, "web", "src", "generated");
mkdirSync(OUT, { recursive: true });

const fm = (p) => matter(readFileSync(p, "utf-8")).data;
const mdFiles = (dir) => readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
// Full parse (frontmatter + body) for content.json — parsed here in Node so the
// browser bundle never needs gray-matter (it uses Node's Buffer and crashes
// client-side hydration, blanking every page that loads markdown).
const parseDoc = (p) => {
  const { data, content } = matter(readFileSync(p, "utf-8"));
  return { frontmatter: data, body: content };
};

const routes = [];
const search = [];
const addSearch = (title, url, type, excerpt) =>
  search.push({ title, url, type, excerpt: (excerpt || "").slice(0, 160) });

// --- static pages ---
const statics = [
  ["/", "home", "Islamic Finance Blog | Daily Islamic Finance Lessons",
    "Islamic finance blog with daily lessons in simple words: Islamic banking, sukuk, halal investing and fintech news, a glossary, and AAOIFI standards explained."],
  ["/newsletters.html", "newsletters", "Daily Newsletters — Islamic Finance and Technology",
    "The daily newsletter archive: every edition of the Islamic Finance Daily Brief, with source links, plain-English explainers, and one new concept each day."],
  ["/posts.html", "posts", "Posts — Islamic Finance and Technology",
    "Essays, experiments and beginner guides on Islamic finance and technology: sukuk, halal ETFs, robo-advisors, private markets and stock analysis, in simple words."],
  ["/about.html", "page", "About Iftikar — Islamic Finance and Technology",
    "About Iftikar: Amazon payment engineer and Islamic finance researcher, writing plain-English lessons on Islamic banking, sukuk and halal investing."],
  ["/events.html", "page", "Upcoming Islamic Finance Events in the USA",
    "Islamic finance and Muslim business events in the USA, with dates, venues and links to register: conventions, conferences and summits."],
  ["/playbook/index.html", "page", "How it's made — Islamic Finance and Technology",
    "The open playbook behind this site — sources, rules, and process."],
  ["/aaoifi/index.html", "aaoifi-index", "AAOIFI Standards in Simple English",
    "All 62 AAOIFI Shariah Standards in plain, simple English: what each standard covers, its key rules, and an everyday example. Free for learning and teaching."],
  ["/glossary/index.html", "glossary", "Glossary — Islamic Finance and Technology",
    "Companies and concepts from the daily newsletter, explained in simple words: Islamic banks, fintech firms, sukuk, takaful, and the key terms behind them."],
];
for (const [path, kind, title, description] of statics) {
  const slug = kind === "page" ? (basename(path, ".html") === "index" ? basename(dirname(path)) : basename(path, ".html")) : undefined;
  routes.push({ path, kind, slug, title, description });
  addSearch(title, path, "Page", description);
}

// --- editions ---
const editionDocs = [];
for (const f of mdFiles(join(ROOT, "content", "editions"))) {
  const slug = basename(f, ".md");
  const d = fm(join(ROOT, "content", "editions", f));
  routes.push({ path: `/editions/${slug}.html`, kind: "edition", slug, title: d.title, description: d.description, date: d.date });
  addSearch(d.title, `/editions/${slug}.html`, "Newsletter edition", d.description);
  editionDocs.push({ slug, ...parseDoc(join(ROOT, "content", "editions", f)) });
}

// --- posts ---
const postSlugs = { "sukuk-guide": 1, "shariah-etf-guide": 1, "ai-persona-stock-analysis": 1, "zoya-finance-api": 1 };
const postDocs = [];
for (const f of mdFiles(join(ROOT, "content", "posts"))) {
  const slug = basename(f, ".md");
  const d = fm(join(ROOT, "content", "posts", f));
  routes.push({ path: `/lab/${slug}.html`, kind: "post", slug, title: d.title, description: d.description, date: d.date });
  addSearch(d.title, `/lab/${slug}.html`, "Post", d.description);
  postDocs.push({ slug, ...parseDoc(join(ROOT, "content", "posts", f)) });
}

// --- pages (about, playbook) ---
const pageDocs = [];
for (const f of mdFiles(join(ROOT, "content", "pages"))) {
  const slug = basename(f, ".md");
  pageDocs.push({ slug, ...parseDoc(join(ROOT, "content", "pages", f)) });
}

// --- AAOIFI standards (individual pages — one per standard for SEO/agents) ---
const stdDir = join(ROOT, "aaoifi-educational-kb", "standards");
const standardDocs = [];
for (const f of mdFiles(stdDir)) {
  const slug = basename(f, ".md");
  const d = fm(join(stdDir, f));
  const title = `SS ${d.ss}: ${d.title} — AAOIFI in Simple English`;
  const description = d.one_line || `AAOIFI Shariah Standard ${d.ss} explained in simple English.`;
  routes.push({ path: `/aaoifi/${slug}.html`, kind: "aaoifi-standard", slug, title, description, ss: d.ss });
  addSearch(title, `/aaoifi/${slug}.html`, "AAOIFI Standard", description);
  standardDocs.push({ slug, ...parseDoc(join(stdDir, f)) });
}

// --- glossary entries into search ---
const glossary = JSON.parse(readFileSync(join(ROOT, "content", "glossary-data.json"), "utf-8"));
for (const e of glossary) {
  const anchor = e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  addSearch(e.name, `/glossary/index.html#${anchor}`, `Glossary: ${e.type}`, e.description);
}

routes.sort((a, b) => a.path.localeCompare(b.path));
writeFileSync(join(OUT, "routes.json"), JSON.stringify(routes, null, 1));
writeFileSync(join(OUT, "search.json"), JSON.stringify(search, null, 1));
writeFileSync(join(OUT, "content.json"), JSON.stringify({
  editions: editionDocs,
  posts: postDocs,
  pages: pageDocs,
  standards: standardDocs,
}));
console.log(`wrote ${routes.length} routes, ${search.length} search entries`);
