<script lang="ts">
  import ImageOff from "@lucide/svelte/icons/image-off"
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw"
  import { onDestroy } from "svelte"
  import { Batch } from "$lib/batch.svelte"
  import { Button } from "$lib/components/ui/button"
  import CopyImage from "./components/CopyImage.svelte"
  import Import from "./components/Import.svelte"
  import Preview from "./components/Preview.svelte"
  import ShareImage from "./components/ShareImage.svelte"

  const batch = new Batch()
  let index = $state(0)
  let archiveFailed = $state(false)
  let strip = $state<HTMLDivElement>()
  const active = $derived(batch.jobs.at(index))
  const multiple = $derived(batch.jobs.length > 1)
  const ready = $derived(batch.jobs.filter((job) => job.state.status === "ready").length)
  const busy = $derived(
    batch.jobs.some(({ state }) => state.status === "working" || state.status === "queued"),
  )

  function add(files: Iterable<File>) {
    index = batch.jobs.length
    batch.add(files)
    archiveFailed = false
  }

  function remove() {
    if (!active) return
    batch.remove(active)
    index = Math.max(0, Math.min(index, batch.jobs.length - 1))
    archiveFailed = false
  }

  async function download() {
    archiveFailed = (await batch.downloadAll()) === false
  }

  function revealSelection() {
    strip?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  function step(direction: -1 | 1) {
    if (batch.jobs[index + direction]) index += direction
  }

  $effect(revealSelection)
  onDestroy(() => batch.clear())
</script>

<svelte:window onresize={revealSelection} />

<main
  class="mx-auto flex h-dvh min-h-fit w-full max-w-[58rem] flex-col gap-3 px-4 py-3 sm:gap-4 sm:py-6"
  class:editing={active}
  aria-label="Image compressor"
>
  {#if active}
    {#key active}
      <Preview
        job={active}
        {add}
        {remove}
        {step}
        clear={multiple ? () => batch.clear() : undefined}
      />
    {/key}
    <div class="toolbar flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-center sm:gap-6">
      {#if multiple}
        <div bind:this={strip} class="flex min-w-0 gap-2 overflow-x-auto p-1 sm:flex-1">
          {#each batch.jobs as job, i (job)}
            <button
              type="button"
              class="grid size-12 shrink-0 cursor-pointer scroll-m-1 place-items-center overflow-hidden rounded-lg bg-muted aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-primary"
              title={job.file.name}
              aria-label={job.file.name}
              aria-pressed={job === active}
              onclick={() => (index = i)}
            >
              {#if job.state.status === "failed"}
                <ImageOff class="text-accent" />
              {:else}
                <img
                  src={job.url}
                  alt=""
                  loading="lazy"
                  class="size-full object-cover"
                  class:opacity-50={job.state.status !== "ready"}
                />
              {/if}
            </button>
          {/each}
        </div>
      {/if}
      <div class="actions flex justify-center gap-2">
        {#if active.state.status === "ready"}
          {#key active}
            <CopyImage file={active.state.file} />
            <ShareImage file={active.state.file} />
          {/key}
          <Button
            size="lg"
            variant="secondary"
            label="Save"
            href={active.state.url}
            download={active.state.file.name}
          />
        {:else if active.state.status === "failed"}
          <Button size="lg" label="Retry" onclick={() => active && batch.retry(active)}>
            <RotateCcw size={18} />
          </Button>
        {:else}
          <Button size="lg" label="Save" disabled>
            <LoaderCircle size={18} class="animate-spin" />
          </Button>
        {/if}
        {#if multiple}
          <Button
            size="lg"
            variant="secondary"
            label="Save all"
            disabled={busy || ready < 2 || batch.packing}
            onclick={download}
          >
            {#if batch.packing}
              <LoaderCircle class="animate-spin" size={16} />
            {:else if archiveFailed}
              <span role="alert" aria-label="Archive failed"
                ><RotateCcw class="text-accent" size={16} /></span
              >
            {/if}
          </Button>
        {/if}
      </div>
    </div>
  {:else}
    <Import {add} />
  {/if}
</main>

<style>
  main {
    --menu-top: 3.75rem;
  }

  @media (min-width: 40rem) {
    main {
      --menu-top: 4.5rem;
    }
  }

  @media (width < 24rem), (height <= 35rem) {
    .actions > :global([data-slot="button"]) {
      min-width: max-content;
      padding-inline: 0.25rem;
      font-size: 0.875rem;
    }
  }

  @media (min-width: 34rem) and (max-height: 35rem) {
    main {
      --menu-top: 3.25rem;
      padding-block: 0.375rem;
    }

    .editing {
      display: grid;
      grid-template-columns: 1fr 17.5rem;
      grid-template-rows: auto 1fr auto;
      gap: 0.5rem 1rem;
    }

    .toolbar {
      flex-direction: column;
      padding-bottom: 0;
      gap: 0.5rem;
      align-items: stretch;
    }
  }
</style>
