import test from 'node:test';
import assert from 'node:assert/strict';

test('Intentional security gate failure', () => {
  assert.fail('Expected failure: security gate verification');
});
