import assert from "node:assert/strict";
import { test } from "node:test";
import { named, whose } from "../account.js";

const accounts = { logins: ["elif-shop", "deniz"], active: "elif-shop" };
const is = (more) => { const { login, missing } = whose({ accounts, weavr: null, first: null, chosen: null, ...more }); return [login, missing]; };

test("it is the one that Weavr uses, whichever gh uses by itself", () => {
  assert.deepEqual(is({ weavr: "deniz" }), ["deniz", null]);
  assert.deepEqual(is({ weavr: "Deniz" }), ["deniz", null], "as gh writes it");
});

test("without one in Weavr, or if gh does not have it, it is the active one, and the second is said", () => {
  assert.deepEqual(is({}), ["elif-shop", null]);
  assert.deepEqual(is({ weavr: "can" }), ["elif-shop", "can"]);
  assert.deepEqual(is({ accounts: { logins: ["ada"], active: null } }), ["ada", null]);
  assert.deepEqual(is({ accounts: { logins: [], active: null }, weavr: "can" }), [null, "can"]);
});

test("the one from the settings comes before that of Weavr", () => {
  assert.deepEqual(is({ weavr: "deniz", first: "ELIF-shop" }), ["elif-shop", null]);
  assert.deepEqual(is({ weavr: "deniz", first: "can" }), ["deniz", "can"]);
});

test("a choice holds until Weavr uses another account, or gh does not have it any more", () => {
  const chosen = { login: "elif-shop", by: "deniz" };
  assert.deepEqual(is({ weavr: "deniz", chosen }), ["elif-shop", null]);
  assert.deepEqual(is({ weavr: "ada", chosen, accounts: { logins: ["elif-shop", "deniz", "ada"], active: "deniz" } }), ["ada", null]);
  assert.deepEqual(is({ weavr: "deniz", chosen: { login: "can", by: "deniz" } }), ["deniz", null]);
  assert.deepEqual(is({ chosen: { login: "deniz", by: null } }), ["deniz", null]);
});

test("a name is read with and without @", () => assert.deepEqual([" @deniz ", "deniz", " ", "", undefined].map(named), ["deniz", "deniz", null, null, null]));
