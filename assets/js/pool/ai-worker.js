// The pool computer player, off the page (so the table keeps moving while it thinks). See ai.js.
import { plan } from './ai.js';

self.onmessage = (e) => {
  const { req, state, level } = e.data;
  self.postMessage({ req, shot: plan(state, level) });
};
