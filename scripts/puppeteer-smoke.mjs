import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { launch } from 'puppeteer-core';

const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><text x="10" y="40">smoke</text></svg>';
const outputPath = path.join(os.tmpdir(), 'puppeteer-smoke.pdf');

let browser;
try {
    browser = await launch({ browser: 'chrome', channel: 'chrome', executablePath: '' });
    console.log('browserVersion=' + (await browser.version()));
    const page = await browser.newPage();
    await page.setContent(svg, { waitUntil: 'load' });
    await page.pdf({ path: outputPath });
    const pdf = fs.readFileSync(outputPath);
    const header = pdf.toString('latin1', 0, 4);
    console.log('pdfBytes=' + pdf.length + ' header=' + header);
    if (pdf.length < 100 || !header.startsWith('%PDF')) {
        throw new Error('invalid PDF output: ' + outputPath);
    }
    console.log('SMOKE_OK');
} finally {
    if (browser) {
        await browser.close();
    }
}
