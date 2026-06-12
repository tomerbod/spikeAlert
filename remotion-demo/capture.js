const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const http = require('http');

function apiPost(apiPath, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({
      hostname: 'localhost', port: 8000, path: apiPath, method: 'POST',
      headers: { 'Authorization': 'Bearer spikealert', 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, res => { let d=''; res.on('data', c => d+=c); res.on('end', () => resolve(d)); });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

(async () => {
  const assetsDir = path.join(__dirname, 'public', 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();

  // Normal state - use domcontentloaded to avoid networkidle SSE issue
  await apiPost('/api/activation', { active: false, message: '' });
  await page.goto('http://localhost:8000/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: path.join(assetsDir, 'dashboard-normal.png') });
  console.log('✓ dashboard-normal.png');
  
  // Active crisis mode
  await apiPost('/api/activation', { active: true, message: 'Mass Casualty Event — Tel Aviv' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(assetsDir, 'dashboard-active.png') });
  console.log('✓ dashboard-active.png');
  
  // Map view
  await page.evaluate(() => { const b = document.querySelector('[data-view="map"]'); if(b) b.click(); });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: path.join(assetsDir, 'incidents-map.png') });
  console.log('✓ incidents-map.png');
  
  // Back to list, get first card
  await page.evaluate(() => { const b = document.querySelector('[data-view="list"]'); if(b) b.click(); });
  await page.waitForTimeout(1500);
  const card = await page.$('.incident-card');
  if (card) {
    const box = await card.boundingBox();
    if (box) {
      await page.screenshot({ 
        path: path.join(assetsDir, 'incident-card.png'),
        clip: { x: Math.max(0, box.x-8), y: Math.max(0, box.y-8), width: box.width+16, height: box.height+16 }
      });
      console.log('✓ incident-card.png');
    }
  }
  
  await browser.close();
  console.log('All screenshots captured.');
})().catch(e => { console.error(e.message); process.exit(1); });
