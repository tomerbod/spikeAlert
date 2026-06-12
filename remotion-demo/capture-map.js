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
    }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(d)); });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

(async () => {
  const assetsDir = path.join(__dirname, 'public', 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  await apiPost('/api/activation', { active: true, message: 'Mass Casualty Event — Tel Aviv' });

  async function openMapView(ctx) {
    const page = await ctx.newPage();
    await page.goto('http://localhost:8000/', { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait for incident cards to appear in the list (DOM-based, not window.incidents)
    await page.waitForFunction(
      () => parseInt(document.getElementById('call-count')?.textContent || '0', 10) > 10,
      { timeout: 25000 }
    );
    const count = await page.evaluate(() => document.getElementById('call-count')?.textContent);
    console.log(`  Incidents in DOM: ${count}`);

    // Switch to map view
    await page.evaluate(() => switchView('map'));

    // Wait for Leaflet marker pane to have children
    await page.waitForFunction(
      () => (document.querySelector('.leaflet-marker-pane')?.children?.length || 0) > 0,
      { timeout: 15000 }
    );
    const markerCount = await page.evaluate(
      () => document.querySelector('.leaflet-marker-pane')?.children?.length || 0
    );
    console.log(`  Leaflet markers in DOM: ${markerCount}`);

    // Extra wait for tile render
    await page.waitForTimeout(3000);
    return page;
  }

  // ─── 1. Clean map (no selection) ─────────────────────────────────────────────
  {
    console.log('\n=== Clean map screenshot ===');
    const browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await openMapView(ctx);
    await page.screenshot({ path: path.join(assetsDir, 'map-clean.png') });
    console.log('  ✓ map-clean.png');
    await browser.close();
  }

  // ─── 2. Video: cluster click → split panel ───────────────────────────────────
  {
    console.log('\n=== Video: map interaction ===');
    const browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: assetsDir, size: { width: 1920, height: 1080 } }
    });
    const page = await openMapView(ctx);

    await page.screenshot({ path: path.join(assetsDir, 'map-with-markers.png') });
    console.log('  ✓ map-with-markers.png');

    // Inspect marker elements
    const markerEls = await page.evaluate(() => {
      const pane = document.querySelector('.leaflet-marker-pane');
      return Array.from(pane?.children || []).map((el, i) => {
        const rect = el.getBoundingClientRect();
        const text = el.textContent?.trim() || '';
        return {
          i, text, num: parseInt(text, 10) || 0,
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
          w: Math.round(rect.width), h: Math.round(rect.height),
        };
      }).filter(m => m.x > 50 && m.y > 50 && m.x < 1870 && m.y < 1050 && m.w > 0);
    });

    console.log(`  Marker elements: ${markerEls.length}`);
    markerEls.slice(0, 8).forEach(m => console.log(`    (${m.x},${m.y}) ${m.w}x${m.h} "${m.text}"`));

    // Click the biggest cluster or largest marker
    const target = markerEls.filter(m => m.num > 1).sort((a, b) => b.num - a.num)[0]
      || markerEls.sort((a, b) => (b.w * b.h) - (a.w * a.h))[0];

    if (target) {
      console.log(`  Clicking (${target.x}, ${target.y}) count=${target.num}`);
      await page.mouse.move(target.x, target.y, { steps: 8 });
      await page.waitForTimeout(500);
      await page.mouse.click(target.x, target.y);
      await page.waitForTimeout(2500);
    } else {
      // Fallback: directly trigger clusterclick via JS on a group of incidents
      console.log('  Fallback: JS cluster panel');
      await page.evaluate(() => {
        const keys = Object.keys(incidents);
        const sev4 = keys.filter(k => incidents[k]?.severity === 4).slice(0, 8);
        const ids = sev4.length ? sev4 : keys.slice(0, 8);
        showClusterPanel(ids);
      });
      await page.waitForTimeout(1500);
    }

    await page.screenshot({ path: path.join(assetsDir, 'map-incident-detail.png') });
    console.log('  ✓ map-incident-detail.png');

    // Click first cluster row if visible
    const row = await page.$('.cluster-row');
    if (row) {
      console.log('  Clicking cluster row to drill down');
      await row.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(assetsDir, 'map-incident-full-detail.png') });
      console.log('  ✓ map-incident-full-detail.png');
    }

    await page.waitForTimeout(2000);
    const vp = await page.video().path();
    await browser.close();

    if (vp && fs.existsSync(vp)) {
      const dest = path.join(assetsDir, 'map-interaction.webm');
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      fs.renameSync(vp, dest);
      console.log('  ✓ map-interaction.webm');
    }
  }

  // ─── 3. Map split with incident detail ───────────────────────────────────────
  {
    console.log('\n=== Map split detail screenshot ===');
    const browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await openMapView(ctx);

    // Show cluster panel with all critical incidents using the incidents global
    await page.evaluate(() => {
      const keys = Object.keys(incidents);
      const sev4 = keys.filter(k => incidents[k]?.severity === 4);
      showClusterPanel(sev4.length ? sev4 : keys.slice(0, 6));
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(assetsDir, 'map-cluster-panel.png') });
    console.log('  ✓ map-cluster-panel.png');

    // Click first row for full detail
    const row = await page.$('.cluster-row');
    if (row) {
      await row.click();
      await page.waitForTimeout(1000);
    } else {
      await page.evaluate(() => {
        const keys = Object.keys(incidents);
        const target = keys.filter(k => incidents[k]?.severity === 4)[0] || keys[0];
        if (target) selectIncident(target);
      });
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: path.join(assetsDir, 'map-split-detail.png') });
    console.log('  ✓ map-split-detail.png');
    await browser.close();
  }

  console.log('\n=== All assets ===');
  fs.readdirSync(assetsDir).sort().forEach(f => {
    const s = fs.statSync(path.join(assetsDir, f));
    console.log(`  ${f}  ${(s.size / 1024).toFixed(1)} KB`);
  });
})().catch(e => { console.error(e.stack); process.exit(1); });
