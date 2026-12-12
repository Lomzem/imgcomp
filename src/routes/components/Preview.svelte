<script lang="ts">
  import ChevronsLeftRight from "@lucide/svelte/icons/chevrons-left-right"
  import ArrowRight from "@lucide/svelte/icons/arrow-right"
  import ImageOff from "@lucide/svelte/icons/image-off"
  import type { ComponentProps } from "svelte"
  import Import from "./Import.svelte"
  import type { Job } from "$lib/batch.svelte"
  import { Button } from "$lib/components/ui/button"
  import { formatSize, formatSizeReduction } from "$lib/formatText"

  let {
    job,
    step,
    ...actions
  }: {
    job: Job
    step: (direction: -1 | 1) => void
  } & ComponentProps<typeof Import> = $props()
  const result = $derived(job.state)
  let comparing = $state(false)
  let split = $state(50)
  let width = $state(0)
  let height = $state(0)
  let outputWidth = $state(0)
  let outputHeight = $state(0)
  let start: { touch: Touch; time: number } | undefined

  function beginSwipe(event: TouchEvent) {
    const touch = event.touches[0]
    start = undefined
    if (comparing || event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1) return
    if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return
    start = { touch, time: event.timeStamp }
  }

  function endSwipe(event: TouchEvent) {
    const origin = start
    start = undefined
    if (!origin || event.touches.length || event.timeStamp - origin.time > 500) return
    const end = event.changedTouches[0]
    if (end.identifier !== origin.touch.identifier) return
    const dx = end.clientX - origin.touch.clientX
    const dy = end.clientY - origin.touch.clientY
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 2) return
    step(dx < 0 ? 1 : -1)
  }
</script>

<header class="flex items-center gap-1">
  <Import {...actions} name={job.file.name}>
    {#if result.status === "ready"}
      <Button
        label="Compare"
        variant={comparing ? "secondary" : "ghost"}
        aria-pressed={comparing}
        onclick={() => (comparing = !comparing)}
      />
    {/if}
  </Import>
</header>

<div
  role="group"
  aria-label="Image preview"
  class="relative col-start-1 row-span-full flex min-h-32 flex-1 items-center justify-center overflow-hidden rounded-xl bg-muted"
  ontouchstart={beginSwipe}
  ontouchend={endSwipe}
  ontouchcancel={() => (start = undefined)}
  oncontextmenu={() => (start = undefined)}
>
  {#if result.status === "failed"}
    <div role="alert" aria-label="Compression failed" title="Compression failed">
      <ImageOff class="text-accent" size={56} />
    </div>
  {:else}
    <img
      class="absolute inset-0 size-full object-contain"
      src={job.url}
      alt="Original"
      bind:naturalWidth={width}
      bind:naturalHeight={height}
      hidden={!!outputWidth && !comparing}
      style:clip-path={comparing ? `inset(0 ${100 - split}% 0 0)` : undefined}
    />
    {#if result.status === "ready"}
      <img
        class="absolute inset-0 size-full object-contain"
        src={result.url}
        alt="Compressed"
        bind:naturalWidth={outputWidth}
        bind:naturalHeight={outputHeight}
        style:clip-path={comparing ? `inset(0 0 0 ${split}%)` : undefined}
      />
      {#if comparing}
        <input
          class="peer absolute inset-0 z-10 size-full cursor-ew-resize touch-pan-y appearance-none opacity-0"
          type="range"
          min="0"
          max="100"
          bind:value={split}
          aria-label="Compare images"
          title="Compare images"
        />
        <div
          class="absolute inset-y-0 grid w-0.5 -translate-x-1/2 place-items-center bg-background shadow-[0_0_2px_black]"
          style:left={`${split}%`}
        ></div>
        <div
          class="absolute grid size-11 -translate-x-1/2 place-items-center rounded-lg bg-background shadow-md peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
          style:left={`clamp(1.5rem, ${split}%, 100% - 1.5rem)`}
        >
          <ChevronsLeftRight />
        </div>
      {/if}
    {:else}
      <progress
        class="absolute inset-x-0 bottom-0 h-1 w-full accent-primary"
        aria-label="Compressing image"
        max="100"
        value={result.status === "working" ? result.progress : undefined}
      ></progress>
    {/if}
  {/if}
</div>

<div class="flex min-h-8 items-center justify-center gap-3 text-sm sm:text-base" role="status">
  <div>
    {formatSize(job.file.size)}
    {#if comparing && width && height}
      <div class="text-[0.8125rem] text-muted-foreground">{width} × {height}</div>
    {/if}
  </div>
  {#if result.status === "ready"}
    <ArrowRight size={17} class="text-muted-foreground" />
    <div class="text-right">
      {formatSize(result.file.size)}
      {#if comparing && outputWidth && outputHeight}
        <div class="text-[0.8125rem] text-muted-foreground">{outputWidth} × {outputHeight}</div>
      {/if}
    </div>
    <span class:text-success={result.file.size < job.file.size}
      >{formatSizeReduction(job.file.size, result.file.size)}</span
    >
  {:else if result.status === "working"}
    <span>{Math.round(result.progress)}%</span>
  {/if}
</div>

<style>
  @media (width < 24rem), (height <= 35rem) {
    header > :global(button) {
      padding-inline: 0.25rem;
    }
  }
</style>
