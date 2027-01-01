import * as fs from 'expo-file-system/legacy';
import type { LabOrbMaterial } from './labOrbHtml';

// Bump when the shader, fingerprint geometry or canvas framing changes.
const version = 1;
export function framePath(surface: 'home' | 'splash', material: LabOrbMaterial, pixels: number, fingerprint: number, stage = 0) {
  if (!fs.cacheDirectory || !Number.isSafeInteger(fingerprint)) return;
  return fs.cacheDirectory + 'inner-orbs/' + surface + '-' + material + '/v' + version + '-' + pixels + '-' + fingerprint + (stage ? '-g' + stage : '') + '.png';
}

export async function findFrame(path: string) {
  try {
    const info = await fs.getInfoAsync(path);
    if (info.exists && !info.isDirectory && info.size > 0 && info.size <= 4500000) return path;
    if (info.exists && !info.isDirectory) await discardFrame(path);
  } catch { /* A cache miss can always render again. */ }
}

export async function discardFrame(path: string) {
  await fs.deleteAsync(path, { idempotent: true }).catch(() => {});
}

// Serialize publication and cleanup so rapid fingerprint changes cannot race.
let writes = Promise.resolve();
export function storeFrame(path: string, uri: string) {
  const dir = path.slice(0, path.lastIndexOf('/') + 1);
  const temp = dir + 'pending.tmp';
  writes = writes.then(async () => {
    if (!(await fs.getInfoAsync(dir)).exists) await fs.makeDirectoryAsync(dir, { intermediates: true });
    await fs.writeAsStringAsync(temp, uri.slice(uri.indexOf(',') + 1), { encoding: fs.EncodingType.Base64 });
    await fs.moveAsync({ from: temp, to: path });
    for (const name of await fs.readDirectoryAsync(dir)) {
      if (/^v\d+-\d+--?\d+(-g\d+)?\.png$/.test(name) && dir + name !== path) await discardFrame(dir + name);
    }
  }).catch(() => discardFrame(temp));
  return writes;
}
