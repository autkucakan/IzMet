import { expect, it } from "vitest";
import tr from "./tr.json";
import en from "./en.json";

function keys(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [prefix + k])).sort();
}

it("has every Turkish key in English and vice versa (no Turkish left on the English screens)", () => {
  expect(keys(tr)).toEqual(keys(en));
});

