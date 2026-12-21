
<script lang="ts">
  import FilterChips from '#lib/components/FilterChips.svelte';
  import { onMount } from 'svelte';
  import { api } from '#lib/api.js';
  import Icon from '#lib/components/Icon.svelte';

  type RegistrationStatus = 'registered' | 'cancelled';

  type Participant = {
    id: number;
    name: string;
    email: string;
    eventId: number;
    eventTitle: string;
    registrationCode: string;
    status: RegistrationStatus;
    registeredAt: string;
  };

  let participants = $state<Participant[]>([]);

  onMount(async () => {
    try {
      participants = await api<Participant[]>('/api/admin/participants');
    } catch (e) {
      console.error('Gagal memuat peserta:', e);
    }
  });
  let search = $state('');
  let eventFilter = $state('all');
  let statusFilter = $state('all');
  let statusOptions = $derived([{ value: 'all', label: 'Semua', count: participants.length }, { value: 'registered', label: 'Terdaftar', count: participants.filter((p) => p.status === 'registered').length }, { value: 'cancelled', label: 'Dibatalkan', count: participants.filter((p) => p.status === 'cancelled').length }]);
  let eventChipOptions = $derived([{ value: 'all', label: 'Semua acara', count: participants.length }, ...eventOptions.map((e) => ({ value: String(e.id), label: e.title, count: participants.filter((p) => String(p.eventId) === String(e.id)).length }))]);
  let selectedParticipant = $state<Participant | null>(null);

  let eventOptions = $derived(
    Array.from(
      new Map(
        participants.map((p) => [p.eventId, p.eventTitle])
      ),
      ([id, title]) => ({ id, title })
    )
  );

  let filteredParticipants = $derived(
    participants.filter((participant) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        participant.name.toLowerCase().includes(query) ||
        participant.email.toLowerCase().includes(query) ||
        participant.registrationCode.toLowerCase().includes(query);

      const matchesEvent =
        eventFilter === 'all' ||
        String(participant.eventId) === eventFilter;

      const matchesStatus =
        statusFilter === 'all' ||
        participant.status === statusFilter;

      return matchesSearch && matchesEvent && matchesStatus;
    })
  );

  const statusLabel: Record<RegistrationStatus, string> = {
    registered: 'Terdaftar',
    cancelled: 'Dibatalkan'
  };

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  function exportCsv() {
    if (!filteredParticipants.length) return;

    const rows = [
      ['Nama', 'Email', 'Acara', 'Kode Pendaftaran', 'Status', 'Tanggal Daftar'],
      ...filteredParticipants.map((p) => [
        p.name,
        p.email,
        p.eventTitle,
        p.registrationCode,
        statusLabel[p.status],
        formatDate(p.registeredAt)
      ])
    ];

    const escapeCsv = (value: string) =>
      `"${value.replace(/"/g, '""')}"`;

    const csv = '\uFEFF' + rows
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    );

    const link = document.createElement('a');
    link.href = url;
    link.download = 'peserta-inforhub.csv';
    link.click();

    URL.revokeObjectURL(url);
  }
</script>

<svelte:head>
  <title>Peserta Acara | INFORHUB Penyelenggara</title>
  <meta name="description" content="Kelola peserta dan pendaftaran acara INFORHUB." />
</svelte:head>

