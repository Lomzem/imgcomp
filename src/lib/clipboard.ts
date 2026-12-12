import * as Effect from "effect/Effect"

async function png(file: File) {
  if (file.type === "image/png") return file
  const image = await createImageBitmap(file)
  return new Promise<Blob>((resolve, reject) => {
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Canvas unavailable")
    context.drawImage(image, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("PNG conversion failed"))
    }, "image/png")
  }).finally(() => image.close())
}

export async function copyImage(file: File): Promise<boolean> {
  const write = Effect.tryPromise(() =>
    navigator.clipboard.write([new ClipboardItem({ "image/png": png(file) })]),
  )
  return Effect.runPromise(Effect.isSuccess(write))
}
