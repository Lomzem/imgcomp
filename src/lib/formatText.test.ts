import { expect, it } from "vitest"
import { formatSize, formatSizeReduction } from "./formatText"

it.each([
  [0, "0 Bytes"],
  [-1, "0 Bytes"],
  [Number.NaN, "0 Bytes"],
  [Number.POSITIVE_INFINITY, "0 Bytes"],
  [512, "512 Bytes"],
  [1024, "1 KB"],
  [1537, "1.5 KB"],
  [1264, "1.23 KB"],
  [1048576, "1 MB"],
] as const)("formats %s bytes as %s", (bytes, expected) => {
  expect(formatSize(bytes)).toBe(expected)
})

it.each([
  [500, 200, "-60%"],
  [500, 500, "0%"],
  [500, 550, "+10%"],
  [500, 501, "+<1%"],
] as const)("shows the change from %i to %i bytes", (before, after, expected) => {
  expect(formatSizeReduction(before, after)).toBe(expected)
})
