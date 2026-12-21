<script lang="ts">
  import Icon from '#lib/components/Icon.svelte';
  let { label, value, note, icon, tone = 'blue' }: { label: string; value: number | string; note: string; icon: string; tone?: 'blue' | 'green' | 'amber' | 'violet' } = $props();
</script>
<article class="stat-card">
  <div class="stat-top"><p>{label}</p><span class={`stat-icon ${tone}`}><Icon name={icon} size={16}/></span></div>
  <strong>{value}</strong>
  <small>{note}</small>
</article>
<style>
  .stat-card{display:grid;gap:6px;min-width:0;padding:16px 18px;background:var(--surface)}
  .stat-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .stat-top p{margin:0;color:var(--text-2);font-size:12px}
  .stat-icon{display:inline-flex;color:var(--muted)}
  .stat-icon.blue,.stat-icon.violet{color:var(--accent-text)}.stat-icon.green{color:var(--ok-text)}.stat-icon.amber{color:var(--warn-text)}
  strong{display:block;font-size:26px;line-height:1.15;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--text)}
  small{display:block;color:var(--muted);font-size:12px;line-height:1.5}
</style>
