<script lang="ts">
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw"
  import { Button } from "$lib/components/ui/button"

  let { file }: { file: File } = $props()
  const data = $derived({ files: [file] })
  let state = $state<"idle" | "pending" | "failed">("idle")

  function share() {
    state = "pending"
    navigator.share(data).then(
      () => (state = "idle"),
      (error: unknown) => {
        state = error instanceof DOMException && error.name === "AbortError" ? "idle" : "failed"
      },
    )
  }
</script>

{#if typeof navigator.share === "function" && navigator.canShare?.(data)}
  <Button
    size="lg"
    variant="secondary"
    label="Share"
    onclick={share}
    disabled={state === "pending"}
  >
    {#if state === "failed"}
      <span role="alert" aria-label="Share failed"><RotateCcw size={16} class="text-accent" /></span
      >
    {/if}
  </Button>
{/if}
