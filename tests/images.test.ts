import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_IMAGES, isChatImage, parseChatImages, wantsImage } from "../lib/images";

/**
 * Pictures in a chat: what the server will accept, and when a message asks for
 * a picture to be made. Run with `npm test`.
 */

const PNG = { mime: "image/png", data: "iVBORw0KGgo=" } as const;

test("a valid picture is accepted, and an absent list is an empty list", () => {
  assert.equal(isChatImage(PNG), true);
  assert.deepEqual(parseChatImages([PNG]), [PNG]);
  assert.deepEqual(parseChatImages(undefined), []);
});

test("a picture of the wrong type, or data that is not base64, is refused", () => {
  assert.equal(isChatImage({ mime: "image/svg+xml", data: "PHN2Zz4=" }), false);
  assert.equal(isChatImage({ mime: "image/png", data: "not base64!" }), false);
  assert.equal(isChatImage({ mime: "image/png", data: "" }), false);
  assert.equal(parseChatImages([{ mime: "text/plain", data: "aGk=" }]), null);
});

test("no more than the allowed number of pictures is accepted in one message", () => {
  const five = Array.from({ length: MAX_IMAGES + 1 }, () => PNG);
  assert.equal(parseChatImages(five), null);
  assert.equal(parseChatImages("not a list"), null);
});

test("a request to make or change a picture is recognised", () => {
  assert.equal(wantsImage("generate an image of a red bicycle"), true);
  assert.equal(wantsImage("Can you draw a logo for the bakery?"), true);
  assert.equal(wantsImage("make a picture of the workspace layout"), true);
});

test("a question about a picture, or a plan, is not a request to make one", () => {
  assert.equal(wantsImage("What is in this picture?"), false);
  assert.equal(wantsImage("We will charge 45,000 RWF per month for 20 lunches."), false);
  assert.equal(wantsImage("hy"), false);
});
