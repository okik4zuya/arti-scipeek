// Dev harness only (never shipped): a fake `chrome` so content-doi.js, doi-resolver.js and
// offscreen.js run together in one ordinary page. sendMessage dispatches to every onMessage
// listener, like a content script reaching both the service worker and the offscreen document.
(function () {
  const listeners = [];
  const store = new Map();
  const log = (window.__sjmShimLog = []);
  window.chrome = {
    runtime: {
      id: "dev-harness",
      lastError: null,
      getURL: (p) => "/" + p.replace(/^\//, ""),
      onMessage: { addListener: (fn) => listeners.push(fn) },
      sendMessage(msg, cb) {
        log.push(msg.type);
        let done = false;
        const respond = (v) => {
          if (done) return;
          done = true;
          setTimeout(() => cb && cb(v), 0);
        };
        let async = false;
        for (const fn of listeners) {
          if (fn(msg, {}, respond) === true) async = true;
          if (done) return;
        }
        if (!async) {
          // the real worker answers the offscreen handshake
          respond(msg.type === "sjm-ensure-offscreen" ? { ok: true } : undefined);
        }
      },
    },
    storage: {
      local: {
        async get(key) {
          return store.has(key) ? { [key]: store.get(key) } : {};
        },
        async set(obj) {
          for (const [k, v] of Object.entries(obj)) store.set(k, v);
        },
      },
    },
  };
})();
