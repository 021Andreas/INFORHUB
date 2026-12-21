<script lang="ts">
  import FilterChips from '#lib/components/FilterChips.svelte';
  import { onMount } from 'svelte';
  import { api } from '#lib/api.js';
  import Icon from '#lib/components/Icon.svelte';
  import EventCard from '#lib/components/EventCard.svelte';

  type RegistrationStatus = 'registered' | 'cancelled';
  type Participant = {
    registrationId: number; userId: number; name: string; email: string; nim?: string | null;
    status: RegistrationStatus; registeredAt: string; attendanceStatus?: 'present' | 'absent';
    checkedAt?: string | null; certificateId?: number | null; certificateNumber?: string | null;
    registrationCode?: string | null; eventId?: number; eventTitle?: string;
  };
  type EventItem = { id: number; title: string; startAt?: string; location?: string; status?: string; registered?: number; present?: number };

  let participants = $state<Participant[]>([]);
  let events = $state<EventItem[]>([]);
  let loading = $state(true);
  let participantsLoading = $state(false);
  let error = $state('');
  let selectedEventId = $state<number | null>(null);
  let search = $state('');
  let statusFilter = $state('all');
  let statusOptions = $derived([{ value: 'all', label: 'Semua', count: participants.length }, { value: 'registered', label: 'Terdaftar', count: participants.filter((p) => p.status === 'registered').length }, { value: 'cancelled', label: 'Dibatalkan', count: participants.filter((p) => p.status === 'cancelled').length }]);
  let selectedParticipant = $state<Participant | null>(null);

  onMount(async () => {
    loading = true;
    try {
      events = await api<EventItem[]>('/api/admin/events?status=all');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Gagal memuat daftar acara.';
    } finally { loading = false; }
  });

  async function loadParticipants(eventId: number) {
    participantsLoading = true; error = ''; participants = [];
    try {
      const result = await api<{ event: { id: number; title: string }; total: number; participants: Participant[] }>(
        `/api/events/${eventId}/participants?status=all`
      );
      participants = result.participants.map((p) => ({ ...p, registrationCode: p.registrationCode ?? '' }));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Gagal memuat peserta acara.';
    } finally { participantsLoading = false; }
  }

  function chooseEvent(eventId: number) { selectedEventId = eventId; search = ''; statusFilter = 'all'; void loadParticipants(eventId); }

  let selectedEvent = $derived(events.find((event) => event.id === selectedEventId) ?? null);
  let eventParticipants = $derived(participants);
  let filteredParticipants = $derived(eventParticipants.filter((p) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [p.name, p.email, p.registrationCode ?? ''].some((v) => v.toLowerCase().includes(query));
    return matchesSearch && (statusFilter === 'all' || p.status === statusFilter);
  }));
  const statusLabel: Record<RegistrationStatus, string> = { registered: 'Terdaftar', cancelled: 'Dibatalkan' };

  function formatDate(value?: string) {
    if (!value) return 'Jadwal belum tersedia';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
  }
  function exportCsv() {
    if (!filteredParticipants.length || !selectedEvent) return;
    const rows = [['Nama', 'Email', 'Acara', 'Kode Pendaftaran', 'Status', 'Tanggal Daftar'], ...filteredParticipants.map((p) => [p.name, p.email, selectedEvent.title, p.registrationCode, statusLabel[p.status], formatDate(p.registeredAt)])];
    const csv = '\uFEFF' + rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url;
    link.download = `peserta-${selectedEvent.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`; link.click(); URL.revokeObjectURL(url);
  }
</script>

<svelte:head><title>Peserta Acara | INFORHUB Penyelenggara</title><meta name="description" content="Pilih acara untuk melihat peserta yang terdaftar." /></svelte:head>

