<script lang="ts">
  type Option = { value: string; label: string; count?: number };
  let { label, options, value = $bindable(), onselect }: { label: string; options: Option[]; value: string; onselect?: (value: string) => void } = $props();
  function pick(next: string) { if (onselect) onselect(next); else value = next; }
</script>

<div class="filter-row">
  <span class="filter-label">{label}</span>
  <div class="chips" role="group" aria-label={label}>
    {#each options as option (option.value)}
      <button type="button" class="chip" class:on={value === option.value} aria-pressed={value === option.value} onclick={() => pick(option.value)}>
        {option.label}{#if option.count !== undefined}<b>{option.count}</b>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .filter-row { display: flex; align-items: flex-start; gap: 10px }
  .filter-label { flex: none; width: 112px; padding-top: 6px; color: var(--muted); font-size: 12px }
  .chips { display: flex; flex: 1; flex-wrap: wrap; gap: 6px; min-width: 0 }
  .chip { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 12px; border: 1px solid var(--border-strong); border-radius: 99px; background: var(--surface); color: var(--text-2); font: inherit; font-size: 13px; cursor: pointer }
  .chip:hover { background: var(--surface-2); color: var(--text) }
  .chip:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }
  .chip b { min-width: 20px; padding: 0 6px; border-radius: 99px; background: var(--surface-3); color: var(--muted); font-size: 11px; font-weight: 500; line-height: 20px; text-align: center; font-variant-numeric: tabular-nums }
  .chip:has(b) { padding-right: 6px }
  .chip.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-text); font-weight: 500 }
  .chip.on::before { content: '\2713'; font-size: 11px; font-weight: 700 }
  .chip.on b { background: var(--accent); color: #fff }
  @media (max-width: 720px) { .filter-row { flex-direction: column; gap: 4px } .filter-label { width: auto; padding: 0 } }
</style>
