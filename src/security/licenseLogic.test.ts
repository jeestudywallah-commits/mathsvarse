import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeInstallId,
  constantTimeHexEqual,
  hashClientKeyHex,
  isBlockedCopyShortcut,
  isEditableTarget,
  isForcedLockPreview,
  isHostAuthorized,
  normalizeHostname,
  parseAllowedHosts,
} from './licenseConfig.ts';

describe('licenseConfig host authorization', () => {
  const allowed = parseAllowedHosts('custom.school.edu, *.mathlab.org');

  it('normalizes ports, protocols, and paths safely', () => {
    assert.equal(normalizeHostname('https://Localhost:3000/race?x=1'), 'localhost');
    assert.equal(normalizeHostname('mathsverse1.netlify.app:443'), 'mathsverse1.netlify.app');
    assert.equal(normalizeHostname('127.0.0.1:3000'), '127.0.0.1');
    assert.equal(normalizeHostname('a.example.com, b.example.com'), 'a.example.com');
  });

  it('allows exact authorized hosts and legitimate subdomains', () => {
    assert.equal(isHostAuthorized('localhost', allowed), true);
    assert.equal(isHostAuthorized('127.0.0.1:3000', allowed), true);
    assert.equal(isHostAuthorized('mathsverse1.netlify.app', allowed), true);
    assert.equal(
      isHostAuthorized('ais-dev-abc123.asia-east1.run.app', allowed),
      true
    );
    assert.equal(isHostAuthorized('custom.school.edu', allowed), true);
    assert.equal(isHostAuthorized('app.mathlab.org', allowed), true);
  });

  it('blocks unauthorized copied domains and spoofing tricks', () => {
    assert.equal(isHostAuthorized('evil-copy.example.com', allowed), false);
    assert.equal(
      isHostAuthorized('mathsverse1.netlify.app.evil.com', allowed),
      false
    );
    assert.equal(isHostAuthorized('fakemathlab.org', allowed), false);
    assert.equal(isHostAuthorized('not-run.app.attacker.io', allowed), false);
    assert.equal(isHostAuthorized('', allowed), false);
  });
});

describe('licenseConfig forced lock preview & install id', () => {
  it('only forces lock mode ON and never acts as an unlock bypass', () => {
    assert.equal(isForcedLockPreview('?verify_lock=1'), true);
    assert.equal(isForcedLockPreview('?license=locked'), true);
    assert.equal(isForcedLockPreview('?license=unlock'), false);
    assert.equal(isForcedLockPreview('?verify_lock=0'), false);
    assert.equal(isForcedLockPreview(''), false);
  });

  it('produces deterministic short install IDs', () => {
    const a = computeInstallId('mathsverse1.netlify.app', 'ua-1');
    const b = computeInstallId('mathsverse1.netlify.app', 'ua-1');
    const c = computeInstallId('copied-site.example', 'ua-1');
    assert.equal(a, b);
    assert.match(a, /^MV-[0-9A-F]{4}-[0-9A-F]{4}$/);
    assert.notEqual(a, c);
  });
});

describe('licenseConfig hashing & constant-time compare', () => {
  it('hashes keys deterministically with salt and compares in constant time', async () => {
    const digest1 = await hashClientKeyHex('SampleKey-123');
    const digest2 = await hashClientKeyHex(' SampleKey-123 ');
    const digestWrong = await hashClientKeyHex('WrongKey-999');

    assert.equal(digest1.length, 64);
    assert.equal(constantTimeHexEqual(digest1, digest2), true);
    assert.equal(constantTimeHexEqual(digest1, digestWrong), false);
    assert.equal(constantTimeHexEqual(digest1, ''), false);
  });
});

describe('licenseConfig anti-copy shortcut rules', () => {
  const inputTarget = { tagName: 'INPUT' };
  const textareaTarget = { tagName: 'TEXTAREA' };
  const editableDiv = { tagName: 'DIV', isContentEditable: true };
  const pageTarget = { tagName: 'DIV', isContentEditable: false };

  it('recognizes editable and opt-in copy targets', () => {
    assert.equal(isEditableTarget(inputTarget), true);
    assert.equal(isEditableTarget(textareaTarget), true);
    assert.equal(isEditableTarget(editableDiv), true);
    assert.equal(
      isEditableTarget({ tagName: 'SPAN', closest: () => ({}) }),
      true
    );
    assert.equal(isEditableTarget(pageTarget), false);
  });

  it('blocks copy/source/save/print/devtools shortcuts on protected page', () => {
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'c', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      true
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'u', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      true
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 's', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      true
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'p', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      true
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'F12', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      true
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'I', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false },
        pageTarget
      ),
      true
    );
  });

  it('allows normal typing inside forms and gameplay keys', () => {
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'c', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        inputTarget
      ),
      false
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'x', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false },
        textareaTarget
      ),
      false
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'w', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      false
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: 'ArrowUp', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      false
    );
    assert.equal(
      isBlockedCopyShortcut(
        { key: ' ', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false },
        pageTarget
      ),
      false
    );
  });
});
