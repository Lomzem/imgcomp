<script lang="ts">
  import { cn } from "$lib/utils"
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements"
  import { tv, type VariantProps } from "tailwind-variants"

  const variants = tv({
    base: "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg whitespace-nowrap text-sm font-semibold transition-[background-color,transform] active:scale-95 disabled:pointer-events-none disabled:opacity-45",
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "bg-muted text-foreground hover:bg-foreground/15",
        menu: "w-full justify-start px-3 text-foreground hover:bg-muted",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
      },
      size: {
        default: "h-11 px-2.5",
        lg: "h-12 min-w-20 flex-1 px-3 sm:min-w-24 sm:text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  })

  type Props = VariantProps<typeof variants> &
    HTMLAnchorAttributes &
    HTMLButtonAttributes & {
      label: string
    }

  let {
    class: className,
    label,
    variant,
    size,
    href,
    type = "button",
    children,
    ...rest
  }: Props = $props()
  const classes = $derived(cn(variants({ variant, size }), className))
</script>

{#if href}
  <a data-slot="button" class={classes} aria-label={label} {href} {...rest}>
    {@render children?.()}{label}
  </a>
{:else}
  <button data-slot="button" class={classes} aria-label={label} {type} {...rest}>
    {@render children?.()}{label}
  </button>
{/if}
