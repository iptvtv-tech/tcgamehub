// Browser-test helpers for online play (tools/e2e-chess-online.mjs, tools/e2e-checkers-online.mjs):
// a browser context wired to the fake Supabase (tools/lib/fake-online.mjs) through Playwright's network
// routes, and a tiny Realtime (Phoenix v1) server on the WebSocket route. Nothing leaves the machine.
/** A browser (context) wired to the fake Supabase; `ws: false` refuses WebSockets. */
export async function device(browser, S, hub, { phone = false, ws = true, sqlRun = true } = {}) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 900 } });
  await ctx.route(/\/rest\/v1\/rpc\//, async (route) => {
    const fn = new URL(route.request().url()).pathname.split('/').pop();
    if (!fn.startsWith('online_') || !sqlRun) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: `Could not find the function public.${fn}` }) });
    try { route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(await S.rpc(fn, route.request().postDataJSON() || {})) }); }
    catch (e) { route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: e.message }) }); }
  });
  await ctx.route(/goatcounter|gc\.zgo\.at/, (r) => r.abort());
  await ctx.routeWebSocket(/\/realtime\/v1\/websocket/, (sock) => { if (!ws) { sock.close(); return; } hub.add(sock); });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  return page;
}
/** A tiny Realtime (Phoenix v1) server: joins, presence, broadcast to the others on the topic, heartbeats. */
export function phoenix() {
  const socks = new Set();
  const send = (s, m) => { try { s.send(JSON.stringify(m)); } catch { /* closed */ } };
  const others = (s) => [...socks].filter((o) => o !== s && o.topic === s.topic && o.key);
  return {
    add(sock) {
      const s = { sock, send: (m) => sock.send(m) };
      socks.add(s);
      sock.onMessage((raw) => {
        const m = JSON.parse(raw);
        if (m.topic === 'phoenix') { send(s, { topic: 'phoenix', event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: {} } }); return; }
        if (m.event === 'phx_join') {
          s.topic = m.topic; s.key = m.payload.config.presence.key;
          send(s, { topic: m.topic, event: 'phx_reply', ref: m.ref, join_ref: m.ref, payload: { status: 'ok', response: {} } });
          send(s, { topic: m.topic, event: 'presence_state', payload: Object.fromEntries([s, ...others(s)].map((o) => [o.key, { metas: [{}] }])) });
          for (const o of others(s)) send(o, { topic: m.topic, event: 'presence_diff', payload: { joins: { [s.key]: { metas: [{}] } }, leaves: {} } });
        } else if (m.event === 'broadcast') {
          for (const o of others(s)) send(o, { topic: m.topic, event: 'broadcast', payload: m.payload });
        }
      });
      sock.onClose(() => {
        socks.delete(s);
        for (const o of others(s)) send(o, { topic: s.topic, event: 'presence_diff', payload: { joins: {}, leaves: { [s.key]: { metas: [{}] } } } });
      });
    },
  };
}
