// TEST-ONLY mock of the Anthropic Messages API: answers from the facts it receives (or with wrong numbers when MOCK_BAD=1).
import http from 'node:http';
const PORT = +process.env.MOCK_PORT || 8766, DELAY = +process.env.MOCK_DELAY || 700;
let calls = 0;
http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    if (req.url === '/calls') { res.end(String(calls)); return; }
    calls++;
    const body = JSON.parse(b || '{}'); const msg = body.messages[0].content;
    const facts = JSON.parse(msg.slice(msg.indexOf('{'), msg.lastIndexOf('}') + 1));
    const a = (c) => facts.amenities.find((x) => x.category === c) || {};
    const bus = a('bus'), park = a('park');
    const ans = process.env.MOCK_BAD ? { conclusion: 'Аялдамаға 9999 м.', improvement: 'x', data_note: 'y' } : {
      conclusion: `${facts.location.title}: ең жақын аялдамаға ${bus.distance_text} (${bus.walk_time_text}), саябаққа ${park.distance_text}.`,
      improvement: 'Жақын жерге шағын сквер қосу жасыл аймаққа жетуді жақсартады.', data_note: 'Қашықтықтар OSM желісі бойынша (модель есебі).' };
    setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ model: 'mock-claude', content: [{ type: 'text', text: JSON.stringify(ans) }] })); }, DELAY);
  });
}).listen(PORT, () => console.log('mock anthropic on', PORT));
