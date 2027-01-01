// Run from inner-app with node scripts/check-lab-orb-assets.cjs [path/to/lab.apk].
// Set AAPT2 to the Android SDK executable if it is not on PATH.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const sharp = require('sharp');

async function verify() {
  const assets = path.join(__dirname, '..', 'assets');
  for (const name of ['orb-enhanced', 'guardian_orb', 'inner_flame_orb', 'final-frame']) {
    const [master, variant] = await Promise.all(['images/' + name + '.png', 'lab-orbs/' + name + '.webp']
      .map(file => sharp(path.join(assets, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
    assert.equal(variant.info.width, master.info.width, name);
    assert.equal(variant.info.height, master.info.height, name);
    let squaredError = 0;
    for (let i = 0; i < master.data.length; i += 4) {
      if (name === 'final-frame') {
        for (let j = i; j < i + 3; j++) squaredError += (master.data[j] - variant.data[j]) ** 2;
      } else if (master.data[i + 3] || variant.data[i + 3]) {
        assert.equal(variant.data.readUInt32BE(i), master.data.readUInt32BE(i), name);
      }
    }
    if (name === 'final-frame') {
      const mse = squaredError / (master.info.width * master.info.height * 3);
      assert.ok(10 * Math.log10(255 ** 2 / mse) >= 46, 'Check splash frame quality');
    }
  }
  const backup = await sharp(path.join(assets, 'lab-orbs/splash-backup.png')).metadata();
  assert.ok(backup.hasAlpha && backup.width === 936 && backup.format === 'png');
  if (process.argv[2]) {
    const table = execFileSync(process.env.AAPT2 || 'aapt2', ['dump', 'resources', process.argv[2]],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const manifest = JSON.parse(execFileSync('unzip', ['-p', process.argv[2], 'assets/app.manifest'], { encoding: 'utf8' }));
    const bundled = new Set(manifest.assets.map(asset => asset.resourcesFilename));
    for (const name of ['finalframe', 'orbenhanced', 'guardian_orb', 'inner_flame_orb', 'splashbackup']) {
      assert.ok(table.includes('drawable/assets_laborbs_' + name + '\n'), 'Missing Lab asset ' + name);
      assert.ok(bundled.has('assets_laborbs_' + name), 'Stale Expo manifest. Regenerate the embedded update for ' + name);
      const source = name === 'splashbackup' ? 'splash_ios' : 'images_' + name;
      assert.ok(!table.includes('drawable/assets_' + source + '\n'), 'Stale master bundled. Rebuild with fresh generated resources: ' + source);
    }
  }
  console.log('Lab artwork checks passed' + (process.argv[2] ? ' including APK resources.' : '.'));
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
