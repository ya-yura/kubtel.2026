import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("publishes existing Strapi content with the updated service contracts", () => {
  const keys = [
    "copy/components/sections/ChannelList.json",
    "copy/pages/careers.json",
    "business/telephony-pricing.json",
    "configurator/individual.json",
    "tariff-options.json",
    "tariffs/home-100.json"
  ];
  const sources = keys.map((sourceKey) => ({
    sourceKey,
    data: JSON.parse(readFileSync(`src/content/${sourceKey}`, "utf8"))
  }));
  const records = structuredClone(sources);
  const [channels, careers, telephony, configurator, options, tariff] = records.map(
    ({ data }) => data
  );
  channels.p_3 = "Подборка редактора";
  delete channels.button_18;
  delete channels.button_19;
  delete channels.label_17;
  delete careers.message_55;
  careers.span_37 = "Файл резюме";
  delete telephony.ordinary.lineMonthly;
  const fields = configurator.services.find(({ id }) => id === "internet").fields;
  fields.find(({ id }) => id === "router-rent-count").monthlyPrice = 150;
  fields
    .find(({ id }) => id === "internet-router")
    .choices.find(({ id }) => id === "router-rent").monthlyPrice = 0;
  options.routerRent.monthly = 150;
  tariff.routerRentPrice = 150;
  records.push({ sourceKey: "copy/lib/careers/resume.json", data: { data_1: "Архив" } });
  const adapted = validateSnapshot(snapshot(...records), sources);
  const expected = structuredClone(sources);
  expected[0].data.p_3 = "Подборка редактора";
  assert.deepEqual(adapted, expected);
  assert.equal(options.routerRent.monthly, 150);
  assert.deepEqual(validateSnapshot(snapshot(...adapted), sources), adapted);
});
