import { globSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";

type EditorFile = {
  file: string;
  fields: Array<{ name: string; widget: string }>;
};

describe("Decap editorial records", () => {
  it("exposes every text record and every value as an editable field", () => {
    const config = parse(readFileSync("scripts/cms/legacy-decap-config.yml", "utf8")) as {
      collections: Array<{ files?: EditorFile[] }>;
    };
    const files = Object.groupBy(
      config.collections.flatMap((collection) => collection.files ?? []),
      (entry) => entry.file
    );
    const editorialRecords = globSync("src/content/copy/**/*.json");

    expect(editorialRecords.length).toBeGreaterThan(0);

    for (const record of editorialRecords) {
      const path = record.replaceAll("\\", "/");
      const registered = files[path] ?? [];
      const values = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;

      expect(registered, path).toHaveLength(1);
      expect(registered[0].fields.map((field) => field.name).sort(), path).toEqual(
        Object.keys(values).sort()
      );
      expect(
        registered[0].fields.every((field) => ["string", "text"].includes(field.widget)),
        path
      ).toBe(true);
      expect(
        Object.values(values).every((value) => typeof value === "string"),
        path
      ).toBe(true);
    }

    for (const path of [
      "src/content/configurator/individual.json",
      "src/content/business/telephony-pricing.json",
      "src/content/business/calculator-pricing.json"
    ]) {
      expect(files[path], path).toHaveLength(1);
    }
  });
});
