// The loopback listener of the OAuth login (src/features/oauth/oauth.ts): the provider (Spotify) sends the browser back
// to http://127.0.0.1:PORT/callback, this answers with a short page and hands the query string to the app.
const http = require('node:http');

const PATH = '/callback';
const PREFERRED_PORT = 43189;
const TIMEOUT_MS = 5 * 60_000;

const PAGE =
  '<!doctype html><meta charset="utf-8"><title>Dungeon Manager</title>' +
  '<body style="font-family:sans-serif;margin:3rem"><h1>You can close this tab</h1>' +
  '<p>Go back to Dungeon Manager to continue.</p></body>';

/**
 * Starts the listener on 127.0.0.1 (the preferred port, else any free one) and returns `{ redirectUri, result, close }`.
 * `result` resolves with the query string of the first request to /callback (it rejects after the timeout or on `close`).
 */
function startLoopback({ port = PREFERRED_PORT, timeoutMs = TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    let finish;
    let fail;
    const result = new Promise((res, rej) => {
      finish = res;
      fail = rej;
    });
    result.catch(() => {});
    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname !== PATH) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(PAGE);
      finish(url.search.replace(/^\?/, ''));
      close();
    });
    let timer;
    function close() {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections?.();
      fail(new Error('The login was cancelled or timed out.'));
    }
    const listen = (p) => {
      server.once('error', (e) => {
        if (p !== 0 && e.code === 'EADDRINUSE') listen(0);
        else reject(e);
      });
      server.listen(p, '127.0.0.1', () => {
        server.removeAllListeners('error');
        timer = setTimeout(close, timeoutMs);
        resolve({ redirectUri: `http://127.0.0.1:${server.address().port}${PATH}`, result, close });
      });
    };
    listen(port);
  });
}

module.exports = { startLoopback, PATH, PREFERRED_PORT };
