// The offline tests' server, its sync held (`holdSync` in `offline.ts`): while the file named by
// HOLD_SYNC stands, a request to /api/sync has its connection cut, as with no network. Done here
// and not by Playwright's interception: that one taken off just before a page load, while Chrome
// changes the service worker, left the load with no answer, for ever (1 of 11; 0 of 13 with this).
// Not the only way to that hang: «another account turns it off» was red once more with this hold.
import { existsSync } from "node:fs";
import http from "node:http";

const { emit } = http.Server.prototype;
http.Server.prototype.emit = function (name, req, ...rest) {
  const held =
    name === "request" &&
    req.url?.split("?")[0] === "/api/sync" &&
    existsSync(process.env.HOLD_SYNC);
  if (!held) return emit.call(this, name, req, ...rest);
  req.socket.destroy();
  return true;
};
