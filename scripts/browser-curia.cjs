// Gera um cenário file:// autocontido com transporte HTTP simulado e o bundle real.
const fs = require("node:fs");
const path = require("node:path");
const repo = path.resolve(__dirname, "..");
const front = path.join(repo, "imperio-frontend");
const dist = path.join(front, "dist");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const read = (name) => fs.readFileSync(path.join(dist, name), "utf8");
const pages = Object.fromEntries(
  ["index", "curia", "conta", "post"].map((name) => [
    name + ".html",
    read(name + ".html"),
  ]),
);
const catalogue = JSON.parse(read("content/posts.compiled.json"));
const authors = JSON.parse(read("content/authors.json"));
const radio = JSON.parse(read("content/radio.json"));
for (const station of radio.stations)
  for (const track of station.tracks) track.audioUrl = "test.mp3";
fs.copyFileSync(
  path.join(front, "src/audio/goldberg-01.mp3"),
  path.join(out, "test.mp3"),
);
fs.cpSync(path.join(dist, "assets"), path.join(out, "assets"), {
  recursive: true,
});
const setup = { pages, catalogue, authors, radio };
fs.writeFileSync(
  path.join(out, "fixtures.js"),
  "const fixture=" +
    JSON.stringify(setup) +
    ";\n" +
    fs.readFileSync(path.join(__dirname, "browser-fixture.js"), "utf8"),
);
require(path.join(front, "node_modules/esbuild")).buildSync({
  entryPoints: [path.join(front, "src/pages/app.js")],
  bundle: true,
  format: "iife",
  outfile: path.join(out, "app.js"),
});
fs.copyFileSync(
  path.join(__dirname, "browser-scenario.js"),
  path.join(out, "scenario.js"),
);
fs.writeFileSync(
  path.join(out, "index.html"),
  pages["index.html"]
    .replace(/<script type="module"[^>]*><\/script>/g, "")
    .replace("</head>", '<script src="fixtures.js"></script></head>')
    .replace(
      "</body>",
      '<script src="app.js"></script><script src="scenario.js"></script></body>',
    ),
);
