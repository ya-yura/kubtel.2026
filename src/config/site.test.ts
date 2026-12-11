import { describe, expect, it } from "vitest";
import { SITE } from "@config/site";

describe("service locations", () => {
  it("keeps only the active service areas and defaults to Krasnodar", () => {
    expect(SITE.serviceLocations).toEqual([
      "Краснодар",
      "Динская",
      "Яблоновский",
      "Тлюстенхабль",
      "Новая Адыгея"
    ]);
    expect(SITE.serviceLocations[0]).toBe("Краснодар");
  });
});
