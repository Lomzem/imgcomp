<script lang="ts">
  import { Radio, RadioGroup } from "@ui-sdk/svelte/radio"
  import { onMount } from "svelte"

  let theme = $state("system")

  onMount(() => {
    theme = document.documentElement.dataset.theme ?? "system"
  })

  function changeTheme(value: string | null) {
    if (!value) return
    theme = value
    document.documentElement.dataset.theme = value
    void Promise.resolve()
      .then(() => localStorage.setItem("imgcomp.theme", value))
      .then(undefined, () => undefined)
  }
</script>

<RadioGroup
  aria-label="Theme"
  class="grid grid-cols-3 border-y border-muted py-1 my-1"
  value={theme}
  onValueChange={changeTheme}
>
  {#each ["System", "Light", "Dark"] as name (name)}
    <Radio
      value={name.toLowerCase()}
      class="h-11 cursor-pointer text-sm rounded-lg text-muted-foreground transition-colors hover:text-foreground data-checked:bg-muted data-checked:text-foreground"
    >
      {name}
    </Radio>
  {/each}
</RadioGroup>
