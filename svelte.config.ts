import adapter from "@sveltejs/adapter-static"
import type { Config } from "@sveltejs/kit"

const path = process.env.BASE_PATH?.replace(/^\/+|\/+$/g, "")

export default {
  kit: {
    adapter: adapter(),
    paths: { base: path ? `/${path}` : "" },
  },
} satisfies Config
