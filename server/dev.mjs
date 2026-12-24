// @ts-check
// Serveur IA local, pour tester sur ordinateur ou téléphone : npm run serveur
import { createServer } from 'node:http';
import { gererRequete } from './ia.mjs';

const PORT = Number(process.env.PORT) || 3001;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-code-acces',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end();
  if (req.url !== '/api/ia') return res.writeHead(404, CORS).end();
  /** @type {Buffer[]} */
  const morceaux = [];
  for await (const m of req) morceaux.push(m);
  const reponse = await gererRequete(
    new Request(`http://localhost:${PORT}/api/ia`, {
      method: req.method,
      headers: { 'x-code-acces': String(req.headers['x-code-acces'] ?? '') },
      body: req.method === 'POST' ? Buffer.concat(morceaux) : undefined,
    })
  );
  res.writeHead(reponse.status, { ...CORS, 'Content-Type': 'application/json' });
  res.end(await reponse.text());
}).listen(PORT, () => {
  console.log(`Serveur IA : http://localhost:${PORT}/api/ia`);
  if (!process.env.ANTHROPIC_API_KEY) console.log('ANTHROPIC_API_KEY absente de .env : réponse « non configuré ».');
});
