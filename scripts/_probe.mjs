import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(process.argv[2] || 'about:blank', { waitUntil: 'networkidle' });
await p.screenshot({ path: process.argv[3] || '/tmp/shot.png', fullPage: false });
await b.close();
console.log('ok', process.argv[3] || '/tmp/shot.png');
