'use strict';
/** Downloads the two face models (about 39 MB, one time) and checks them. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../src/config');

const BASE = 'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models';
const MODELS = [
  ['face_detection_yunet', 'face_detection_yunet_2023mar.onnx', '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'],
  ['face_recognition_sface', 'face_recognition_sface_2021dec.onnx', '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79'],
];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

(async () => {
  fs.mkdirSync(config.modelDir, { recursive: true });
  for (const [folder, name, hash] of MODELS) {
    const file = path.join(config.modelDir, name);
    if (fs.existsSync(file) && sha(fs.readFileSync(file)) === hash) continue;
    console.log(`Downloading ${name} ...`);
    const res = await fetch(`${BASE}/${folder}/${name}`);
    if (!res.ok) throw new Error(`download failed (${res.status})`);
    const data = Buffer.from(await res.arrayBuffer());
    if (sha(data) !== hash) throw new Error(`${name} arrived damaged`);
    fs.writeFileSync(file, data);
  }
  console.log('Face models ready.');
})().catch((e) => console.warn(`Face models not downloaded: ${e.message}. Check the internet and run "npm run models".`));
