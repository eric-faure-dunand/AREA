// Mesures W6 et WP9 pour chaque candidat : audit des dépendances, nombre de paquets,
// taille du build. Prérequis : `npm ci` déjà lancé dans chaque dossier.
// Usage : node measure.mjs   (affiche un tableau Markdown)
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const candidates = {
  react: "dist",
  vue: "dist",
  svelte: "dist",
  angular: "dist/angular/browser",
};

const run = (cmd, cwd) => execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

/** npm audit sort en erreur dès qu'une vulnérabilité existe : on lit quand même le JSON. */
function audit(cwd, flags = "") {
  let out;
  try {
    out = run(`npm audit --json ${flags}`, cwd);
  } catch (e) {
    out = e.stdout;
  }
  const v = JSON.parse(out).metadata.vulnerabilities;
  const found = ["critical", "high", "moderate", "low"].filter((s) => v[s]).map((s) => `${v[s]} ${s}`);
  return found.length ? found.join(", ") : "0";
}

const countPackages = (cwd, flags = "") => {
  try {
    return run(`npm ls --all --parseable ${flags}`, cwd).trim().split("\n").length - 1;
  } catch (e) {
    return e.stdout.trim().split("\n").length - 1;
  }
};

/** Taille des fichiers JS et CSS du build, brute et compressée (gzip). */
function bundleSize(dir) {
  let raw = 0;
  let gz = 0;
  const walk = (d) =>
    readdirSync(d).forEach((name) => {
      const path = join(d, name);
      if (statSync(path).isDirectory()) return walk(path);
      if (!/\.(js|css)$/.test(name)) return;
      const content = readFileSync(path);
      raw += content.length;
      gz += gzipSync(content).length;
    });
  walk(dir);
  return `${(raw / 1024).toFixed(1)} kB (${(gz / 1024).toFixed(1)} kB gzip)`;
}

console.log("| Candidat | Dépendances directes (prod) | Paquets installés (prod / total) | Audit prod | Audit total | Build JS + CSS |");
console.log("|---|---|---|---|---|---|");
for (const [name, dist] of Object.entries(candidates)) {
  const cwd = new URL(`./${name}/`, import.meta.url).pathname;
  run("npm run build", cwd);
  const direct = Object.keys(JSON.parse(readFileSync(join(cwd, "package.json"))).dependencies).length;
  const prod = countPackages(cwd, "--omit=dev");
  const total = countPackages(cwd);
  console.log(
    `| ${name} | ${direct} | ${prod} / ${total} | ${audit(cwd, "--omit=dev")} | ${audit(cwd)} | ${bundleSize(join(cwd, dist))} |`,
  );
}
