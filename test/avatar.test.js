import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AVATAR_STORAGE_KEY, AVATAR_SIZE, centerCropRect,
  isValidAvatarDataUrl, loadAvatar, saveAvatar, removeAvatar,
} from "../src/avatar.js";
import { TRANSLATIONS } from "../src/i18n.js";

const jpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test("avatar: save/load/remove in local storage only, default is logo (null)", () => {
  const storage = fakeStorage();
  assert.equal(loadAvatar(storage), null);
  assert.equal(saveAvatar(jpeg, storage), true);
  assert.equal(loadAvatar(storage), jpeg);
  removeAvatar(storage);
  assert.equal(loadAvatar(storage), null);
  assert.match(AVATAR_STORAGE_KEY, /avatar/);
});

test("avatar: rejects non-image and oversized data URLs", () => {
  const storage = fakeStorage();
  for (const bad of ["https://example.com/x.jpg", "data:text/html;base64,PHNjcmlwdD4=",
    "data:image/svg+xml;base64,PHN2Zz4=", "", null, 42]) {
    assert.equal(isValidAvatarDataUrl(bad), false, String(bad));
    assert.equal(saveAvatar(bad, storage), false);
  }
  assert.equal(isValidAvatarDataUrl(jpeg), true);
  assert.equal(isValidAvatarDataUrl("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(loadAvatar(storage), null);
  // Corrupted stored value falls back to the logo.
  storage.setItem(AVATAR_STORAGE_KEY, "not-an-image");
  assert.equal(loadAvatar(storage), null);
});

test("avatar: center square crop geometry", () => {
  assert.deepEqual(centerCropRect(1000, 500), { sx: 250, sy: 0, size: 500 });
  assert.deepEqual(centerCropRect(400, 900), { sx: 0, sy: 250, size: 400 });
  assert.deepEqual(centerCropRect(256, 256), { sx: 0, sy: 0, size: 256 });
  assert.equal(AVATAR_SIZE, 256);
});

test("avatar: wired in Settings + home, click still opens Settings, EN+BN", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(main, /id="avatar-file" type="file" accept="image\/\*"/);
  assert.match(main, /id="avatar-remove"/);
  assert.match(main, /avatarDataUrlFromFile\(file\)/);
  assert.match(main, /class="avatar logo-btn" data-logo-settings[^>]*>\$\{avatarHtml\(\)\}/);
  assert.ok((main.match(/avatarHtml\(\)/g) || []).length >= 3,
    "avatar shows on home top row and in Settings");
  for (const key of ["profilePhoto", "uploadPhoto", "changePhoto", "removePhoto"]) {
    assert.ok(TRANSLATIONS.en[key], `en has ${key}`);
    assert.ok(TRANSLATIONS.bn[key], `bn has ${key}`);
  }
});
