import { readFile } from "node:fs/promises"
import { expect, test, type Page } from "@playwright/test"
import { unzipSync } from "fflate"

test.beforeEach(async ({ page }) => {
  await page.goto("")
  await expect(page.locator('input[type="file"]')).toBeEnabled()
})

async function accessible(page: Page, urls: string[]) {
  return page.evaluate(
    (links) =>
      Promise.all(
        links.map((link) =>
          fetch(link).then(
            (response) => response.ok,
            () => false,
          ),
        ),
      ),
    urls,
  )
}

test("a phone can share, copy and save a smaller JPEG locally, then release both previews", async ({
  page,
  context,
}) => {
  const origin = new URL(page.url()).origin
  const unexpectedRequests: string[] = []
  context.on("request", (request) => {
    const url = new URL(request.url())
    if (!url.protocol.startsWith("http")) return
    if (url.origin !== origin || request.method() !== "GET") unexpectedRequests.push(request.url())
  })
  await context.grantPermissions(["clipboard-write", "clipboard-read"], { origin })
  await page.setViewportSize({ width: 390, height: 844 })
  const sheet = await page.evaluateHandle(() => {
    const received: { payload?: ShareData; active?: boolean } = {}
    navigator.canShare = (data) => data?.files?.length === 1
    navigator.share = async (data) => {
      received.active = navigator.userActivation.isActive
      received.payload = data
    }
    return received
  })
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 2400
    canvas.height = 1200
    return canvas.toDataURL("image/jpeg")
  })
  const buffer = Buffer.from(image.split(",")[1], "base64")
  const chooser = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Choose images" }).click()
  await (await chooser).setFiles({ name: "photo.v1.jpg", mimeType: "image/jpeg", buffer })
  const save = page.getByRole("link", { name: "Save", exact: true })
  await expect(save).toBeInViewport()
  const result = page.getByAltText("Compressed", { exact: true })
  const touchable = await result.evaluate((img) => {
    const { x, y, width, height } = img.getBoundingClientRect()
    return document.elementFromPoint(x + width / 2, y + height / 2) === img
  })
  expect(touchable).toBe(true)
  const share = page.getByRole("button", { name: "Share", exact: true })
  await expect(share).toBeInViewport()
  await share.click()
  const shared = await sheet.evaluate(async ({ payload, active }) => {
    const file = payload?.files?.[0]
    return {
      active,
      url: payload?.url,
      count: payload?.files?.length,
      name: file?.name,
      type: file?.type,
      bytes: file instanceof File ? Array.from(new Uint8Array(await file.arrayBuffer())) : [],
    }
  })
  expect(shared.active).toBe(true)
  expect(shared.url).toBeUndefined()
  expect(shared.count).toBe(1)
  expect(shared.name).toBe("photo.v1-compressed.jpg")
  expect(shared.type).toBe("image/jpeg")
  await page.getByRole("button", { name: "Copy", exact: true }).click()
  await expect(page.getByRole("status", { name: "Copied" })).toBeVisible()
  const clipboardSize = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const bitmap = await createImageBitmap(await item.getType("image/png"))
    const dimensions = [bitmap.width, bitmap.height]
    bitmap.close()
    return dimensions
  })
  expect(clipboardSize).toEqual([1600, 800])
  const downloading = page.waitForEvent("download")
  await save.click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe("photo.v1-compressed.jpg")
  const bytes = await readFile(await download.path())
  expect(Buffer.from(shared.bytes)).toEqual(bytes)
  expect(bytes.length).toBeLessThan(buffer.length)
  expect(bytes.subarray(0, 3)).toEqual(Buffer.from([255, 216, 255]))
  const dimensions = await page.evaluate(async (data) => {
    const img = new Image()
    img.src = "data:image/jpeg;base64," + data
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  }, bytes.toString("base64"))
  expect(dimensions).toEqual([1600, 800])
  expect(unexpectedRequests).toEqual([])

  const compare = page.getByRole("button", { name: "Compare", exact: true })
  const slider = page.getByRole("slider", { name: "Compare images" })
  await compare.click()
  await expect(slider).toBeVisible()
  await compare.click()
  await expect(slider).toBeHidden()
  const urls = [
    await page
      .getByAltText("Original", { exact: true })
      .evaluate((img: HTMLImageElement) => img.src),
    await save.evaluate((link: HTMLAnchorElement) => link.href),
  ]
  expect(await accessible(page, urls)).toEqual([true, true])
  await page.getByRole("button", { name: "More" }).click()
  await page.getByRole("button", { name: "Remove image" }).click()
  expect(await accessible(page, urls)).toEqual([false, false])
})

