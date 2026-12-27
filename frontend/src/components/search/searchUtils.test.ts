import { describe, expect, it } from "vitest";

import { groupNav, visibleNavFor } from "../../layouts/navigation";
import { fold, highlight, matchPages, readRecent } from "./searchUtils";

describe("Turkish-insensitive folding", () => {
  it("treats ı/i, ş/s, ğ/g, ü/u, ö/o, ç/c and case as equal, keeping the length", () => {
    expect(fold("IŞIK Çelik Ağır Ürün Öz")).toBe("isik celik agir urun oz");
    expect(fold("İstanbul").length).toBe("İstanbul".length);
  });
  it("highlights the matching part of the original text", () => {
    expect(highlight("Değirmenci Otomotiv", "otomo")).toEqual(["Değirmenci ", "Otomo", "tiv"]);
    expect(highlight("Bursa", "xyz")).toEqual(["Bursa", "", ""]);
  });
});

describe("page matches", () => {
  const pages = [{ to: "/calibrations", label: "Kalibrasyon", icon: "x" }, { to: "/categories", label: "Kategoriler", icon: "x" }, { to: "/devices", label: "Cihazlar", icon: "x" }];
  it("finds pages by label, ignoring Turkish letters", () => {
    expect(matchPages("ka", pages).map((h) => h.to)).toEqual(["/calibrations", "/categories"]);
    expect(matchPages("cihaz", pages).map((h) => h.title)).toEqual(["Cihazlar"]);
    expect(matchPages("  ", pages)).toEqual([]);
  });
});

describe("recently opened", () => {
  it("is empty without browser storage instead of failing", () => {
    expect(readRecent()).toEqual([]);
  });
});

describe("sidebar", () => {
  it("shows staff accounts only to an administrator", () => {
    const keys = (role: "admin" | "technician") => groupNav(visibleNavFor({ role })).flatMap((g) => g.items).map((i) => i.key);
    expect(keys("technician")).not.toContain("users");
    expect(keys("admin")).toContain("users");
  });
});
