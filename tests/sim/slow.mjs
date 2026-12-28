// Passes everything on to the test server, but holds the logo back for a moment, as a phone network does.
import http from 'node:http';
const [,, port, to, ms] = process.argv;
http.createServer((q, r) => { const go = () => { const p = http.request({ port: to, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); p.on('error', () => { r.writeHead(502); r.end(); }); q.pipe(p); }; /logo.*\.svg/.test(q.url) ? setTimeout(go, +ms) : go(); }).listen(+port);
