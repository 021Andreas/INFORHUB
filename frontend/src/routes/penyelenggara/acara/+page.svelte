
<script lang="ts">
  import FilterChips from '#lib/components/FilterChips.svelte';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { api } from '#lib/api.js';
  import Icon from '#lib/components/Icon.svelte';

  type EventStatus = 'draft' | 'pending' | 'published' | 'rejected' | 'completed';

  type EventItem = {
    id: number;
    title: string;
    posterUrl: string | null;
    location: string;
    startAt: string;
    quota: number;
    registered: number;
    status: EventStatus;
  };

  let events = $state<EventItem[]>([]);
  let role = $state<'admin' | 'penyelenggara'>('penyelenggara');
  let actionError = $state('');
  let actionBusy = $state<number | null>(null);

  // Admin melihat semua acara; penyelenggara hanya acara miliknya (semua status).
  onMount(async () => {
    try {
      const me = await api<{user:{role:string}}>('/api/auth/me');
      const normalizedRole = String(me.user.role ?? '').toLowerCase();
      role = normalizedRole === 'admin' ? 'admin' : 'penyelenggara';
      events = await api<EventItem[]>('/api/admin/events?status=all');
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Gagal memuat acara.';
    }
  });
  let search = $state('');
  let statusFilter = $state('all');
  const statusLabels: [string, string][] = [['draft', 'Draft'], ['published', 'Dipublikasikan'], ['pending', 'Menunggu persetujuan'], ['rejected', 'Ditolak'], ['completed', 'Selesai']];
  let statusOptions = $derived([{ value: 'all', label: 'Semua', count: events.length }, ...statusLabels.map(([value, label]) => ({ value, label, count: events.filter((e) => e.status === value).length }))]);

  const statusLabels: Record<EventStatus, string> = {
    draft: 'Draft',
    pending: 'Menunggu persetujuan',
    published: 'Dipublikasikan',
    rejected: 'Ditolak',
    completed: 'Selesai'
  };

  let filteredEvents = $derived(
    events.filter((event) => {
      const matchesSearch =
        event.title.toLowerCase().includes(search.toLowerCase()) ||
        event.location.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' || event.status === statusFilter;

      return matchesSearch && matchesStatus;
    })
  );

  function formatDate(value: string) {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(value));
  }

  async function updateModeration(event: EventItem, status: 'published' | 'rejected') {
    const verb = status === 'published' ? 'menyetujui' : 'menolak';
    if (!confirm(`Yakin ${verb} pengajuan acara "${event.title}"?`)) return;
    actionBusy = event.id;
    actionError = '';
    try {
      await api(`/api/events/${event.id}/status`, { method: 'POST', body: { status } });
      events = events.map(item => item.id === event.id ? { ...item, status } : item);
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Status acara gagal diperbarui.';
    } finally {
      actionBusy = null;
    }
  }

  async function completeEvent(event: EventItem) {
    const confirmed = confirm(
      `Selesaikan acara "${event.title}"?\n\nSetelah diselesaikan, status acara menjadi Selesai. Proses absensi dianggap berakhir dan acara dapat masuk ke tahap pengecekan serta penerbitan sertifikat.`
    );
    if (!confirmed) return;

    actionBusy = event.id;
    actionError = '';
    try {
      await api(`/api/events/${event.id}/status`, {
        method: 'POST',
        body: { status: 'completed' }
      });
      events = events.map((item) =>
        item.id === event.id ? { ...item, status: 'completed' } : item
      );
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Acara gagal diselesaikan.';
    } finally {
      actionBusy = null;
    }
  }

  function createEvent() {
    goto('/penyelenggara/acara/form');
  }

  function editEvent(id: number) {
    goto(`/penyelenggara/acara/form?id=${id}`);
  }
</script>

<svelte:head>
  <title>Kelola Acara | INFORHUB Admin</title>
</svelte:head>

