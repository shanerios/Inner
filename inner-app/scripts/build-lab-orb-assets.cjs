// Rebuild the Android Lab variants without modifying artwork or native launch assets.
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');

async function build() {
  const assets = path.join(__dirname, '..', 'assets');
  const output = path.join(assets, 'lab-orbs');
  fs.mkdirSync(output, { recursive: true });
  for (const name of ['orb-enhanced', 'guardian_orb', 'inner_flame_orb', 'final-frame']) {
    const options = name === 'final-frame' ? { quality: 98 } : { lossless: true };
    await sharp(path.join(assets, 'images', name + '.png'))
      .webp({ ...options, effort: 5 }).toFile(path.join(output, name + '.webp'));
  }
  // Keep a separate truecolor PNG if the primary Android splash.webp cannot decode.
  await sharp(path.join(assets, 'splash_ios.png')).resize(936)
    .png({ adaptiveFiltering: true, compressionLevel: 9 }).toFile(path.join(output, 'splash-backup.png'));
}
build().catch(error => { console.error(error); process.exitCode = 1; });
