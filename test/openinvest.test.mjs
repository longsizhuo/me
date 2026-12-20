import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { esc, loadLocales, renderLlmsTxt, renderShell } from "../scripts/geo.mjs";
import { pose } from "../src/components/openinvest/wing.js";

test("OpenInvest survives a CMS locale refresh and is readable without JavaScript", () => {
  const feature = JSON.parse(readFileSync("src/i18n/openinvest.json", "utf8"));
  const locales = loadLocales();
  const shell = renderShell(locales);
  const summary = renderLlmsTxt(locales);
  assert.equal(shell.match(/id="openinvest"/g)?.length, 1);
  for (const value of [feature.name, feature.repository, feature.zh.url, feature.en.url,
    feature.zh.description, feature.en.description]) {
    assert.ok(shell.includes(esc(value)));
    assert.ok(summary.includes(value));
  }
});

test("The wing rises, drives down and returns to the same glide in either direction", () => {
  const tip = (progress) => {
    const joints = pose(progress);
    const point = [915, -315, -100];
    for (const joint of [joints.tip, joints.arm, joints.shoulder]) {
      joint(point, 1);
    }
    return point;
  };
  const glide = tip(0);
  const drive = tip(.44);
  assert.ok(tip(.19)[1] < glide[1]);
  assert.ok(drive[1] > 0);
  assert.notEqual(drive[2], glide[2]);
  tip(.60);
  assert.deepEqual(tip(1).map(Math.round), glide);
  assert.deepEqual(tip(.44), drive);
});
