/*
  Reduz fotos e logos do site no próprio arquivo (mesmo nome, mesmo formato).
  Uso: node scripts/optimize-images.js [pasta ou arquivo ...]
  Precisa do ffmpeg no PATH. Só troca o arquivo quando economiza 15% ou mais.
*/
const { execFile, execFileSync } = require("child_process");
const { promisify } = require("util");
const fs = require("fs");
const os = require("os");
const path = require("path");
const run = promisify(execFile);

const DEFAULT = [
  "assets/fotos-quadrilhas", "assets/logos-quadrilhas", "assets/logos", "assets/noticias",
  "assets/bloco-arriuna", "assets/banners", "assets/pessoas",
  "dashboard/assets/fotos-quadrilhas", "dashboard/assets/logos-quadrilhas",
];
const MINI_SOURCE = "assets/fotos-quadrilhas";
const MINI_SIDE = 480;
const MIN_BYTES = 150 * 1024;
const PHOTO_SIDE = 1280;
const LOGO_SIDE = 480;
const WORKERS = 4;

// Só arquivos rastreados pelo git: dá para desfazer com git checkout.
function trackedImages(targets) {
  return execFileSync("git", ["ls-files", "-z", "--", ...targets], { encoding: "utf8" })
    .split("\0")
    .filter((f) => /\.(jpe?g|png)$/i.test(f) && !f.includes("/mini/") && fs.existsSync(f));
}

// Miniatura para cartões e tabelas: mesmo nome, em assets/fotos-quadrilhas/mini/.
async function makeMini(file) {
  const out = path.join(MINI_SOURCE, "mini", path.basename(file));
  const scale = `scale=w='min(${MINI_SIDE},iw)':h=-2:flags=lanczos,format=yuvj420p`;
  await run("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", scale, "-q:v", "6", "-frames:v", "1", "-map_metadata", "-1", out]);
}

async function optimize(file, tmp) {
  const before = fs.statSync(file).size;
  if (before < MIN_BYTES) return [before, before];
  const png = /\.png$/i.test(file);
  const side = /logos/.test(file) ? LOGO_SIDE : PHOTO_SIDE;
  const scale = `scale=w='min(${side},iw)':h='min(${side},ih)':force_original_aspect_ratio=decrease:flags=lanczos`;
  const out = path.join(tmp, `${path.basename(file)}-${Math.random().toString(36).slice(2)}${png ? ".png" : ".jpg"}`);
  const args = png
    ? ["-vf", `${scale},format=rgba,split[a][b];[a]palettegen=max_colors=256:reserve_transparent=1[p];[b][p]paletteuse=dither=sierra2_4a:alpha_threshold=32`]
    : ["-vf", `${scale},format=yuvj420p`, "-q:v", "5"];
  await run("ffmpeg", ["-v", "error", "-y", "-i", file, ...args, "-frames:v", "1", "-map_metadata", "-1", out]);
  const after = fs.statSync(out).size;
  if (after > before * 0.85) return [before, before];
  fs.copyFileSync(out, file);
  return [before, after];
}

async function main() {
  const targets = process.argv.slice(2);
  const files = trackedImages(targets.length ? targets : DEFAULT);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "linq-img-"));
  const total = [0, 0];
  let next = 0;
  const work = async () => {
    while (next < files.length) {
      const file = files[next++];
      try {
        const [b, a] = await optimize(file, tmp);
        total[0] += b;
        total[1] += a;
      } catch (err) {
        console.error(`Falhou: ${file} — ${String(err.stderr || err.message).split("\n")[0]}`);
        process.exitCode = 1;
      }
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, work));

  const photos = trackedImages([MINI_SOURCE]).filter((f) => /\.jpe?g$/i.test(f) && !f.includes("/mini/"));
  fs.mkdirSync(path.join(MINI_SOURCE, "mini"), { recursive: true });
  for (let i = 0; i < photos.length; i += WORKERS) {
    await Promise.all(photos.slice(i, i + WORKERS).map(makeMini));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${files.length} imagens: ${(total[0] / 1e6).toFixed(1)} MB -> ${(total[1] / 1e6).toFixed(1)} MB`);
}

main();
