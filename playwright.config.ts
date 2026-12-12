import { defineConfig } from "@playwright/test"

const live = process.env.IMGCOMP_URL
const baseURL = live ?? `http://127.0.0.1:4173${process.env.BASE_PATH ?? ""}/`

export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  webServer: live
    ? undefined
    : {
        command: "bun run preview --host 127.0.0.1 --port 4173 --strictPort",
        url: baseURL,
      },
})
