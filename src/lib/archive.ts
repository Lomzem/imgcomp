export async function downloadZip(files: File[], signal: AbortSignal) {
  const { zipSync } = await import("fflate")
  signal.throwIfAborted()
  const entries: Record<string, Uint8Array> = {}
  const names = new Set<string>()
  for (const file of files) {
    let name = file.name
    let index = 1
    while (names.has(name.toLowerCase())) {
      name = file.name.replace(/\.[^.]+$/, ` (${++index})$&`)
    }
    names.add(name.toLowerCase())
    entries[name] = new Uint8Array(await file.arrayBuffer())
    signal.throwIfAborted()
  }
  const blob = new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = "imgcomp.zip"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
