<script lang="ts">
  import Icon from '#lib/components/Icon.svelte';
  let { icon = 'calendar', title, description }: { icon?: string; title: string; description: string } = $props();
</script>
<div class="empty-state">
  <span class="empty-icon"><Icon name={icon} size={20}/></span>
  <strong>{title}</strong>
  <p>{description}</p>
</div>
<style>
  .empty-state{display:flex;min-height:160px;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:24px;text-align:center}
  .empty-icon{display:inline-flex;margin-bottom:4px;color:var(--muted)}
  strong{color:var(--text);font-size:13px;font-weight:500}
  p{max-width:320px;margin:0;color:var(--muted);font-size:12px;line-height:1.6}
</style>
