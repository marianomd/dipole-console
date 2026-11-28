// src/lib/version.ts: is the radio's Ferrite older than the bundled release (the top bar's "available").
import { test } from "node:test";
import assert from "node:assert/strict";
import { olderThan, atLeast } from "../../src/lib/version.ts";

test("firmware capability versions reject older and unknown releases", () => {
  assert.equal(atLeast("v1.0.0-beta1", "1.0.0-beta2"), false);
  assert.equal(atLeast("1.0.0-beta2", "1.0.0-beta2"), true);
  assert.equal(atLeast("1.0.0-rc1", "1.0.0-beta2"), true);
  assert.equal(atLeast("unknown", "1.0.0-beta2"), false);
  assert.equal(atLeast("", "1.0.0-beta2"), false);
});

test("version: older by number, with or without the v", () => {
  assert.equal(olderThan("v0.8.3", "v0.8.4"), true);
  assert.equal(olderThan("0.8.3", "v0.8.4"), true);
  assert.equal(olderThan("v0.7.9", "v0.8.0"), true);
  assert.equal(olderThan("v0.8.9", "v0.8.10"), true, "by number, not as text");
});

test("version: the same or newer is never older", () => {
  assert.equal(olderThan("v0.8.4", "v0.8.4"), false);
  assert.equal(olderThan("v0.8.5", "v0.8.4"), false);
  assert.equal(olderThan("v0.8.10", "v0.8.9"), false);
  assert.equal(olderThan("v1.0.0", "v0.9.9"), false);
});

test("version: an unreadable version never asks for an update", () => {
  assert.equal(olderThan("", "v0.8.4"), false);
  assert.equal(olderThan("dev", "v0.8.4"), false);
  assert.equal(olderThan("v0.8.3", ""), false);
  assert.equal(olderThan("v0.8", "v0.8.4"), false);
});

test("Dipole prereleases sort before final; metadata is ignored",()=>{
 assert.equal(olderThan("1.0.0-beta1","1.0.0-beta2"),true);
 assert.equal(olderThan("1.0.0-beta2","1.0.0-rc1"),true);
 assert.equal(olderThan("1.0.0-rc1","1.0.0"),true);
 assert.equal(olderThan("1.0.0","1.0.0-rc1"),false);
 assert.equal(olderThan("1.0.0+gaaaa","1.0.0+gbbbb"),false);
 assert.equal(olderThan("1.0.0-beta.9","1.0.0-beta.10"),true);
});
