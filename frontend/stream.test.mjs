import test from "node:test";
import assert from "node:assert/strict";
import { postSSE } from "./src/utils/streamApi.js";

function request(t, wire, callbacks = {}, type = "text/event-stream") {
  const bytes = new TextEncoder().encode(wire);
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    }
  });
  t.mock.method(globalThis, "fetch", async () =>
    new Response(body, {headers: {"content-type": type}}));
  return postSSE("/test", {}, callbacks);
}

test("split CRLF and UTF-8 preserve event order and final payload", async t => {
  const events = [];
  const result = await request(t,
    'event: meta\r\ndata: {"id":1}\r\n\r\nevent: chunk\r\ndata: {"text":"π"}\r\n\r\nevent: done\r\ndata: {"id":2}',
    {onMeta: m => events.push(m.id), onChunk: s => events.push(s), onDone: m => events.push(m.id)});
  assert.deepEqual(events, [1,"π",2]);
  assert.deepEqual(result, {id:2});
});

test("interrupted reply rejects instead of silently succeeding", async t => {
  await assert.rejects(request(t, 'event: chunk\ndata: {"text":"half"}\n\n'), /interrupted/i);
});

test("explicit provider error reaches caller once", async t => {
  const errors = [];
  await request(t, 'event: error\ndata: {"message":"offline"}\n\n',
    {onError: e => errors.push(e.message)});
  assert.deepEqual(errors, ["offline"]);
});

test("JSON fallback completes normally", async t => {
  assert.deepEqual(await request(t, '{"id":3}', {}, "application/json"), {id:3});
});
