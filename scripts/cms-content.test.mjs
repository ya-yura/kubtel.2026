import assert from "node:assert/strict";
import { test } from "vitest";
import { validateSnapshot } from "./cms-content.mjs";

const about = { sourceKey: "copy/pages/about.json", data: { heading: "О компании" } };
const oldFaq = { sourceKey: "faq/old.json", data: { question: "Старый вопрос" } };
const replacement = { sourceKey: "faq/new.json", data: { question: "Новый вопрос" } };
const sources = [about, oldFaq];
const snapshot = (...records) => ({ version: 1, records });

test("reads revised published text and supports replacing a collection entry", () => {
  const edited = { ...about, data: { heading: "О нашей компании" } };
  assert.deepEqual(validateSnapshot(snapshot(edited, replacement), sources), [edited, replacement]);
});

test("rejects unpublished fixed records and broken text contracts", () => {
  assert.throws(() => validateSnapshot(snapshot(replacement), sources), /не опубликована/);
  assert.throws(
    () => validateSnapshot(snapshot({ ...about, data: { heading: 7 } }), sources),
    /набор текстовых полей/
  );
});

test("rejects duplicate, unknown and unsafe keys", () => {
  assert.throws(
    () => validateSnapshot(snapshot(about, replacement, replacement), sources),
    /Повтор/
  );
  assert.throws(
    () => validateSnapshot(snapshot(about, { ...replacement, sourceKey: "../.env" }), sources),
    /Недопустимый ключ/
  );
  assert.throws(
    () =>
      validateSnapshot(snapshot(about, { ...replacement, sourceKey: "other/new.json" }), sources),
    /неизвестный ключ/
  );
});
