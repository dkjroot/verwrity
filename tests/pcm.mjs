// Microphone plumbing without browser automation, audio devices or user data.
import assert from "node:assert/strict";
import { Chunker, microphone } from "../verwrity/web/static/draft-recording.js";

let stopped = 0, closed = 0, node;
const track = { addEventListener() {}, stop() { stopped++; } };
const link = { connect() {}, disconnect() {} };
globalThis.window = globalThis;
Object.defineProperty(navigator, "mediaDevices", { value: {
  async getUserMedia() { return { getTracks: () => [track] }; },
} });
globalThis.AudioContext = class {
  constructor({ sampleRate }) {
    this.sampleRate = sampleRate;
    this.audioWorklet = { addModule: async () => {} };
  }
  createGain() { return { ...link, gain: {} }; }
  createMediaStreamSource() { return link; }
  async resume() {}
  async close() { closed++; }
};
globalThis.AudioWorkletNode = class {
  constructor() {
    node = this;
    Object.assign(this, link);
    this.port = { postMessage: request => {
      assert.equal(request, "flush");
      this.port.onmessage({ data: Float32Array.of(-1, 1) });
      this.port.onmessage({ data: "flushed" });
    } };
  }
};

const chunks = [];
const mic = await microphone(chunk => chunks.push(chunk), assert.fail, { single: true });
for (let n = 0; n < 200; n++) node.port.onmessage({ data: new Float32Array(4096) });
assert.equal(chunks.length, 0);
await mic.close();
await mic.close();
assert.deepEqual([stopped, closed, chunks.length], [1, 1, 1]);
const blob = chunks[0].audio;
assert.equal(blob.type, "audio/wav");
const view = new DataView(await blob.arrayBuffer());
assert.equal(view.getUint32(24, true), 16000);
assert.equal(view.getUint32(40, true), (200 * 4096 + 2) * 2);
assert.equal(view.getInt16(blob.size - 4, true), -32768);
assert.equal(view.getInt16(blob.size - 2, true), 32767);

// A late timer must not make an otherwise valid quick recording too long.
const quick = new Chunker(10, chunk => assert.equal(chunk.duration, 300), true);
quick.push(new Float32Array(3010));
quick.flush();
const draft = new Chunker(10, chunk => chunks.push(chunk));
draft.push(new Float32Array(90));
assert.equal(chunks[1].duration, 9);
