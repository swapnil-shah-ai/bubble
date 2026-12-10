import http from 'http'; import {A2A, fetchCard} from './a2a.js';
let turn = 0;
const srv = http.createServer((req, res) => {
  if (req.url.startsWith('/.well-known/agent-card.json')) { res.writeHead(200, {'content-type': 'application/json'}); return res.end(JSON.stringify({name: 'Test Food Agent', url: 'http://localhost:8799/a2a', version: '1', capabilities: {}, skills: [{id: 'order', name: 'Order food'}]})); }
  let b = ''; req.on('data', c => b += c); req.on('end', () => { const j = JSON.parse(b); turn++;
    const task = turn === 1 ? {kind: 'task', id: 't1', contextId: 'c1', status: {state: 'input-required', message: {parts: [{kind: 'text', text: 'Veg or non-veg?'}]}}}
      : {kind: 'task', id: 't1', contextId: 'c1', status: {state: 'completed'}, artifacts: [{parts: [{kind: 'text', text: `Found 3 veg biryani places near Malad (task ${j.params.message.taskId})`}]}]};
    res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify({jsonrpc: '2.0', id: j.id, result: task})); });
}).listen(8799, async () => {
  const card = await fetchCard('http://localhost:8799'); console.log('card:', card?.name);
  const a = new A2A(card); let r = await a.send('biryani near malad'); console.log('1:', r);
  r = await a.send('veg'); console.log('2:', r); srv.close();
});
