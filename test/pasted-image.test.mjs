import assert from "node:assert/strict";
import test from "node:test";

import { getNodeImageHref, isSafeLocalImageHref } from "../src/js/simulation/nodes/attr/href.ts";

test("isSafeLocalImageHref allows safe local image sources and rejects unsafe ones", () => {
  assert.equal(isSafeLocalImageHref("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(isSafeLocalImageHref("data:image/webp;base64,UklGR="), true);
  assert.equal(isSafeLocalImageHref("data:image/jpeg;base64,/9j/4AAQ="), true);
  assert.equal(isSafeLocalImageHref("data:image/svg+xml;utf8,<svg/>"), true);
  assert.equal(isSafeLocalImageHref("blob:https://factshift.center/1234"), true);
  assert.equal(isSafeLocalImageHref("/assets/sketch.png"), true);
  assert.equal(isSafeLocalImageHref("./sketch.png"), true);

  assert.equal(isSafeLocalImageHref(""), false);
  assert.equal(isSafeLocalImageHref(null), false);
  assert.equal(isSafeLocalImageHref("javascript:alert(1)"), false);
  assert.equal(isSafeLocalImageHref("data:text/html;base64,PHNjcmlwdD4="), false);
  assert.equal(isSafeLocalImageHref("https://example.com/tracker.png"), false);
  assert.equal(isSafeLocalImageHref("//example.com/tracker.png"), false);
});

test("getNodeImageHref trims safe local image hrefs and ignores unsafe ones", () => {
  assert.equal(
    getNodeImageHref({ image: { href: "  data:image/png;base64,abc  " } }),
    "data:image/png;base64,abc",
  );
  assert.equal(getNodeImageHref({ image: { href: "javascript:alert(1)" } }), undefined);
  assert.equal(getNodeImageHref({}), undefined);
});