test("a phone can add or paste in one tap and swipe between results", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await context.grantPermissions(["clipboard-write", "clipboard-read"], { origin: page.url() })
  const png = await page.evaluate(() => document.createElement("canvas").toDataURL())
  const image = { mimeType: "image/png", buffer: Buffer.from(png.split(",")[1], "base64") }
  await page.locator('input[type="file"]').setInputFiles({ ...image, name: "first.png" })
  const save = page.getByRole("link", { name: "Save", exact: true })
  await expect(save).toHaveAttribute("download", "first-compressed.png")

  const add = page.getByRole("button", { name: "Add images" })
  await expect(add).toBeInViewport()
  const chooser = page.waitForEvent("filechooser")
  await add.click()
  await (await chooser).setFiles({ ...image, name: "second.png" })
  await expect(save).toHaveAttribute("download", "second-compressed.png")

  await page.getByRole("button", { name: "Copy", exact: true }).click()
  await expect(page.getByRole("status", { name: "Copied" })).toBeVisible()
  const paste = page.getByRole("button", { name: "Paste", exact: true })
  await expect(paste).toBeInViewport()
  await paste.click()
  await expect(save).toHaveAttribute("download", "pasted-image-compressed.png")
  await page.getByRole("button", { name: "first.png" }).click()
  await expect(save).toHaveAttribute("download", "first-compressed.png")

  const touch = await context.newCDPSession(page)
  const swipe = async (direction: "left" | "right") => {
    const image = await page.getByAltText("Compressed", { exact: true }).boundingBox()
    if (!image) throw new Error("Preview unavailable")
    const y = image.y + image.height / 2
    const start = image.x + image.width / 2
    const offset = (image.width / 4) * (direction === "left" ? 1 : -1)
    const send = (type: "touchStart" | "touchMove", x: number) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y }] })
    await send("touchStart", start + offset)
    await send("touchMove", start)
    await send("touchMove", start - offset)
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  }
  await swipe("left")
  await expect(save).toHaveAttribute("download", "second-compressed.png")
  await swipe("right")
  await expect(save).toHaveAttribute("download", "first-compressed.png")
})

test("a bad drop does not block a ZIP with two same-name images", async ({ page }) => {
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas")
    canvas.width = 128
    canvas.height = 64
    const draw = canvas.getContext("2d")
    if (!draw) throw new Error("Canvas unavailable")
    const images = new DataTransfer()
    for (const color of ["red", "blue"]) {
      draw.fillStyle = color
      draw.fillRect(32, 0, 64, 64)
      const blob = await fetch(canvas.toDataURL()).then((response) => response.blob())
      images.items.add(new File([blob], "logo.png", { type: blob.type }))
    }
    images.items.add(new File(["broken"], "bad.png", { type: "image/png" }))
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: images }))
  })
  await page.getByRole("button", { name: "bad.png" }).click()
  await expect(page.getByRole("alert")).toBeVisible()
  const downloading = page.waitForEvent("download")
  await page.getByRole("button", { name: "Save all" }).click()
  const files = unzipSync(await readFile(await (await downloading).path()))
  expect(Object.keys(files)).toHaveLength(2)
  const colors = await page.evaluate(
    async (images) => {
      const canvas = document.createElement("canvas")
      const draw = canvas.getContext("2d")
      if (!draw) throw new Error("Canvas unavailable")
      return Promise.all(
        images.map(async (data) => {
          const img = new Image()
          img.src = "data:image/png;base64," + data
          await img.decode()
          draw.drawImage(img, 0, 0)
          return [draw.getImageData(0, 0, 1, 1).data[3], ...draw.getImageData(64, 32, 1, 1).data]
        }),
      )
    },
    Object.values(files).map((bytes) => Buffer.from(bytes).toString("base64")),
  )
  expect(colors).toEqual([
    [0, 255, 0, 0, 255],
    [0, 0, 0, 255, 255],
  ])
})

test("clearing a busy batch leaves only the next paste", async ({ page }) => {
  const scripts = Promise.withResolvers<void>()
  await page.route("**/*.js", async (route) => {
    await scripts.promise
    await route.continue()
  })
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas")
    const blob = await fetch(canvas.toDataURL()).then((response) => response.blob())
    const images = new DataTransfer()
    for (let i = 0; i < 5; i++) images.items.add(new File([blob], i + ".png", { type: blob.type }))
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: images }))
  })
  await expect(page.getByRole("progressbar")).toBeVisible()
  await page.getByRole("button", { name: "More" }).click()
  await page.getByRole("button", { name: "Clear all" }).click()
  scripts.resolve()
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas")
    const blob = await fetch(canvas.toDataURL("image/webp")).then((response) => response.blob())
    const clipboardData = new DataTransfer()
    clipboardData.items.add(new File([blob], "next.webp", { type: blob.type }))
    window.dispatchEvent(new ClipboardEvent("paste", { clipboardData }))
  })
  const save = page.getByRole("link", { name: "Save", exact: true })
  await expect(save).toHaveAttribute("download", "next-compressed.webp")
  const next = page.waitForEvent("download")
  await save.click()
  const bytes = await readFile(await (await next).path())
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP")
  await expect(page.getByRole("button", { name: "Save all" })).toHaveCount(0)
})

test("a theme override survives reload until system mode is restored", async ({ page }) => {
  const root = page.locator("html")
  const more = page.getByRole("button", { name: "More" })
  await page.emulateMedia({ colorScheme: "light" })
  await expect(root).toHaveCSS("color-scheme", "light")
  await more.click()
  await page.getByRole("radio", { name: "Dark" }).click()
  await page.reload()
  await expect(root).toHaveCSS("color-scheme", "dark")
  await more.click()
  await page.getByRole("radio", { name: "System" }).click()
  await expect(root).toHaveCSS("color-scheme", "light")
})
