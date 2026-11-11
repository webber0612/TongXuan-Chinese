import { describe, expect, it } from "vitest";
import { characterVocabulary } from "./vocabulary";

describe("characterVocabulary", () => {
  it("filters unrelated words, avoids duplicates, and falls back to the example", () => {
    const words = [{ word: "你好" }, { word: "不好" }, { word: "我們" }, { word: "你好" }];
    expect(characterVocabulary("我", "我", words, "我們")).toEqual(["我們"]);
    expect(characterVocabulary("我", "我", [{ word: "你好" }], "例詞")).toEqual(["例詞"]);
  });
});
