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
        <span class="event-badge">SESI ABSENSI</span>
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
        <span>01</span>
        <div>
          <strong>Pilih acara</strong>
          <p>Admin memilih acara yang akan melakukan check-in.</p>
        </div>
      </div>
      <div class="step">
        <span>02</span>
        <div>
          <strong>Tampilkan QR Code</strong>
          <p>QR Code ditampilkan di layar admin atau proyektor.</p>
        </div>
      </div>
      <div class="step">
        <span>03</span>
        <div>
          <strong>Peserta melakukan scan</strong>
          <p>Peserta membuka halaman absensi di akun mereka dan memindai QR Code.</p>
        </div>
      </div>
      <div class="step">
        <span>04</span>
        <div>
          <strong>Pantau kehadiran</strong>
          <p>Jumlah peserta hadir diperbarui setelah server memvalidasi check-in.</p>
        </div>
      </div>
    </div>
  </section>
</section>

<style>
  .page { max-width: 1200px; margin: auto; color: var(--text)}
  .heading { margin-bottom: 22px}
  .breadcrumb { margin-bottom: 9px; color: var(--muted); font-size: 11px}
  h1 { margin: 0 0 7px; font-size: 27px}
  .heading > div > p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.6}

  .panel { margin-bottom: 17px; border: 1px solid var(--border); border-radius: 11px; background: var(--surface-2)}

  .event-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-bottom: 17px}
  .back-row { margin-bottom: 14px}
  .back { padding: 8px 13px; border: 1px solid var(--border-strong); border-radius: 10px; background: var(--surface); color: var(--text-2); font-size: 13px; cursor: pointer}
  .back:hover { border-color: var(--accent); color: var(--accent-text)}

  .qr-panel { display: flex; align-items: center; flex-direction: column; padding: 28px; text-align: center}
  .event-info h2 { margin: 12px 0 8px; font-size: 22px}
  .event-info p { margin: 5px 0; color: var(--muted); font-size: 12px}
  .event-badge { display: inline-block; padding: 6px 10px; border-radius: 20px; background: var(--accent-soft); color: var(--accent-text); font-size: 10px; font-weight: 700; letter-spacing: 1px}

  .qr-placeholder { display: flex; align-items: center; flex-direction: column; justify-content: center; width: min(100%, 300px); min-height: 270px; gap: 12px; margin: 25px 0; padding: 22px; border: 1px dashed var(--border-strong); border-radius: 12px; background: var(--surface)}
  .qr-icon { color: var(--accent-text); font-size: 55px}
  .qr-placeholder strong { font-size: 13px}
  .qr-placeholder p { margin: 0; color: var(--muted); font-size: 11px; line-height: 1.6}

  .qr-box { display: flex; align-items: center; flex-direction: column; gap: 10px; margin: 25px 0}
  .qr-box img { display: block; width: min(100%, 300px); aspect-ratio: 1; padding: 10px; border-radius: 12px; background: var(--surface); image-rendering: pixelated}
  .qr-timer { margin: 0; color: var(--muted); font-size: 11px}

  .attendance-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; max-width: 600px; margin-bottom: 22px; border: 1px solid var(--border); border-radius: 10px}
  .attendance-stats div { display: grid; gap: 8px; padding: 17px 8px}
  .attendance-stats div + div { border-left: 1px solid var(--border)}
  .attendance-stats span { color: var(--muted); font-size: 10px}
  .attendance-stats strong { font-size: 24px}

  .primary-button { padding: 12px 18px; border: 0; border-radius: 8px; background: var(--accent); color: white; font-size: 12px; font-weight: 650; cursor: pointer}
  .primary-button:hover { background: var(--accent)}

  .empty-state { display: flex; align-items: center; flex-direction: column; padding: 50px 20px; text-align: center}
  .empty-icon { margin-bottom: 12px; color: var(--muted); font-size: 45px}
  .empty-state h2 { margin: 0 0 8px; font-size: 15px}

  .instructions { padding: 21px}
  .instructions h2 { margin: 0 0 22px; font-size: 15px}
  .steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px}
  .step { display: flex; align-items: flex-start; gap: 12px}
  .step > span { display: grid; place-items: center; flex-shrink: 0; width: 34px; height: 34px; border-radius: 9px; background: var(--accent-soft); color: var(--accent-text); font-size: 11px; font-weight: 700}
  .step strong { font-size: 12px}
  .step p { margin: 6px 0 0; color: var(--muted); font-size: 11px; line-height: 1.6}

  .fullscreen { position: fixed; inset: 0; z-index: 200; display: flex; justify-content: center; overflow-y: auto; margin: 0; border: 0; border-radius: 0; background: var(--bg)}
  .fullscreen .event-info h2 { font-size: clamp(24px, 4vw, 40px)}
  .fullscreen .qr-placeholder { width: min(70vw, 400px); min-height: 300px}
  .fullscreen .qr-box img { width: min(70vw, 60vh, 480px)}
  .close-fullscreen { align-self: flex-end; margin-bottom: 20px; padding: 10px 14px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--surface-3); color: var(--text); cursor: pointer}

  @media (max-width: 700px) { .event-grid { grid-template-columns: 1fr} }

  @media (max-width: 600px) {
    .qr-panel { padding: 20px 14px}
    .attendance-stats span { font-size: 9px}
    .attendance-stats strong { font-size: 20px}
    .steps { grid-template-columns: 1fr}
  }
</style>