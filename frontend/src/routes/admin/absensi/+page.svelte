<script lang="ts">
  import QRCode from 'qrcode';
  import { api } from '#lib/api.js';
  import Icon from '#lib/components/Icon.svelte';
  import EventCard from '#lib/components/EventCard.svelte';

  let selectedEventId = $state('');
  let showFullscreen = $state(false);

  type EventItem = {
    id: number;
    title: string;
    startAt: string;
    location: string;
    present: number;
    registered: number;
  };

  let events = $state<EventItem[]>([]);
  let qrDataUrl = $state('');
  let qrLoading = $state(false);
  let qrError = $state('');
  let secondsLeft = $state(0);

  let selectedEvent = $derived(
    events.find((event) => String(event.id) === selectedEventId)
  );

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short'
    }).format(date);
  }

  function toggleFullscreen() {
    showFullscreen = !showFullscreen;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && showFullscreen) showFullscreen = false;
  }

  // Ambil daftar acara + statistik (diperbarui tiap 5 detik).
  async function loadEvents() {
    try {
      events = await api<EventItem[]>('/api/admin/events');
    } catch {
      // abaikan, coba lagi pada interval berikutnya
    }
  }

  $effect(() => {
    loadEvents();
    const interval = setInterval(loadEvents, 5000);
    return () => clearInterval(interval);
  });

  // Ambil token sesi absensi, buat QR, lalu perbarui otomatis sebelum kedaluwarsa.
  $effect(() => {
    const id = selectedEventId;
    qrDataUrl = '';
    qrError = '';
    secondsLeft = 0;
    if (!id) return;

    let stopped = false;
    let expiresAtMs = 0;
    let refreshTimer: ReturnType<typeof setTimeout>;

    async function loadQr() {
      qrLoading = true;
      try {
        const { token, expiresAt } = await api<{ token: string; expiresAt: string }>(
          `/api/admin/attendance/session?eventId=${id}`
        );
        const url = await QRCode.toDataURL(String(token), {
          width: 600,
          margin: 2,
          errorCorrectionLevel: 'M'
        });
        if (stopped) return;

        qrDataUrl = url;
        qrError = '';
        expiresAtMs = new Date(expiresAt).getTime();
        const wait = Math.max(5000, expiresAtMs - Date.now() - 2000);
        refreshTimer = setTimeout(loadQr, wait);
      } catch {
        if (stopped) return;
        qrError = 'QR Code gagal dimuat. Mencoba lagi...';
        refreshTimer = setTimeout(loadQr, 10000);
      } finally {
        if (!stopped) qrLoading = false;
      }
    }

    loadQr();
    const tick = setInterval(() => {
      secondsLeft = expiresAtMs
        ? Math.max(0, Math.round((expiresAtMs - Date.now()) / 1000))
        : 0;
    }, 1000);

    return () => {
      stopped = true;
      clearTimeout(refreshTimer);
      clearInterval(tick);
    };
  });
</script>

