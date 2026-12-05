import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("CampusCC scaffold smoke test", () => {
  it("merges Tailwind classes cleanly via cn()", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