<section class="events-page">
  <div class="heading">
    <div>
      <div class="breadcrumb">{role === 'admin' ? 'Penyelenggara / Acara Saya' : 'Penyelenggara / Acara Saya'}</div>
      <h1>{role === 'admin' ? 'Moderasi Acara' : 'Acara Saya'}</h1>
      <p>{role === 'admin' ? 'Periksa pengajuan acara dan tentukan apakah acara dapat dipublikasikan.' : 'Buat acara, perbarui informasi, atur kuota, dan pantau status pengajuan.'}</p>
    </div>

    {#if role === 'penyelenggara'}
      <button class="primary-button" onclick={createEvent}>
        <span>＋</span> Buat Acara
      </button>
    {/if}
  </div>

  {#if actionError}<div class="action-error" role="alert">{actionError}</div>{/if}
  <div class="summary">
    <div class="summary-card">
      <span>Total acara</span>
      <strong>{events.length}</strong>
    </div>
    <div class="summary-card">
      <span>Dipublikasikan</span>
      <strong>{events.filter(e => e.status === 'published').length}</strong>
    </div>
    <div class="summary-card">
      <span>Draft</span>
      <strong>{events.filter(e => e.status === 'draft').length}</strong>
    </div>
    <div class="summary-card">
      <span>Total pendaftar</span>
      <strong>{events.reduce((sum, e) => sum + e.registered, 0)}</strong>
    </div>
  </div>

  <div class="panel">
    <div class="toolbar">
      <div>
        <h2>{role === 'admin' ? 'Pengajuan Acara' : 'Daftar Acara Saya'}</h2>
        <p>{role === 'admin' ? 'Acara berstatus menunggu persetujuan perlu ditinjau administrator.' : 'Daftar acara yang dikelola oleh akun penyelenggara ini.'}</p>
      </div>

    </div>

    <div class="filterbar">
      <label class="search">
          <Icon name="search" size={18}/>
          <input
            bind:value={search}
            placeholder="Cari judul atau lokasi..."
            aria-label="Cari acara"
          />
        </label>
      <FilterChips label="Status" options={statusOptions} bind:value={statusFilter} />
    </div>

    {#if filteredEvents.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Acara</th>
              <th>Jadwal</th>
              <th>Lokasi</th>
              <th>Pendaftar</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredEvents as event (event.id)}
              <tr>
                <td>
                  <div class="event-cell">
                    {#if event.posterUrl}
                      <img src={event.posterUrl} alt={`Poster ${event.title}`} />
                    {:else}
                      <div class="poster-placeholder"><Icon name="calendar" size={26}/></div>
                    {/if}
                    <strong>{event.title}</strong>
                  </div>
                </td>
                <td>{formatDate(event.startAt)}</td>
                <td>{event.location}</td>
                <td>{event.registered} / {event.quota}</td>
                <td>
                  <span class="status {event.status}">
                    {statusLabels[event.status]}
                  </span>
                </td>
                <td>
                  {#if role === 'admin'}
                    {#if event.status === 'pending'}
                      <div class="moderation-actions">
                        <button class="approve-button" disabled={actionBusy === event.id} onclick={() => updateModeration(event, 'published')}>Setujui</button>
                        <button class="reject-button" disabled={actionBusy === event.id} onclick={() => updateModeration(event, 'rejected')}>Tolak</button>
                      </div>
                    {:else}
                      <span class="muted-action">Tidak perlu tindakan</span>
                    {/if}
                  {:else}
                    <div class="organizer-actions">
                      <button class="edit-button" onclick={() => editEvent(event.id)} disabled={actionBusy === event.id}>Edit</button>
                      {#if event.status === 'published'}
                        <button
                          class="complete-button"
                          onclick={() => completeEvent(event)}
                          disabled={actionBusy === event.id}
                        >
                          {actionBusy === event.id ? 'Memproses...' : 'Selesaikan Acara'}
                        </button>
                      {:else if event.status === 'completed'}
                        <span class="completed-label">Acara selesai</span>
                      {/if}
                    </div>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <div class="empty">
        <div class="empty-icon"><Icon name="calendar" size={24}/></div>
        <h3>{search || statusFilter !== 'all' ? 'Acara tidak ditemukan' : 'Belum ada acara'}</h3>
        <p>
          {search || statusFilter !== 'all'
            ? 'Coba ubah kata kunci atau filter status.'
            : 'Acara yang kamu buat akan tampil di halaman ini.'}
        </p>
        {#if !search && statusFilter === 'all'}
          <button class="primary-button" onclick={createEvent}>
            ＋ Buat Acara Pertama
          </button>
        {/if}
      </div>
    {/if}

    <div class="panel-footer">
      Menampilkan {filteredEvents.length} dari {events.length} acara
    </div>
  </div>
</section>

<style>
.events-page{max-width:1440px;margin:auto;color:var(--text)}
.heading{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:20px}
.breadcrumb{color:var(--muted);font-size:12px;margin-bottom:6px}
h1{font-size:22px;line-height:1.25;letter-spacing:-.02em;font-weight:600;margin:0 0 4px}
.heading p,.toolbar p{margin:0;color:var(--text-2);font-size:13px;line-height:1.5}
.toolbar p{color:var(--muted);font-size:12px}
button{cursor:pointer;font:inherit}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.primary-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border:1px solid var(--accent);border-radius:8px;background:var(--accent);color:#fff;font-size:13px;font-weight:500}
.primary-button:hover{filter:brightness(1.08)}
.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;margin-bottom:16px;border:1px solid var(--border);border-radius:10px;background:var(--border);overflow:hidden}
.summary-card{display:grid;gap:4px;padding:14px 16px;background:var(--surface)}
.summary-card span{color:var(--text-2);font-size:12px}
.summary-card strong{font-size:24px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.panel{overflow:hidden;border:1px solid var(--border);border-radius:10px;background:var(--surface)}
.toolbar{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 16px;border-bottom:1px solid var(--border)}
.toolbar h2{margin:0 0 2px;font-size:13px;font-weight:600}
.filters{display:flex;gap:8px}
.search,.filters select{display:flex;align-items:center;gap:8px;min-height:34px;padding:0 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text-2)}
.search input{width:200px;border:0;outline:0;background:transparent;color:var(--text);font-size:13px}
.search input:focus-visible{outline:0}
.filters select{font-size:13px;color:var(--text)}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}
th{padding:9px 16px;color:var(--muted);background:var(--surface-2);border-bottom:1px solid var(--border);font-size:12px;font-weight:500}
td{padding:11px 16px;border-top:1px solid var(--border);color:var(--text-2);font-size:13px}
tbody tr:first-child td{border-top:0}
tbody tr:hover{background:var(--surface-2)}
.event-cell{display:flex;align-items:center;gap:10px;max-width:280px;white-space:normal}
.event-cell img,.poster-placeholder{width:36px;height:36px;flex-shrink:0;object-fit:cover;border-radius:6px}
.poster-placeholder{display:grid;place-items:center;background:var(--surface-3);color:var(--muted)}
.event-cell strong{color:var(--text);font-size:13px;font-weight:500}
.status{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:99px;font-size:12px;background:var(--surface-3);color:var(--text-2)}
.status::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
.status.published{background:var(--ok-bg);color:var(--ok-text)}
.status.draft{background:var(--surface-3);color:var(--text-2)}
.status.rejected{background:var(--err-bg);color:var(--err-text)}
.status.pending{background:var(--warn-bg);color:var(--warn-text)}
.status.completed{background:var(--accent-soft);color:var(--accent-text)}
.edit-button{padding:4px 10px;border:1px solid var(--border-strong);border-radius:6px;background:var(--surface);color:var(--accent-text);font-size:12px;font-weight:500}
.edit-button:hover{background:var(--surface-2)}
.empty{display:flex;min-height:260px;align-items:center;justify-content:center;flex-direction:column;padding:30px;text-align:center}
.empty-icon{margin-bottom:10px;color:var(--muted)}
.empty h3{margin:0 0 4px;font-size:14px;font-weight:500}
.empty p{margin:0 0 14px;color:var(--muted);font-size:13px}
.panel-footer{padding:10px 16px;border-top:1px solid var(--border);color:var(--muted);font-size:12px}
.action-error{margin:0 0 16px;padding:10px 14px;border-radius:8px;background:var(--err-bg);color:var(--err-text);font-size:13px}
.moderation-actions,.organizer-actions{display:flex;align-items:center;gap:6px}
.approve-button,.reject-button,.complete-button{padding:4px 10px;border:1px solid transparent;border-radius:6px;font-size:12px;font-weight:500}
.approve-button,.complete-button{background:var(--ok-bg);color:var(--ok-text)}
.reject-button{background:var(--err-bg);color:var(--err-text)}
.approve-button:disabled,.reject-button:disabled,.complete-button:disabled,.edit-button:disabled{opacity:.55;cursor:wait}
.muted-action{color:var(--muted);font-size:12px}
.completed-label{color:var(--ok-text);font-size:12px;font-weight:500}
@media(max-width:900px){.summary{grid-template-columns:repeat(2,minmax(0,1fr))}.toolbar{align-items:flex-start;flex-direction:column}.filters{width:100%}.search{flex:1}.search input{width:100%;min-width:0}}
@media(max-width:520px){.filters{flex-direction:column}}
.filterbar{display:grid;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border)}.filterbar .search{width:100%}.filterbar .search input{width:100%;min-width:0}
</style>
