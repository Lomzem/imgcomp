import imageCompression from "browser-image-compression"
import workerScript from "browser-image-compression/dist/browser-image-compression.js?url"
import * as Effect from "effect/Effect"
import * as Semaphore from "effect/Semaphore"
import { downloadZip } from "./archive"

const extensions = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
])

export const accept = [...extensions.keys()].join(",")

type State =
  | { status: "queued" }
  | { status: "working"; progress: number }
  | { status: "ready"; file: File; url: string }
  | { status: "failed" }

function outputFile(name: string, blob: Blob) {
  const extension = extensions.get(blob.type)
  if (!extension || !blob.size) throw new Error("Invalid encoder output")
  const base = name.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "") || "image"
  return new File([blob], `${base}-compressed.${extension}`, { type: blob.type })
}

class Job {
  readonly file: File
  readonly url: string
  #state = $state.raw<State>({ status: "queued" })
  #cancel?: () => void

  constructor(file: File) {
    this.file = file
    this.url = URL.createObjectURL(file)
  }

  get state() {
    return this.#state
  }

  start(slots: Semaphore.Semaphore) {
    if (!extensions.has(this.file.type)) {
      this.#state = { status: "failed" }
      return
    }
    this.#state = { status: "queued" }
    const encode = Effect.tryPromise(async (signal) => {
      this.#state = { status: "working", progress: 0 }
      const blob = await imageCompression(this.file, {
        signal,
        maxSizeMB: 0.8,
        maxWidthOrHeight: 1600,
        initialQuality: 0.86,
        preserveExif: false,
        libURL: new URL(workerScript, document.baseURI).href,
        onProgress: (progress) => {
          this.#state = { status: "working", progress }
        },
      })
      return outputFile(this.file.name, blob)
    })
    this.#cancel = Effect.runCallback(
      slots.withPermit(encode).pipe(
        Effect.match({
          onFailure: () => {
            this.#state = { status: "failed" }
          },
          onSuccess: (file) => {
            this.#state = { status: "ready", file, url: URL.createObjectURL(file) }
          },
        }),
      ),
    )
  }

  dispose() {
    this.#cancel?.()
    URL.revokeObjectURL(this.url)
    if (this.state.status === "ready") URL.revokeObjectURL(this.state.url)
  }
}

export type { Job }

export class Batch {
  #slots = Semaphore.makeUnsafe(2)
  #jobs = $state.raw<readonly Job[]>([])
  #archive = $state.raw<AbortController>()

  get packing() {
    return this.#archive !== undefined
  }

  get jobs() {
    return this.#jobs
  }

  add(files: Iterable<File>) {
    const added = Array.from(files, (file) => new Job(file))
    this.#jobs = [...this.jobs, ...added]
    for (const job of added) job.start(this.#slots)
    return added
  }

  retry(job: Job) {
    if (this.jobs.includes(job) && job.state.status === "failed") job.start(this.#slots)
  }

  remove(job: Job) {
    this.#cancelArchive()
    this.#jobs = this.jobs.filter((current) => current !== job)
    job.dispose()
  }

  clear() {
    this.#cancelArchive()
    for (const job of this.jobs) job.dispose()
    this.#jobs = []
  }

  #cancelArchive() {
    this.#archive?.abort()
    this.#archive = undefined
  }

  async downloadAll() {
    if (this.packing) return
    const files = this.jobs.flatMap(({ state }) => (state.status === "ready" ? [state.file] : []))
    if (!files.length) return false
    const archive = new AbortController()
    this.#archive = archive
    const zip = Effect.tryPromise(() => downloadZip(files, archive.signal))
    const ok = await Effect.runPromise(Effect.isSuccess(zip))
    if (archive.signal.aborted) return
    this.#archive = undefined
    return ok
  }
}
