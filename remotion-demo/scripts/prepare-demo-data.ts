// Run with: npx ts-node scripts/prepare-demo-data.ts
// Activates crisis mode and seeds demo incidents before capturing

import http from 'http';

function apiPost(path: string, body: object): Promise<string> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({
      hostname: 'localhost', port: 8000, path, method: 'POST',
      headers: {
        'Authorization': 'Bearer spikealert',
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
    }, (res) => {
      let d = '';
      res.on('data', (c) => d += c);
      res.on('end', () => resolve(d));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function main() {
  console.log('Activating crisis mode...');
  await apiPost('/api/activation', { active: true, message: 'Mass Casualty Event — Tel Aviv' });
  console.log('Crisis mode activated.');
  console.log('');
  console.log('Now run: node capture.js');
}

main().catch(console.error);
