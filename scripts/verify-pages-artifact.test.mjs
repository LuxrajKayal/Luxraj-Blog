import assert from 'node:assert/strict';
import test from 'node:test';
import { delays, inspectArtifacts, validateExpected, waitForArtifact } from './verify-pages-artifact.mjs';

const name = 'github-pages-2', id = '1234';
const artifact = { name, id: 1234, size_in_bytes: 50, expired: false };
const unrelated = { ...artifact, name: 'github-pages-1', id: 1233 };
const quiet = () => {};

test('only the exact build artifact is accepted', () => {
  assert.equal(inspectArtifacts([unrelated, artifact], name, id), true);
  assert.equal(inspectArtifacts([unrelated], name, id), false);
  assert.throws(() => inspectArtifacts([{ ...artifact, id: 1235 }], name, id), /ID differs/);
  assert.throws(() => inspectArtifacts([artifact, artifact], name, id), /Duplicate/);
  assert.throws(() => inspectArtifacts([{ ...artifact, expired: true }], name, id), /expired/);
  assert.throws(() => inspectArtifacts([{ ...artifact, size_in_bytes: 0 }], name, id), /empty/);
  assert.throws(() => validateExpected('', id), /invalid/);
  assert.throws(() => validateExpected(name, ''), /invalid/);
});

test('temporary discovery and transport failures retry with backoff', async () => {
  let calls = 0;
  const pauses = [];
  await waitForArtifact({ name, id, pause: async ms => pauses.push(ms), log: quiet, list: async () => {
    calls++;
    if (calls === 1) return [unrelated];
    if (calls === 2) throw Object.assign(new Error('temporary'), { retryable: true });
    return [artifact];
  }});
  assert.equal(calls, 3);
  assert.deepEqual(pauses, delays.slice(0, 3));
});

test('missing artifacts stop after the configured attempts', async () => {
  let calls = 0;
  await assert.rejects(waitForArtifact({ name, id, pause: async () => {}, log: quiet, list: async () => { calls++; return []; } }), /bounded/);
  assert.equal(calls, delays.length);
});

test('identity mismatch and permanent API errors stop immediately', async () => {
  for (const list of [async () => [{ ...artifact, id: 999 }], async () => { throw new Error('HTTP 403'); }]) {
    let calls = 0;
    await assert.rejects(waitForArtifact({ name, id, pause: async () => {}, log: quiet, list: async () => { calls++; return list(); } }));
    assert.equal(calls, 1);
  }
});
