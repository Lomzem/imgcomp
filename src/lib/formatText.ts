const units = ["Bytes", "KB", "MB", "GB", "TB", "PB"]

export function formatSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes"
  const index = Math.floor(Math.log2(bytes) / 10)
  const size = Number((bytes / 1024 ** index).toPrecision(3))
  return `${size} ${units[index]}`
}

export function formatSizeReduction(before: number, after: number) {
  if (before <= 0 || before === after) return "0%"
  const percent = Math.round((Math.abs(after - before) / before) * 100)
  return `${after > before ? "+" : "-"}${percent || "<1"}%`
}