<section class="page">
  <div class="heading">
    <div><div class="breadcrumb">Penyelenggara / Peserta Acara</div><h1>{selectedEvent ? 'Peserta Acara' : 'Peserta Acara'}</h1><p>{selectedEvent ? `Daftar peserta untuk ${selectedEvent.title}.` : 'Pilih salah satu acara untuk melihat dan mengelola pendaftarnya.'}</p></div>
    {#if selectedEvent}<button class="secondary" onclick={() => { selectedEventId = null; search = ''; statusFilter = 'all'; }}><Icon name="arrow-up-right" size={16}/> Semua acara</button>{/if}
  </div>

  {#if error}<div class="alert" role="alert">{error}</div>{/if}
  {#if loading}
    <div class="state">Memuat acara dan data peserta...</div>
  {:else if !selectedEvent}
    {#if events.length === 0}
      <div class="state"><Icon name="calendar" size={28}/><strong>Belum ada acara</strong><p>Buat acara terlebih dahulu agar dapat mengelola pesertanya.</p><a class="primary" href="/penyelenggara/acara">Buka Acara Saya</a></div>
    {:else}
      <div class="event-grid">
        {#each events as event (event.id)}
          <EventCard title={event.title} startAt={event.startAt} location={event.location} status={event.status} registered={event.registered} present={event.present} attendance={event.present !== undefined} meta={`${event.registered ?? 0} pendaftar`} action="Lihat peserta" onclick={() => chooseEvent(event.id)} />
        {/each}
      </div>
    {/if}
  {:else}
    <div class="event-banner"><div class="event-icon"><Icon name="calendar" size={22}/></div><div><span>Acara dipilih</span><strong>{selectedEvent.title}</strong><small>{formatDate(selectedEvent.startAt)}{selectedEvent.location ? ` · ${selectedEvent.location}` : ''}</small></div></div>
    <div class="stats">
      <article><span>Total pendaftaran</span><strong>{eventParticipants.length}</strong></article>
      <article><span>Terdaftar</span><strong>{eventParticipants.filter(p => p.status === 'registered').length}</strong></article>
      <article><span>Dibatalkan</span><strong>{eventParticipants.filter(p => p.status === 'cancelled').length}</strong></article>
    </div>
    <section class="panel">
      <div class="panel-head"><div><h2>Daftar Peserta</h2><p>Data hanya menampilkan pendaftar acara yang dipilih.</p></div><button class="secondary" onclick={exportCsv} disabled={!filteredParticipants.length}><Icon name="share" size={15}/> Ekspor CSV</button></div>
      <div class="filterbar"><label><Icon name="search" size={17}/><input bind:value={search} placeholder="Cari nama, email, atau kode pendaftaran..." aria-label="Cari peserta"/></label><FilterChips label="Status" options={statusOptions} bind:value={statusFilter} /><span class="count">{filteredParticipants.length} peserta</span></div>
      {#if participantsLoading}<div class="state">Memuat peserta acara...</div>{:else if filteredParticipants.length}
        <div class="table-wrap"><table><thead><tr><th>Peserta</th><th>Kode pendaftaran</th><th>Tanggal daftar</th><th>Status pendaftaran</th><th>Kehadiran</th><th>Sertifikat</th><th></th></tr></thead><tbody>
          {#each filteredParticipants as participant (participant.registrationId)}<tr><td><div class="person"><span class="avatar">{participant.name.trim().charAt(0).toUpperCase()}</span><span><strong>{participant.name}</strong><small>{participant.email}</small></span></div></td><td><code>{participant.registrationCode || '—'}</code></td><td>{formatDate(participant.registeredAt)}</td><td><span class="status" class:cancelled={participant.status === 'cancelled'}>{statusLabel[participant.status]}</span></td><td>{participant.attendanceStatus === 'present' ? 'Hadir' : 'Belum hadir'}</td><td>{participant.certificateNumber ?? 'Belum terbit'}</td><td><button class="detail" onclick={() => selectedParticipant = participant}>Detail</button></td></tr>{/each}
        </tbody></table></div>
      {:else}<div class="state"><Icon name="users" size={27}/><strong>{search || statusFilter !== 'all' ? 'Peserta tidak ditemukan' : 'Belum ada peserta'}</strong><p>{search || statusFilter !== 'all' ? 'Ubah kata kunci atau filter untuk melihat data lainnya.' : 'Peserta akan muncul setelah mendaftar pada acara ini.'}</p></div>{/if}
      <footer>Menampilkan {filteredParticipants.length} dari {eventParticipants.length} pendaftaran acara ini.</footer>
    </section>
  {/if}
</section>

{#if selectedParticipant}
  <div class="backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) selectedParticipant = null; }}><section class="modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div class="modal-head"><div><h2 id="detail-title">Detail Pendaftaran</h2><p>Informasi peserta acara.</p></div><button class="close" aria-label="Tutup" onclick={() => selectedParticipant = null}>×</button></div><dl><dt>Nama peserta</dt><dd>{selectedParticipant.name}</dd><dt>Email</dt><dd>{selectedParticipant.email}</dd><dt>Acara</dt><dd>{selectedEvent?.title}</dd><dt>Kode pendaftaran</dt><dd><code>{selectedParticipant.registrationCode}</code></dd><dt>Tanggal pendaftaran</dt><dd>{formatDate(selectedParticipant.registeredAt)}</dd><dt>Status</dt><dd>{statusLabel[selectedParticipant.status]}</dd></dl><button class="primary" onclick={() => selectedParticipant = null}>Tutup detail</button></section></div>
{/if}

<style>
.page{max-width:1500px;margin:auto;color:var(--text)}
.heading{display:flex;justify-content:space-between;gap:16px;align-items:flex-end;flex-wrap:wrap;margin-bottom:20px}
.breadcrumb{font-size:12px;color:var(--muted);margin-bottom:6px}
h1{font-size:22px;line-height:1.25;letter-spacing:-.02em;font-weight:600;margin:0 0 4px}
.heading p{font-size:13px;color:var(--text-2);margin:0;max-width:64ch;line-height:1.5}
button,input,select{font:inherit}button{cursor:pointer}
.secondary,.primary{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px;text-decoration:none}
.secondary:hover{background:var(--surface-2)}
.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.primary:hover{filter:brightness(1.08)}
button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button:disabled{opacity:.45;cursor:not-allowed}
.event-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.stats{display:grid;gap:1px;margin-bottom:16px;border:1px solid var(--border);border-radius:10px;background:var(--border);overflow:hidden}
.stats article{display:grid;gap:4px;padding:14px 16px;background:var(--surface)}
.stats span{font-size:12px;color:var(--text-2)}
.stats strong{font-size:24px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.panel{overflow:hidden;border:1px solid var(--border);border-radius:10px;background:var(--surface);margin-bottom:16px}
.panel-head{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:14px 16px;border-bottom:1px solid var(--border)}
.panel-head h2{font-size:13px;font-weight:600;margin:0 0 2px}
.panel-head p{font-size:12px;color:var(--muted);margin:0;line-height:1.5}
.table-wrap{overflow:auto}
table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}
th{padding:9px 16px;background:var(--surface-2);border-bottom:1px solid var(--border);color:var(--muted);font-size:12px;font-weight:500}
td{padding:11px 16px;border-top:1px solid var(--border);font-size:13px;color:var(--text-2)}
tbody tr:first-child td{border-top:0}
tbody tr:hover{background:var(--surface-2)}
.state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:200px;padding:30px;text-align:center;color:var(--muted);font-size:13px}
.state strong{color:var(--text);font-size:14px;font-weight:500}
.state p{max-width:380px;margin:0 0 6px;line-height:1.6}
.alert,.success{padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px}
.alert{color:var(--err-text);background:var(--err-bg)}
.success{color:var(--ok-text);background:var(--ok-bg)}

.stats{grid-template-columns:repeat(3,minmax(0,1fr))}
.event-banner{display:flex;align-items:center;gap:14px;padding:14px 16px;margin-bottom:16px;border:1px solid var(--border);border-radius:10px;background:var(--surface)}
.event-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:8px;background:var(--accent-soft);color:var(--accent-text)}
.event-banner>div:last-child{display:grid;gap:2px}
.event-banner span{font-size:12px;color:var(--muted)}
.event-banner strong{font-size:15px;font-weight:600}
.event-banner small{font-size:12px;color:var(--text-2)}
.filterbar{display:grid;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border)}
.filterbar label{display:flex;align-items:center;gap:8px;flex:1;padding:0 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--muted)}
.filterbar input{width:100%;min-width:0;padding:8px 0;border:0;outline:0;background:transparent;color:var(--text);font-size:13px}
.filterbar select{padding:8px 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px}
.count{font-size:12px;color:var(--muted);white-space:nowrap}
.person{display:flex;align-items:center;gap:10px}
.person>span:last-child{display:grid;gap:1px}
.person strong{font-size:13px;font-weight:500;color:var(--text)}
.person small{font-size:12px;color:var(--muted)}
.avatar{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent-soft);color:var(--accent-text);font-size:12px;font-weight:600}
code{font-family:ui-monospace,Menlo,monospace;color:var(--text-2);font-size:12px}
.status{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:99px;background:var(--ok-bg);color:var(--ok-text);font-size:12px}
.status::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
.status.cancelled{background:var(--err-bg);color:var(--err-text)}
.detail{padding:4px 10px;border:1px solid var(--border-strong);border-radius:6px;background:var(--surface);color:var(--accent-text);font-size:12px}
.detail:hover{background:var(--surface-2)}
footer{padding:10px 16px;border-top:1px solid var(--border);font-size:12px;color:var(--muted)}
.backdrop{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;background:#02060bd9}
.modal{width:100%;max-width:480px;padding:20px;border:1px solid var(--border-strong);border-radius:12px;background:var(--surface)}
.modal-head{display:flex;justify-content:space-between;margin-bottom:18px}
.modal-head h2{margin:0 0 2px;font-size:15px;font-weight:600}
.modal-head p{margin:0;font-size:12px;color:var(--muted)}
.close{border:0;background:transparent;color:var(--text);font-size:24px;line-height:1}
dl{display:grid;grid-template-columns:140px 1fr;gap:0;margin:0 0 20px;border-top:1px solid var(--border)}
dt,dd{padding:9px 0;border-bottom:1px solid var(--border);font-size:13px}
dt{color:var(--muted)}
dd{margin:0;color:var(--text);overflow-wrap:anywhere}
@media(max-width:700px){.event-grid{grid-template-columns:1fr}.stats{grid-template-columns:1fr}.filterbar{flex-wrap:wrap}.filterbar label{flex-basis:100%}.filterbar select{flex:1}.panel-head{align-items:flex-start;flex-direction:column}dl{grid-template-columns:1fr}dt{border-bottom:0;padding-bottom:0}}
</style>
