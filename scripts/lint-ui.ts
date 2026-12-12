import { globSync, readFileSync } from "node:fs"
import { parse, type AST } from "svelte/compiler"
import { walk } from "zimmerframe"
import { noTry, noAny } from "./lint"

type TemplateNode =
  | AST.TemplateNode
  | AST.Fragment
  | { type: "TSAnyKeyword"; start: number }
  | { type: "TryStatement"; start: number }

const controls = new Set([
  "button",
  "a",
  "label",
  "Button",
  "Radio",
  "MenuItem",
  "Menu.Item",
  "NavLink",
])

function isLabel(path: TemplateNode[]) {
  const owner = path.findLast(
    (node) => node.type === "Component" || (node.type === "RegularElement" && node.name !== "span"),
  )
  return owner && "name" in owner && controls.has(owner.name)
}

const styles = [
  [/\b(?:badge|pill)s?\b/i, "Use plain data without badges or pills."],
  [
    /\brounded-(?:full|\[(?:\d{3,}px|50%)\])|border-radius\s*:\s*(?:\d{3,}px|50%)/i,
    "Use a small corner radius.",
  ],
  [
    /\b(?:bg-(?:linear|radial|conic|gradient)|(?:linear|radial|conic)-?gradient)\b/i,
    "Use solid colors.",
  ],
] as const

for (const file of globSync("src/**/*.{svelte,css,js,ts,html,svg}")) {
  const source = readFileSync(file, "utf8")

  function report(index: number, message: string) {
    const line = source.slice(0, index).split("\n").length
    console.error(`${file}:${line}: ${message}`)
    process.exitCode = 1
  }

  for (const [pattern, message] of styles) {
    const match = pattern.exec(source)
    if (match) report(match.index, message)
  }

  if (!file.endsWith(".svelte")) continue

  function checkText(text: string, start: number, path: TemplateNode[]) {
    if (!/\p{L}/u.test(text)) return
    if (isLabel(path) && text.trim().split(/\s+/).length <= 4 && !/[.!?]/.test(text)) return
    report(start, "Keep visible text to short control labels. Remove subtitles and descriptions.")
  }

  walk<TemplateNode, null>(parse(source, { modern: true }).fragment, null, {
    TryStatement(node) {
      report(node.start, noTry)
    },
    TSAnyKeyword(node) {
      report(node.start, noAny)
    },
    Text(node, { path }) {
      const parent = path.at(-1)
      if (
        parent?.type === "Fragment" ||
        (parent?.type === "Attribute" && parent.name === "label")
      ) {
        checkText(node.data, node.start, path)
      }
    },
    ExpressionTag(node, { path, next }) {
      next()
      if (path.at(-1)?.type !== "Fragment") return
      const expression = node.expression
      if (expression.type === "Literal" && typeof expression.value === "string") {
        checkText(expression.value, node.start, path)
      }
    },
    SvelteHead() {},
  })
}
