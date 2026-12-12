import { definePlugin, defineRule } from "@oxlint/plugins"

export const noTry = "Handle failures with Effect instead of try/catch."
export const noAny = "Use a concrete type or narrow unknown values before use."

const typedFailures = defineRule({
  create(context) {
    return {
      TryStatement(node) {
        context.report({ node, message: noTry })
      },
      TSAnyKeyword(node) {
        context.report({ node, message: noAny })
      },
    }
  },
})

export default definePlugin({
  meta: { name: "imgcomp" },
  rules: { "typed-failures": typedFailures },
})
