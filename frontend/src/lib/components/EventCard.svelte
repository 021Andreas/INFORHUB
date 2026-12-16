<script lang="ts">
  import Icon from '#lib/components/Icon.svelte';

  let {
    title,
    startAt,
    location,
    status,
    registered,
    present,
    attendance = false,
    meta = '',
    action = '',
    href,
    onclick
  }: {
    title: string;
    startAt?: string | null;
    location?: string | null;
    status?: string;
    registered?: number;
    present?: number;
    attendance?: boolean;
    meta?: string;
    action?: string;
    href?: string;
    onclick?: () => void;
  } = $props();

  const statusMap: Record<string, { label: string; tone: string }> = {
    published: { label: 'Terbit', tone: 'ok' },
    completed: { label: 'Selesai', tone: 'done' },
    pending: { label: 'Menunggu', tone: 'wait' },
    draft: { label: 'Draft', tone: 'done' },
    rejected: { label: 'Ditolak', tone: 'err' }
  };

  const date = $derived(startAt ? new Date(startAt) : null);
  const valid = $derived(date !== null && !Number.isNaN(date.getTime()));
  const day = $derived(valid ? String(date!.getDate()) : '–');
  const month = $derived(valid ? new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date!) : '');
  const badge = $derived(status ? (statusMap[status] ?? { label: status, tone: 'done' }) : null);
  const total = $derived(registered ?? 0);
  const hadir = $derived(present ?? 0);
  const pct = $derived(total > 0 ? Math.min(100, Math.round((hadir / total) * 100)) : 0);
</script>

{#snippet content()}
  <span class="date"><b>{day}</b><i>{month}</i></span>
  <h3>{title}</h3>
  {#if badge}<span class="pill {badge.tone}">{badge.label}</span>{/if}
  {#if location}
    <span class="loc"><Icon name="map-pin" size={14} /><span>{location}</span></span>
  {/if}

  {#if attendance || meta || action}
    <div class="foot">
      {#if attendance}
        <div class="att">
          <div class="bar"><i style="width:{pct}%"></i></div>
          <span class="cnt">{hadir}/{total} hadir</span>
        </div>
      {/if}
      {#if meta || action}
        <span>{meta}</span>
        {#if action}<span class="act">{action} <Icon name="arrow-up-right" size={15} /></span>{/if}
      {/if}
    </div>
  {/if}
{/snippet}

{#if href}
  <a class="card" {href}>{@render content()}</a>
{:else}
  <button class="card" type="button" {onclick}>{@render content()}</button>
{/if}

<style>
  .card { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; gap: 4px 14px; align-items: center; padding: 16px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--text); text-align: left; text-decoration: none; font: inherit; cursor: pointer; transition: .18s }
  .card:hover { border-color: var(--accent); transform: translateY(-2px); box-shadow: 0 10px 24px -14px #0004 }
  .date { grid-row: span 2; display: grid; place-items: center; align-content: center; width: 56px; height: 60px; border-radius: 12px; background: var(--accent-soft); color: var(--accent-text); line-height: 1 }
  .date b { font-size: 22px; font-weight: 800; letter-spacing: -.02em }
  .date i { margin-top: 3px; font-style: normal; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase }
  h3 { margin: 0; align-self: end; font-size: 15px; font-weight: 650; line-height: 1.3; overflow-wrap: anywhere }
  .loc { display: flex; align-items: center; gap: 5px; min-width: 0; align-self: start; color: var(--muted); font-size: 13px }
  .loc span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .loc :global(svg) { flex: none }
  .pill { grid-row: 1; grid-column: 3; align-self: start; padding: 2px 10px; border-radius: 99px; font-size: 12px; font-weight: 600 }
  .pill.ok { background: var(--ok-bg); color: var(--ok-text) }
  .pill.wait { background: var(--warn-bg); color: var(--warn-text) }
  .pill.err { background: var(--err-bg); color: var(--err-text) }
  .pill.done { background: var(--surface-3); color: var(--text-2) }
  .foot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; margin-top: 10px; padding-top: 12px; border-top: 1px solid var(--border); color: var(--text-2); font-size: 13px }
  .att { flex: 0 0 100%; display: flex; align-items: center; gap: 12px }
  .bar { flex: 1; height: 6px; border-radius: 99px; background: var(--surface-3); overflow: hidden }
  .bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent) }
  .cnt { white-space: nowrap; font-weight: 600 }
  .act { display: inline-flex; align-items: center; gap: 5px; color: var(--accent-text); font-weight: 600; white-space: nowrap }
  .act :global(svg) { transition: transform .18s }
  .card:hover .act :global(svg) { transform: translate(2px, -2px) }
</style>