<svelte:head>
  <title>Presensi QR | INFORHUB Penyelenggara</title>
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<section class="page">
  <div class="heading">
    <div>
      <div class="breadcrumb">Penyelenggara / Presensi QR</div>
      <h1>Absensi Acara</h1>
      <p>Tampilkan QR Code agar peserta dapat melakukan check-in melalui perangkat mereka.</p>
    </div>
  </div>

  {#if selectedEvent}
    <div class="back-row"><button type="button" class="back" onclick={() => (selectedEventId = '')}>← Semua acara</button></div>
    <section class:fullscreen={showFullscreen} class="qr-panel">
      {#if showFullscreen}
        <button class="close-fullscreen" onclick={toggleFullscreen}>
          <Icon name="close" size={16}/> Tutup layar penuh
        </button>
      {/if}

      <div class="event-info">
        <span class="event-badge">Sesi absensi</span>
        <h2>{selectedEvent.title}</h2>
        <p>{selectedEvent.location}</p>
        <p>{formatDate(selectedEvent.startAt)}</p>
      </div>

      {#if qrDataUrl}
        <div class="qr-box">
          <img src={qrDataUrl} alt="QR Code absensi {selectedEvent.title}" />
          <p class="qr-timer">QR diperbarui otomatis · {secondsLeft} detik</p>
        </div>
      {:else}
        <div class="qr-placeholder">
          <span class="qr-icon"><Icon name="qr" size={22}/></span>
          <strong>{qrLoading ? 'Memuat QR Code...' : 'QR Code belum tersedia'}</strong>
          <p>{qrError || 'QR Code akan ditampilkan setelah sesi absensi dimuat.'}</p>
        </div>
      {/if}

      <div class="attendance-stats">
        <div>
          <span>Peserta terdaftar</span>
          <strong>{selectedEvent.registered}</strong>
        </div>
        <div>
          <span>Sudah hadir</span>
          <strong>{selectedEvent.present}</strong>
        </div>
        <div>
          <span>Belum hadir</span>
          <strong>{Math.max(0, selectedEvent.registered - selectedEvent.present)}</strong>
        </div>
      </div>

      <button class="primary-button" onclick={toggleFullscreen}>
        ⛶ {showFullscreen ? 'Keluar layar penuh' : 'Tampilkan layar penuh'}
      </button>
    </section>
  {:else if events.length}
    <div class="event-grid">
      {#each events as event (event.id)}
        <EventCard
          title={event.title}
          startAt={event.startAt}
          location={event.location}
          registered={event.registered}
          present={event.present}
          attendance
          onclick={() => (selectedEventId = String(event.id))}
        />
      {/each}
    </div>
  {:else}
    <section class="panel empty-state">
      <div class="empty-icon"><Icon name="qr" size={25}/></div>
      <h2>Belum ada acara</h2>
    </section>
  {/if}

  <section class="panel instructions">
    <h2>Cara menggunakan absensi</h2>

    <div class="steps">
      <div class="step">
        <span>1</span>
        <div>
          <strong>Pilih acara</strong>
          <p>Admin memilih acara yang akan melakukan check-in.</p>
        </div>
      </div>
      <div class="step">
        <span>2</span>
        <div>
          <strong>Tampilkan QR Code</strong>
          <p>QR Code ditampilkan di layar admin atau proyektor.</p>
        </div>
      </div>
      <div class="step">
        <span>3</span>
        <div>
          <strong>Peserta melakukan scan</strong>
          <p>Peserta membuka halaman absensi di akun mereka dan memindai QR Code.</p>
        </div>
      </div>
      <div class="step">
        <span>4</span>
        <div>
          <strong>Pantau kehadiran</strong>
          <p>Jumlah peserta hadir diperbarui setelah server memvalidasi check-in.</p>
        </div>
      </div>
    </div>
  </section>
</section>

<style>
.page { max-width: 1200px; margin: auto; color: var(--text) }
.heading { margin-bottom: 20px }
.breadcrumb { margin-bottom: 6px; color: var(--muted); font-size: 12px }
h1 { margin: 0 0 4px; font-size: 22px; line-height: 1.25; letter-spacing: -.02em; font-weight: 600 }
.heading > div > p { margin: 0; color: var(--text-2); font-size: 13px; line-height: 1.5; max-width: 64ch }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }

.panel { margin-bottom: 16px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface) }
.event-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px }
.back-row { margin-bottom: 12px }
.back { padding: 7px 12px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 13px; cursor: pointer }
.back:hover { background: var(--surface-2) }

.qr-panel { display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); column-gap: 28px; row-gap: 16px; align-content: start; padding: 20px; text-align: left }
.qr-panel > .qr-box, .qr-panel > .qr-placeholder { grid-column: 1; grid-row: 1 / span 3 }
.qr-panel > .event-info { grid-column: 2; grid-row: 1 }
.qr-panel > .attendance-stats { grid-column: 2; grid-row: 2 }
.qr-panel > .primary-button { grid-column: 2; grid-row: 3; justify-self: start; align-self: start }
.event-info h2 { margin: 10px 0 6px; font-size: 18px; font-weight: 600; letter-spacing: -.01em }
.event-info p { margin: 2px 0; color: var(--muted); font-size: 13px }
.event-badge { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; border-radius: 99px; background: var(--ok-bg); color: var(--ok-text); font-size: 12px; font-weight: 500 }
.event-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor }

