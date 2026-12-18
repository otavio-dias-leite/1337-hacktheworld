import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces core access-control invariants', () => {
  assert.ok(rules.includes('allow read, write: if false;'));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('function isValidId(id)'));
  assert.ok(rules.includes('items.size() <= 20'));
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));
  assert.ok(rules.includes("existing().status != 'completed'"));
  assert.ok(rules.includes('existsAfter('));
  assert.ok(rules.includes('match /playerSecrets/{playerId}'));
  assert.equal(/allow list:\s*if\s+isSignedIn\(\)\s*;/.test(rules), false);
});
