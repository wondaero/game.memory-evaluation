const fs = require('fs');
const https = require('https');
const path = require('path');

const fonts = {
  'NanumPenScript-Regular.ttf': 'https://github.com/google/fonts/raw/main/ofl/nanumpenscript/NanumPenScript-Regular.ttf',
  'Gaegu-Regular.ttf': 'https://github.com/google/fonts/raw/main/ofl/gaegu/Gaegu-Regular.ttf',
  'Gaegu-Bold.ttf': 'https://github.com/google/fonts/raw/main/ofl/gaegu/Gaegu-Bold.ttf',
  'ShareTechMono-Regular.ttf': 'https://github.com/google/fonts/raw/main/ofl/sharetechmono/ShareTechMono-Regular.ttf',
  'Outfit-Regular.ttf': 'https://github.com/google/fonts/raw/main/ofl/outfit/static/Outfit-Regular.ttf',
  'Outfit-Bold.ttf': 'https://github.com/google/fonts/raw/main/ofl/outfit/static/Outfit-Bold.ttf'
};

const download = (url, dest) => {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      // Handle HTTP redirects (GitHub raw links use redirects)
      if (response.statusCode === 302 || response.statusCode === 301) {
        download(response.headers.location, dest).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: status ${response.statusCode}`));
        return;
      }
      const file = fs.createWriteStream(dest);
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
};

async function main() {
  for (const [filename, url] of Object.entries(fonts)) {
    const dest = path.join(__dirname, 'fonts', filename);
    console.log(`Downloading ${filename}...`);
    try {
      await download(url, dest);
      console.log(`Successfully downloaded ${filename}`);
    } catch (e) {
      console.error(`Failed to download ${filename}:`, e);
    }
  }
  console.log('All downloads completed!');
}

main();