.qr-placeholder { display: flex; align-items: center; flex-direction: column; justify-content: center; width: 100%; min-height: 270px; gap: 10px; padding: 22px; border: 1px dashed var(--border-strong); border-radius: 10px; background: var(--surface-2); text-align: center }
.qr-icon { color: var(--muted) }
.qr-placeholder strong { font-size: 13px; font-weight: 500 }
.qr-placeholder p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.6 }

.qr-box { display: flex; align-items: center; flex-direction: column; gap: 10px; margin: 0 }
.qr-box img { display: block; width: 100%; max-width: 340px; aspect-ratio: 1; padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: #fff; image-rendering: pixelated }
.qr-timer { margin: 0; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums }

.attendance-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; width: 100%; margin: 0; border: 1px solid var(--border); border-radius: 10px; background: var(--border); overflow: hidden }
.attendance-stats div { display: grid; gap: 4px; padding: 14px 16px; background: var(--surface) }
.attendance-stats span { color: var(--text-2); font-size: 12px }
.attendance-stats strong { font-size: 24px; font-weight: 500; letter-spacing: -.02em; font-variant-numeric: tabular-nums }

.primary-button { padding: 8px 14px; border: 1px solid var(--accent); border-radius: 8px; background: var(--accent); color: #fff; font-size: 13px; font-weight: 500; cursor: pointer }
.primary-button:hover { filter: brightness(1.08) }

.empty-state { display: flex; align-items: center; flex-direction: column; padding: 48px 20px; text-align: center }
.empty-icon { margin-bottom: 10px; color: var(--muted) }
.empty-state h2 { margin: 0; font-size: 14px; font-weight: 500 }

.instructions { padding: 0; overflow: hidden }
.instructions h2 { margin: 0; padding: 12px 16px; border-bottom: 1px solid var(--border); font-size: 13px; font-weight: 600 }
.steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: var(--border) }
.step { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; background: var(--surface) }
.step > span { flex-shrink: 0; width: 22px; padding-top: 1px; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums }
.step strong { font-size: 13px; font-weight: 500 }
.step p { margin: 2px 0 0; color: var(--text-2); font-size: 12px; line-height: 1.6 }

.fullscreen { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; flex-direction: column; justify-content: center; overflow-y: auto; margin: 0; border: 0; border-radius: 0; background: var(--bg); text-align: center }
.fullscreen .event-info h2 { font-size: clamp(24px, 4vw, 40px) }
.fullscreen .qr-placeholder { width: min(70vw, 400px); min-height: 300px; margin: 25px 0 }
.fullscreen .qr-box { margin: 25px 0 }
.fullscreen .qr-box img { width: min(70vw, 60vh, 480px); max-width: none }
.fullscreen .attendance-stats { max-width: 600px; margin-bottom: 22px }
.close-fullscreen { align-self: flex-end; margin-bottom: 20px; padding: 8px 14px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--surface); color: var(--text); font-size: 13px; cursor: pointer }

@media (max-width: 760px) {
  .event-grid { grid-template-columns: 1fr }
  .qr-panel { grid-template-columns: minmax(0, 1fr) }
  .qr-panel > .qr-box, .qr-panel > .qr-placeholder, .qr-panel > .event-info, .qr-panel > .attendance-stats, .qr-panel > .primary-button { grid-column: 1; grid-row: auto }
  .qr-panel > .event-info { order: 1 } .qr-panel > .qr-box, .qr-panel > .qr-placeholder { order: 2 } .qr-panel > .attendance-stats { order: 3 } .qr-panel > .primary-button { order: 4; justify-self: stretch }
  .steps { grid-template-columns: 1fr }
}
</style>