<section class="participants-page">
  <div class="page-heading">
    <div>
      <div class="breadcrumb">Penyelenggara / Peserta</div>
      <h1>Peserta</h1>
      <p>Lihat dan kelola pendaftar dari acara yang menjadi tanggung jawab Anda.</p>
    </div>

    <button
      class="secondary-button"
      onclick={exportCsv}
      disabled={filteredParticipants.length === 0}
    >
      <span>↓</span> Ekspor CSV
    </button>
  </div>

  <div class="stats-grid">
    <article class="stat-card">
      <span class="stat-icon blue"><Icon name="users" size={19}/></span>
      <div>
        <p>Total pendaftaran</p>
        <strong>{participants.length}</strong>
      </div>
    </article>

    <article class="stat-card">
      <span class="stat-icon green"><Icon name="check" size={19}/></span>
      <div>
        <p>Terdaftar</p>
        <strong>{participants.filter(p => p.status === 'registered').length}</strong>
      </div>
    </article>

    <article class="stat-card">
      <span class="stat-icon red"><Icon name="close" size={19}/></span>
      <div>
        <p>Dibatalkan</p>
        <strong>{participants.filter(p => p.status === 'cancelled').length}</strong>
      </div>
    </article>
  </div>

  <section class="panel">
    <div class="panel-heading">
      <div>
        <h2>Daftar Peserta</h2>
        <p>Cari peserta berdasarkan nama, email, atau kode pendaftaran.</p>
      </div>
      <span class="count-badge">{filteredParticipants.length} peserta</span>
    </div>

    <div class="filterbar">
      <label class="search-box">
        <Icon name="search" size={18}/>
        <input
          bind:value={search}
          type="search"
          placeholder="Cari nama, email, atau kode..."
          aria-label="Cari peserta"
        />
      </label>
      <FilterChips label="Status" options={statusOptions} bind:value={statusFilter} />
      <FilterChips label="Acara" options={eventChipOptions} bind:value={eventFilter} />
    </div>

    {#if filteredParticipants.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Peserta</th>
              <th>Acara</th>
              <th>Kode Pendaftaran</th>
              <th>Tanggal Daftar</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredParticipants as participant (participant.id)}
              <tr>
                <td>
                  <div class="participant-cell">
                    <div class="avatar">
                      {participant.name.trim().charAt(0).toUpperCase()}
                    </div>
                    <div class="identity">
                      <strong>{participant.name}</strong>
                      <span>{participant.email}</span>
                    </div>
                  </div>
                </td>
                <td>{participant.eventTitle}</td>
                <td><code>{participant.registrationCode}</code></td>
                <td>{formatDate(participant.registeredAt)}</td>
                <td>
                  <span class="status {participant.status}">
                    {statusLabel[participant.status]}
                  </span>
                </td>
                <td>
                  <button
                    class="detail-button"
                    onclick={() => selectedParticipant = participant}
                  >
                    Lihat
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <div class="empty-state">
        <div class="empty-icon"><Icon name="users" size={24}/></div>
        <h3>
          {search || eventFilter !== 'all' || statusFilter !== 'all'
            ? 'Peserta tidak ditemukan'
            : 'Belum ada peserta'}
        </h3>
        <p>
          {search || eventFilter !== 'all' || statusFilter !== 'all'
            ? 'Coba ubah kata kunci atau filter yang dipilih.'
            : 'Peserta akan muncul di sini setelah mendaftar melalui halaman acara.'}
        </p>
        {#if search || eventFilter !== 'all' || statusFilter !== 'all'}
          <button
            class="secondary-button"
            onclick={() => {
              search = '';
              eventFilter = 'all';
              statusFilter = 'all';
            }}
          >
            Reset filter
          </button>
        {/if}
      </div>
    {/if}

    <footer class="panel-footer">
      Menampilkan {filteredParticipants.length} dari {participants.length} pendaftaran
    </footer>
  </section>
</section>

{#if selectedParticipant}
  <div class="modal-backdrop" role="presentation" onclick={(event) => {
    if (event.target === event.currentTarget) selectedParticipant = null;
  }}>
    <section class="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div class="modal-heading">
        <div>
          <h2 id="detail-title">Detail Pendaftaran</h2>
          <p>Informasi peserta dan acara yang dipilih.</p>
        </div>
        <button class="close-button" aria-label="Tutup" onclick={() => selectedParticipant = null}><Icon name="close" size={17}/></button>
      </div>

      <dl>
        <dt>Nama peserta</dt>
        <dd>{selectedParticipant.name}</dd>
        <dt>Email</dt>
        <dd>{selectedParticipant.email}</dd>
        <dt>Acara</dt>
        <dd>{selectedParticipant.eventTitle}</dd>
        <dt>Kode pendaftaran</dt>
        <dd><code>{selectedParticipant.registrationCode}</code></dd>
        <dt>Tanggal pendaftaran</dt>
        <dd>{formatDate(selectedParticipant.registeredAt)}</dd>
        <dt>Status</dt>
        <dd>{statusLabel[selectedParticipant.status]}</dd>
      </dl>

      <button class="primary-button" onclick={() => selectedParticipant = null}>
        Tutup detail
      </button>
    </section>
  </div>
{/if}

<style>
.participants-page{max-width:1440px;margin:auto;color:var(--text)}
.page-heading{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:20px}
.breadcrumb{color:var(--muted);font-size:12px;margin-bottom:6px}
h1{margin:0 0 4px;font-size:22px;line-height:1.25;letter-spacing:-.02em;font-weight:600}
.page-heading p,.panel-heading p,.modal-heading p{margin:0;color:var(--text-2);font-size:13px;line-height:1.5}
.panel-heading p,.modal-heading p{color:var(--muted);font-size:12px}
button,input,select{font:inherit}button{cursor:pointer}
button:disabled{cursor:not-allowed;opacity:.45}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.secondary-button,.primary-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px}
.secondary-button:hover:not(:disabled){background:var(--surface-2)}
.primary-button{background:var(--accent);border-color:var(--accent);color:#fff}
.stats-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-bottom:16px;border:1px solid var(--border);border-radius:10px;background:var(--border);overflow:hidden}
.stat-card{display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--surface)}
.stat-icon{display:inline-flex;flex-shrink:0}
.stat-icon.blue{color:var(--accent-text)}.stat-icon.green{color:var(--ok-text)}.stat-icon.red{color:var(--err-text)}
.stat-card p{margin:0 0 2px;color:var(--text-2);font-size:12px}
.stat-card strong{font-size:24px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.panel{overflow:hidden;border:1px solid var(--border);border-radius:10px;background:var(--surface)}
.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border)}
.panel-heading h2,.modal-heading h2{margin:0 0 2px;font-size:13px;font-weight:600}
.count-badge{padding:3px 9px;border-radius:99px;background:var(--surface-3);color:var(--text-2);font-size:12px;white-space:nowrap}
.filters{display:flex;gap:8px;padding:12px 16px;border-bottom:1px solid var(--border)}
.search-box{display:flex;align-items:center;flex:1;gap:8px;min-width:120px;padding:0 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--muted)}
.search-box input{width:100%;min-width:0;padding:8px 0;border:0;outline:0;background:transparent;color:var(--text);font-size:13px}
.search-box input::placeholder{color:var(--muted)}
.filters select{max-width:200px;padding:0 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}
th{padding:9px 16px;background:var(--surface-2);border-bottom:1px solid var(--border);color:var(--muted);font-size:12px;font-weight:500}
td{padding:11px 16px;border-top:1px solid var(--border);color:var(--text-2);font-size:13px}
tbody tr:first-child td{border-top:0}
tbody tr:hover{background:var(--surface-2)}
.participant-cell{display:flex;align-items:center;gap:10px}
.avatar{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent-soft);color:var(--accent-text);font-size:12px;font-weight:600}
.identity{display:grid;gap:1px}
.identity strong{color:var(--text);font-size:13px;font-weight:500}
.identity span{color:var(--muted);font-size:12px}
code{color:var(--text-2);font-family:ui-monospace,Menlo,monospace;font-size:12px}
.status{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:99px;font-size:12px}
.status::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
.status.registered{background:var(--ok-bg);color:var(--ok-text)}
.status.cancelled{background:var(--err-bg);color:var(--err-text)}
.detail-button{padding:4px 10px;border:1px solid var(--border-strong);border-radius:6px;background:var(--surface);color:var(--accent-text);font-size:12px;font-weight:500}
.detail-button:hover{background:var(--surface-2)}
.empty-state{display:flex;min-height:260px;align-items:center;justify-content:center;flex-direction:column;padding:30px;text-align:center}
.empty-icon{margin-bottom:10px;color:var(--muted)}
.empty-state h3{margin:0 0 4px;font-size:14px;font-weight:500}
.empty-state p{max-width:360px;margin:0 0 14px;color:var(--muted);font-size:13px;line-height:1.6}
.panel-footer{padding:10px 16px;border-top:1px solid var(--border);color:var(--muted);font-size:12px}
.modal-backdrop{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;background:#02060bd9}
.detail-modal{width:100%;max-width:480px;padding:20px;border:1px solid var(--border-strong);border-radius:12px;background:var(--surface)}
.modal-heading{display:flex;justify-content:space-between;gap:12px;margin-bottom:18px}
.close-button{align-self:flex-start;border:0;background:transparent;color:var(--text-2)}
dl{display:grid;grid-template-columns:140px 1fr;gap:0;margin:0 0 20px;border-top:1px solid var(--border)}
dt,dd{padding:9px 0;border-bottom:1px solid var(--border);font-size:13px}
dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere;color:var(--text)}
@media(max-width:760px){.filters{flex-wrap:wrap}.search-box{flex-basis:100%}.filters select{flex:1;max-width:none;min-height:36px}}
@media(max-width:520px){.page-heading{align-items:flex-start;flex-direction:column}.stats-grid{grid-template-columns:1fr}dl{grid-template-columns:1fr}dt{border-bottom:0;padding-bottom:0}}
.filterbar{display:grid;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border)}
</style>
