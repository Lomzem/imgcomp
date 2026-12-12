<script lang="ts">
  import Copy from "@lucide/svelte/icons/copy"
  import CopyCheck from "@lucide/svelte/icons/copy-check"
  import CopyX from "@lucide/svelte/icons/copy-x"
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import { copyImage } from "$lib/clipboard"
  import { Button } from "$lib/components/ui/button"

  let { file }: { file: File } = $props()
  let state = $state<"idle" | "pending" | "copied" | "failed">("idle")

  async function copy() {
    state = "pending"
    state = (await copyImage(file)) ? "copied" : "failed"
  }

  $effect(() => {
    if (state !== "copied" && state !== "failed") return
    const reset = setTimeout(() => (state = "idle"), 1600)
    return () => clearTimeout(reset)
  })
</script>

{#if typeof navigator.clipboard?.write === "function" && typeof ClipboardItem !== "undefined"}
  <Button size="lg" label="Copy" onclick={copy} disabled={state === "pending"}>
    {#if state === "copied"}
      <span role="status" aria-label="Copied"><CopyCheck size={17} class="text-success" /></span>
    {:else if state === "failed"}
      <span role="alert" aria-label="Copy failed"><CopyX size={17} class="text-accent" /></span>
    {:else if state === "pending"}
      <LoaderCircle size={17} class="animate-spin" />
    {:else}
      <Copy size={17} />
    {/if}
  </Button>
{/if}
