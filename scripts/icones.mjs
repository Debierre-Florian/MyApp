// Fabrique toutes les icônes à partir de public/icone.svg : npm run icones
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile('public/icone.svg', 'utf8');
const dessin = svg.replace(/<rect width="64" height="64"[^>]*\/>/, '');
const FOND = '#12352c';
const plein = (marge) => svg
  .replace('viewBox="0 0 64 64"', `viewBox="${-marge} ${-marge} ${64 + 2 * marge} ${64 + 2 * marge}"`)
  .replace(/<rect width="64" height="64"[^>]*\/>/, `<rect x="${-marge}" y="${-marge}" width="${64 + 2 * marge}" height="${64 + 2 * marge}" fill="${FOND}"/>`);
const premierPlan = dessin.replace('viewBox="0 0 64 64"', 'viewBox="-26 -26 116 116"');
const png = (source, taille) => sharp(Buffer.from(source), { density: 1200 }).resize(taille, taille).png().toBuffer();
const ecrire = async (chemin, source, taille) => writeFile(chemin, await png(source, taille));

await Promise.all([
  ecrire('public/icone-192.png', svg, 192),
  ecrire('public/icone-512.png', svg, 512),
  ecrire('public/icone-pleine-192.png', plein(6), 192),
  ecrire('public/icone-pleine-512.png', plein(12), 512),
]);

const res = 'android/app/src/main/res';
if (existsSync(res)) {
  for (const [densite, icone, avant] of [['mdpi', 48, 108], ['hdpi', 72, 162], ['xhdpi', 96, 216], ['xxhdpi', 144, 324], ['xxxhdpi', 192, 432]]) {
    await ecrire(`${res}/mipmap-${densite}/ic_launcher.png`, svg, icone);
    await ecrire(`${res}/mipmap-${densite}/ic_launcher_round.png`, svg.replace('rx="16"', 'rx="32"').replace('viewBox="0 0 64 64"', 'viewBox="0 0 64 64"'), icone);
    await ecrire(`${res}/mipmap-${densite}/ic_launcher_foreground.png`, premierPlan, avant);
  }
  await writeFile(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${FOND}</color>\n</resources>\n`);
}

const ios = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';
if (existsSync(ios)) await writeFile(ios, await sharp(await png(plein(6), 1024)).flatten({ background: FOND }).png().toBuffer());

// Écran de démarrage : le signe au centre, sur le fond de l'app.
const demarrage = async (l, h) => sharp({ create: { width: l, height: h, channels: 3, background: '#eef3f0' } })
  .composite([{ input: await png(svg, Math.round(Math.min(l, h) * 0.22)), gravity: 'center' }]).png().toBuffer();
for (const suffixe of ['', '-1', '-2']) {
  const f = `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${suffixe}.png`;
  if (existsSync(f)) await writeFile(f, await demarrage(2732, 2732));
}
if (existsSync(res)) {
  const tailles = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  for (const [d, [l, h]] of Object.entries(tailles)) {
    for (const [sens, a, b] of [['port', l, h], ['land', h, l]]) {
      const f = `${res}/drawable-${sens}-${d}/splash.png`;
      if (existsSync(f)) await writeFile(f, await demarrage(a, b));
    }
  }
  if (existsSync(`${res}/drawable/splash.png`)) await writeFile(`${res}/drawable/splash.png`, await demarrage(480, 320));
}
console.log('Icônes prêtes.');
