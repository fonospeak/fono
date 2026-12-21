// Big vendored files are not in git: each is a GitHub Release asset, put in public/vendor/ when the
// site is built (.github/workflows/pages.yml). Run from the repo root.
//   dict    the Japanese dictionary of kuromoji (12 files, 18 MB, one tar)
//   scorer  the wasm of pronunciada (13 MB, one file)
//   lex     the lexicons of the typed-text front-ends (public/practice/lex/, 10 MB, one tar; files.json is in git)
//
//   node tools/assets.mjs pack <name>    make dist-assets/<file> from public/ (after `npm run vendor`, `npm run port:copy`),
//                                        write its sha256 to tools/assets.json, print the command that
//                                        uploads it (nothing is uploaded here)
//   node tools/assets.mjs fetch <name>   download the asset, check its sha256 (and for dict and lex the size
//                                        of every file, their files.json is in git), put it in public/
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { dependencies } = JSON.parse(readFileSync(`${root}package.json`, "utf8")); // not node_modules: CI has none
const RECORD = `${root}tools/assets.json`;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function run(command, args) {
  const done = spawnSync(command, args, { stdio: "inherit" });
  if (done.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

const dictVersion = dependencies.kuromoji;
const DICT = `${root}public/vendor/kuromoji@${dictVersion}/dict`;
const scorerVersion = dependencies.pronunciada;
const SCORER = `${root}public/vendor/pronunciada@${scorerVersion}`;

const LEX = `${root}public/practice/lex`;
const lexList = () => JSON.parse(readFileSync(`${LEX}/files.json`, "utf8")); // written by npm run port:copy
const lexVersion = lexList().pronunciada;

function checkSizes(dir, sizes) {
  return Object.entries(sizes).every(([name, size]) => existsSync(`${dir}/${name}`) && statSync(`${dir}/${name}`).size === size);
}

const ASSETS = {
  dict: {
    tag: `kuromoji-dict-${dictVersion}`,
    file: `kuromoji-dict-${dictVersion}.tar`,
    title: `kuromoji dictionary ${dictVersion}`,
    notes: "mecab-ipadic dictionary of kuromoji (see public/NOTICE.txt)",
    sizes: () => JSON.parse(readFileSync(`${DICT}/files.json`, "utf8")),
    inPlace() { return checkSizes(DICT, this.sizes()); },
    pack(out) {
      const files = readdirSync(DICT).filter((name) => name.endsWith(".dat.gz")).sort();
      if (files.length !== 12) throw new Error(`expected 12 dictionary files in ${DICT}, found ${files.length}: run npm run vendor`);
      run("tar", ["-cf", out, "-C", DICT, ...files]); // plain tar: the files are gzip already
    },
    unpack(archive) {
      mkdirSync(DICT, { recursive: true });
      run("tar", ["-xf", archive, "-C", DICT]);
      if (!checkSizes(DICT, this.sizes())) throw new Error("dictionary: a file is missing or the wrong size");
    },
  },
  lex: {
    tag: `pronunciada-lex-${lexVersion}`,
    file: `pronunciada-lex-${lexVersion}.tar`,
    title: `pronunciada ${lexVersion} lexicons`,
    notes: "lexicons of pronunciada (Python) for the typed-text front-ends; licences per file in public/NOTICE.txt (it, pt, ru CC BY-SA 4.0)",
    inPlace: () => checkSizes(LEX, lexList().files),
    pack(out) {
      if (!this.inPlace()) throw new Error(`${LEX}: files differ from files.json: run npm run port:copy`);
      run("tar", ["-cf", out, "-C", LEX, ...Object.keys(lexList().files)]); // plain tar: the files are gzip already
    },
    unpack(archive) {
      run("tar", ["-xf", archive, "-C", LEX]);
      if (!checkSizes(LEX, lexList().files)) throw new Error("lexicons: a file is missing or the wrong size");
    },
  },
  scorer: {
    tag: `pronunciada-wasm-${scorerVersion}`,
    file: `pronunciada-module-${scorerVersion}.wasm`,
    title: `pronunciada ${scorerVersion} wasm`,
    notes: "pronunciada-module.wasm of the npm package pronunciada (Apache-2.0, see public/NOTICE.txt)",
    inPlace: (record) => existsSync(`${SCORER}/pronunciada-module.wasm`) && sha256(readFileSync(`${SCORER}/pronunciada-module.wasm`)) === record.sha256,
    pack(out) {
      if (!existsSync(`${SCORER}/pronunciada-module.wasm`)) throw new Error(`${SCORER}/pronunciada-module.wasm is missing: run npm install, npm run vendor`);
      writeFileSync(out, readFileSync(`${SCORER}/pronunciada-module.wasm`));
    },
    unpack(archive) {
      mkdirSync(SCORER, { recursive: true });
      writeFileSync(`${SCORER}/pronunciada-module.wasm`, readFileSync(archive));
    },
  },
};

const [action, name] = process.argv.slice(2);
const asset = ASSETS[name];
if (!asset || !["pack", "fetch"].includes(action)) {
  console.error(`usage: node tools/assets.mjs pack|fetch ${Object.keys(ASSETS).join("|")}`);
  process.exit(2);
}
const records = JSON.parse(readFileSync(RECORD, "utf8"));
const { repo } = records;
mkdirSync(`${root}dist-assets`, { recursive: true });
const archive = `${root}dist-assets/${asset.file}`;

if (action === "pack") {
  asset.pack(archive);
  const hash = sha256(readFileSync(archive));
  records[name] = { tag: asset.tag, file: asset.file, sha256: hash };
  writeFileSync(RECORD, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`dist-assets/${asset.file}  sha256 ${hash}  (written to tools/assets.json: commit it)`);
  console.log(`\nUpload it once, before the site is deployed:\n  gh release create ${asset.tag} dist-assets/${asset.file} --repo ${repo} --title "${asset.title}" --notes "${asset.notes}"`);
} else {
  const record = records[name];
  if (record?.tag !== asset.tag) throw new Error(`tools/assets.json has ${record?.tag ?? "no record"} for ${name}, package.json needs ${asset.tag}: run node tools/assets.mjs pack ${name}`);
  if (asset.inPlace(record)) {
    console.log(`${name} already in place`);
  } else {
    const envUrl = process.env[`${name.toUpperCase()}_ASSET_URL`]; // tests
    const url = envUrl ?? `https://github.com/${repo}/releases/download/${record.tag}/${record.file}`;
    console.log(`downloading ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}. Was the release uploaded? (node tools/assets.mjs pack ${name})`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== record.sha256) throw new Error(`${record.file}: sha256 differs from tools/assets.json`);
    writeFileSync(archive, bytes);
    asset.unpack(archive);
    console.log(`${name} put in place`);
  }
}
