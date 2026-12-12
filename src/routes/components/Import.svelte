<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down"
  import ClipboardX from "@lucide/svelte/icons/clipboard-x"
  import Upload from "@lucide/svelte/icons/upload"
  import * as Effect from "effect/Effect"
  import { onMount, type Snippet } from "svelte"
  import github from "$lib/assets/github.svg"
  import peaks from "$lib/assets/peaks.svg"
  import { accept } from "$lib/batch.svelte"
  import { Button } from "$lib/components/ui/button"
  import ThemePicker from "./ThemePicker.svelte"

  let {
    add,
    remove,
    clear,
    children,
    name,
  }: {
    add: (files: Iterable<File>) => void
    remove?: () => void
    clear?: () => void
    children?: Snippet
    name?: string
  } = $props()

  let input: HTMLInputElement
  let mounted = $state(false)
  let reading = $state(false)
  let failed = $state(false)
  let dragging = $state(false)

  onMount(() => {
    mounted = true
    return () => {
      mounted = false
    }
  })

  function submit(files: FileList | File[]) {
    if (!mounted || !files.length) return
    failed = false
    add(files)
  }

  function pick() {
    if (input.files) submit(input.files)
    input.value = ""
  }

  function drag(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return
    event.preventDefault()
    dragging = true
  }

  function drop(event: DragEvent) {
    event.preventDefault()
    dragging = false
    if (event.dataTransfer) submit(event.dataTransfer.files)
  }

  async function clipboardFile(item: ClipboardItem) {
    const type = item.types.find((value) => value.startsWith("image/"))
    if (!type) return []
    const blob = await item.getType(type)
    return [new File([blob], `pasted-image.${type.slice(6)}`, { type })]
  }

  async function paste() {
    reading = true
    const files = await Effect.runPromise(
      Effect.tryPromise(async () => {
        const items = await navigator.clipboard.read()
        return (await Promise.all(items.map(clipboardFile))).flat()
      }).pipe(Effect.orElseSucceed(() => [])),
    )
    reading = false
    failed = !files.length
    submit(files)
  }
</script>

<svelte:window
  onpaste={(event) => {
    if (event.clipboardData) submit(event.clipboardData.files)
  }}
  ondragover={drag}
  ondragleave={(event) => {
    if (!event.relatedTarget) dragging = false
  }}
  ondrop={drop}
/>

<input
  bind:this={input}
  type="file"
  {accept}
  multiple
  hidden
  disabled={!mounted}
  aria-label="Image files"
  onchange={pick}
/>

{#snippet pasteButton()}
  <Button
    label="Paste"
    variant={remove ? "ghost" : "secondary"}
    size={remove ? "default" : "lg"}
    disabled={!mounted || reading}
    onclick={paste}
    aria-keyshortcuts="Control+V Meta+V"
  >
    {#if failed}
      <span
        role="alert"
        aria-label="Clipboard unavailable or empty"
        title="Clipboard unavailable or empty"
      >
        <ClipboardX size={16} class="text-accent" />
      </span>
    {/if}
  </Button>
{/snippet}

{#if remove}
  <Button variant="secondary" label="Add images" onclick={() => input.click()} />
  {@render pasteButton()}
  <span class="flex-1 text-center text-sm truncate text-muted-foreground" title={name}>
    <span class="filename">{name}</span>
  </span>
  {@render children?.()}
{/if}
<Button variant="ghost" label="More" class="flex-row-reverse self-end" popovertarget="options">
  <ChevronDown size={16} class={remove ? "chevron" : ""} />
</Button>
<div
  popover="auto"
  id="options"
  class="rounded-xl bg-background p-2 text-foreground shadow-lg ring-1 ring-foreground/10"
>
  {#if remove}
    <div class="truncate px-3 py-2 text-sm text-muted-foreground" title={name}>{name}</div>
    <Button
      variant="menu"
      label="Remove image"
      onclick={remove}
      popovertarget="options"
      popovertargetaction="hide"
    />
    {#if clear}
      <Button
        variant="menu"
        label="Clear all"
        onclick={clear}
        popovertarget="options"
        popovertargetaction="hide"
      />
    {/if}
  {/if}
  <ThemePicker />
  <Button
    href="https://github.com/Lomzem/imgcomp"
    target="_blank"
    rel="noreferrer"
    variant="menu"
    label="GitHub"
  >
    <span
      class="size-4 bg-current mask-contain mask-center mask-no-repeat"
      style:mask-image={`url("${github}")`}
    ></span>
  </Button>
</div>

{#if !remove}
  <div class="flex flex-1 items-center justify-center pb-11">
    <div class="chooser relative">
      <button
        type="button"
        class="group grid w-full cursor-pointer justify-items-center gap-12 rounded-xl"
        disabled={!mounted}
        onclick={() => input.click()}
      >
        <span class="frame relative block">
          <img
            width="480"
            height="300"
            class="block h-auto w-full rounded-lg"
            src={peaks}
            alt=""
            draggable="false"
          />
          <svg
            aria-hidden="true"
            class="absolute text-muted-foreground transition-all"
            width="100%"
            height="100%"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <path d="M1 26V1H26" />
            <path d="M1 26V1H26" class="origin-center -scale-x-100" />
            <path d="M1 26V1H26" class="origin-center -scale-y-100" />
            <path d="M1 26V1H26" class="origin-center rotate-180" />
          </svg>
        </span>

        <span
          class="mr-[6.5rem] flex h-12 w-40 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground sm:text-base transition-transform group-hover:-translate-y-0.5 group-active:scale-95"
        >
          <Upload size={18} /> Choose images
        </span>
      </button>
      <div class="absolute bottom-0 left-[calc(50%+2.25rem)] flex w-24">
        {@render pasteButton()}
      </div>
    </div>
  </div>
{/if}

{#if dragging}
  <div
    class="pointer-events-none fixed inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-primary bg-background/90 text-primary"
  >
    <Upload size={72} />
  </div>
{/if}

<style>
  @media (width < 32rem), (height <= 35rem) {
    .filename,
    :global(.chevron) {
      display: none;
    }
  }

  #options {
    position: fixed;
    inset: var(--menu-top) max(1rem, 50vw - 28rem) auto auto;
    width: min(16rem, 100vw - 2rem);
    max-height: calc(100dvh - var(--menu-top) - 0.5rem);
    margin: 0;
  }

  .chooser {
    min-width: 16.5rem;
  }

  .frame {
    width: min(30rem, 100vw - 5rem, 100svh - 12rem);
    min-width: 10rem;
  }

  .frame svg {
    inset: -1.25rem;
    width: calc(100% + 2.5rem);
    height: calc(100% + 2.5rem);
  }

  button:is(:hover, :focus-visible) svg[width="100%"] {
    inset: -0.75rem;
    width: calc(100% + 1.5rem);
    height: calc(100% + 1.5rem);
  }
</style>
