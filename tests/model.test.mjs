import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../web/model.mjs";
test("street aliases and a new year with a renamed shop", () => {
  assert.equal(M.find([["W 4TH AV", "b", 9]], "West 4th Avenue").length, 1);
  let rows = [
    [2020, "1", "", "A"],
    [2030, "1", "", "B"],
  ];
  assert.equal(M.group(rows, 2020, 2030, "change").length, 1);
  assert.equal(M.group(rows, 2020, 2030, "second").length, 0);
  assert.equal(M.group(rows, 2020, 2020, "change").length, 0);
});
