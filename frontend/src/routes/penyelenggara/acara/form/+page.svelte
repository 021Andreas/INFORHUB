
<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { api, apiUpload } from '#lib/api.js';

  let title = $state('');
  let description = $state('');
  let location = $state('');
  let startAt = $state('');
  let endAt = $state('');
  let deadline = $state('');
  let quota = $state(50);
  let status = $state('draft');
  let posterUrl = $state('');
  let error = $state('');
  let posterInput: HTMLInputElement;
  let posterFile: File | null = null;
  let saving = $state(false);
  let currentStatus = $state('draft');

  let isEditing = $derived(page.url.searchParams.has('id'));
  const editId = $derived(Number(page.url.searchParams.get('id')) || null);

  function toLocalInput(iso: string) {
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // Mode edit: isi formulir dari data acara di server.
  onMount(async () => {
    try {
      const me = await api<{user:{role:string}}>('/api/auth/me');
      if (me.user.role !== 'penyelenggara') {
        await goto('/penyelenggara/acara');
        return;
      }
      if (!editId) return;
      const e = await api<{
        title: string; description: string | null; location: string; quota: number;
        startAt: string; endAt: string; deadline: string | null; posterUrl: string | null; status: string;
      }>(`/api/events/${editId}`);
      title = e.title;
      description = e.description ?? '';
      location = e.location;
      startAt = toLocalInput(e.startAt);
      endAt = toLocalInput(e.endAt);
      deadline = toLocalInput(e.deadline ?? e.startAt);
      quota = e.quota;
      posterUrl = e.posterUrl ?? '';
      currentStatus = e.status;
      status = e.status === 'published' ? 'published' : e.status === 'pending' ? 'pending' : 'draft';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal memuat acara.';
    }
  });

  function handlePoster(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      error = 'Poster harus berformat PNG, JPG, atau WEBP.';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      error = 'Ukuran poster maksimal 2 MB.';
      return;
    }

    error = '';

    if (posterUrl.startsWith('blob:')) {
      URL.revokeObjectURL(posterUrl);
    }

    posterUrl = URL.createObjectURL(file);
    posterFile = file;
  }

  async function saveEvent() {
    error = '';

    if (!title.trim() || !description.trim() || !location.trim()) {
      error = 'Judul, deskripsi, dan lokasi wajib diisi.';
      return;
    }

    if (!startAt || !endAt || !deadline) {
      error = 'Lengkapi jadwal acara dan batas pendaftaran.';
      return;
    }

    if (new Date(endAt) <= new Date(startAt)) {
      error = 'Waktu selesai harus setelah waktu mulai.';
      return;
    }

    if (new Date(deadline) > new Date(startAt)) {
      error = 'Batas pendaftaran tidak boleh melewati waktu mulai acara.';
      return;
    }

    if (!Number.isInteger(quota) || quota < 1) {
      error = 'Kuota minimal 1 peserta.';
      return;
    }

    saving = true;
    try {
      // Poster diunggah ke backend dulu; yang disimpan di acara adalah URL-nya.
      let finalPoster: string | null = posterUrl.startsWith('http') ? posterUrl : null;
      if (posterFile) {
        const fd = new FormData();
        fd.append('file', posterFile);
        finalPoster = (await apiUpload<{ url: string }>('/api/uploads/poster', fd)).url;
      }

      const payload = {
        title: title.trim(),
        description: description.trim(),
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        deadline: new Date(deadline).toISOString(),
        location: location.trim(),
        quota
      };

      let id = editId;
      if (id) {
        await api(`/api/events/${id}`, { method: 'PATCH', body: { ...payload, posterUrl: finalPoster } });
      } else {
        const created = await api<{ id: number }>('/api/events', {
          method: 'POST',
          body: { ...payload, posterUrl: finalPoster ?? undefined }
        });
        id = created.id;
        currentStatus = 'draft';
      }

      // Penyelenggara hanya mengajukan acara. Publikasi akhir dilakukan admin.
      if (status === 'pending' && currentStatus !== 'pending' && currentStatus !== 'published') {
        await api(`/api/events/${id}/status`, { method: 'POST', body: { status: 'pending' } });
      }

      goto('/penyelenggara/acara');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Gagal menyimpan acara.';
    } finally {
      saving = false;
    }
  }
</script>

<svelte:head>
  <title>{isEditing ? 'Edit Acara' : 'Tambah Acara'} | INFORHUB Admin</title>
</svelte:head>

<section class="form-page">
  <div class="top">
    <div>
      <a href="/penyelenggara">Dashboard</a> /
      <a href="/penyelenggara/acara">Kelola Acara</a> /
      {isEditing ? 'Edit Acara' : 'Buat Acara'}
    </div>
    <a href="/penyelenggara/acara" class="back-button">← Kembali</a>
  </div>

  {#if error}
    <div class="notice" role="status">{error}</div>
  {/if}

  <form onsubmit={(event) => { event.preventDefault(); saveEvent(); }}>
    <input class="title" bind:value={title} maxlength="200" required placeholder="Judul acara" aria-label="Judul acara" />

    <div class="sec">
      <div><h2>Poster</h2></div>
      <div>
        <button type="button" class="poster" onclick={() => posterInput.click()} aria-label="Pilih gambar poster">
          {#if posterUrl}
            <img src={posterUrl} alt="Pratinjau poster acara" />
          {:else}
            <span class="ph">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>
              <strong>Unggah poster</strong>
            </span>
          {/if}
        </button>

        <input
          bind:this={posterInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="hidden-input"
          onchange={handlePoster}
        />

        {#if posterUrl}
          <button
            type="button"
            class="remove-poster"
            onclick={() => {
              if (posterUrl.startsWith('blob:')) URL.revokeObjectURL(posterUrl);
              posterUrl = '';
              posterFile = null;
              if (posterInput) posterInput.value = '';
            }}
          >
            Hapus poster
          </button>
        {/if}
      </div>
    </div>

    <div class="sec">
      <div><h2>Detail</h2></div>
      <div>
        <label class="f">
          <span>Deskripsi <b>*</b></span>
          <textarea bind:value={description} required placeholder="Deskripsi"></textarea>
        </label>
        <label class="f">
          <span>Lokasi <b>*</b></span>
          <input bind:value={location} maxlength="255" required placeholder="Lokasi atau tautan" />
        </label>
      </div>
    </div>

    <div class="sec">
      <div><h2>Waktu</h2></div>
      <div class="tl">
        <label class="f dl">
          <i class="bd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></i>
          <span>Pendaftaran ditutup <b>*</b></span>
          <span class="dt">
            <input type="datetime-local" bind:value={deadline} required onclick={(e) => { try { e.currentTarget.showPicker(); } catch {} }} />
            <svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
          </span>
        </label>
        <label class="f ">
          <i class="bd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5l12 7-12 7z"/></svg></i>
          <span>Mulai <b>*</b></span>
          <span class="dt">
            <input type="datetime-local" bind:value={startAt} required onclick={(e) => { try { e.currentTarget.showPicker(); } catch {} }} />
            <svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
          </span>
        </label>
        <label class="f ">
          <i class="bd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg></i>
          <span>Selesai <b>*</b></span>
          <span class="dt">
            <input type="datetime-local" bind:value={endAt} required onclick={(e) => { try { e.currentTarget.showPicker(); } catch {} }} />
            <svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
          </span>
        </label>
      </div>
    </div>

    <div class="sec">
      <div><h2>Kuota</h2></div>
      <div>
        <div class="stepper">
          <button type="button" aria-label="Kurangi" onclick={() => (quota = Math.max(1, (Number(quota) || 1) - 1))}>−</button>
          <input type="number" bind:value={quota} min="1" step="1" required aria-label="Kuota" />
          <button type="button" aria-label="Tambah" onclick={() => (quota = (Number(quota) || 0) + 1)}>+</button>
        </div>
      </div>
    </div>

    <div class="sec">
      <div><h2>Publikasi</h2></div>
      <div class="opts">
        <label class="opt"><input type="radio" bind:group={status} value="draft" /><strong>Simpan sebagai draft</strong></label>
        <label class="opt"><input type="radio" bind:group={status} value="pending" /><strong>Ajukan persetujuan</strong></label>
        {#if currentStatus === 'published'}
          <label class="opt"><input type="radio" bind:group={status} value="published" disabled /><strong>Sudah dipublikasikan</strong></label>
        {/if}
      </div>
    </div>

    <div class="bar">
      <a href="/penyelenggara/acara" class="cancel-button">Batal</a>
      <button type="submit" class="save-button" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
    </div>
  </form>
</section>

<style>
  .form-page { max-width: 860px; margin: 0 auto; color: var(--text); font-size: 14px; line-height: 1.55 }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 28px; color: var(--muted); font-size: 13px }
  .top a { color: var(--accent-text) }
  .back-button { padding: 8px 13px; border: 1px solid var(--border-strong); border-radius: 10px; background: var(--surface); color: var(--text-2) !important; text-decoration: none; font-size: 13px }
  .back-button:hover { border-color: var(--accent); color: var(--accent-text) !important }
  .notice { margin-bottom: 18px; padding: 12px 14px; border: 1px solid var(--err-text); border-radius: 10px; background: var(--err-bg); color: var(--err-text); font-size: 13px }

  .title { width: 100%; padding: 4px 0 12px; border: 0; border-bottom: 2px solid var(--border-strong); border-radius: 0; background: transparent; color: var(--text); font: 700 32px/1.2 inherit; letter-spacing: -.025em; outline: none; transition: border-color .2s }
  .title::placeholder { color: var(--border-strong) }
  .title:focus { border-color: var(--accent) }

  .sec { display: grid; grid-template-columns: 170px minmax(0, 1fr); gap: 28px; padding: 30px 0; border-top: 1px solid var(--border) }
  .sec:first-of-type { margin-top: 26px }
  .sec h2 { margin: 0; font-size: 15px }

  .f { display: grid; gap: 6px; margin-bottom: 18px }
  .f:last-child { margin-bottom: 0 }
  .f > span { color: var(--text-2); font-size: 12px; font-weight: 600 }
  .f b { color: var(--err-text) }
  input:not([type='radio']):not([type='file']), textarea { width: 100%; padding: 11px 13px; border: 1px solid transparent; border-radius: 10px; background: var(--surface-3); color: var(--text); font: inherit; outline: none; transition: .15s }
  input:not([type='radio']):not([type='file']):hover, textarea:hover { border-color: var(--border-strong) }
  input:not([type='radio']):not([type='file']):focus, textarea:focus { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent) }
  input::placeholder, textarea::placeholder { color: var(--muted) }
  textarea { resize: vertical; min-height: 150px; line-height: 1.65 }

  .poster { position: relative; display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 7; padding: 0; border: 1.5px dashed var(--border-strong); border-radius: 14px; background: linear-gradient(145deg, var(--accent-soft), var(--surface-3)); color: var(--accent-text); cursor: pointer; font: inherit; overflow: hidden }
  .poster:hover { border-color: var(--accent) }
  .poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover }
  .poster .ph { display: grid; gap: 6px; justify-items: center }
  .poster svg { width: 34px; height: 34px }
  .poster strong { color: var(--text); font-size: 14px }
  .hidden-input { display: none }
  .remove-poster { margin-top: 10px; padding: 0; border: 0; background: none; color: var(--err-text); font: inherit; font-size: 13px; cursor: pointer }

  .tl { position: relative; display: grid; gap: 16px }
  .tl::before { content: ''; position: absolute; left: 15px; top: 44px; bottom: 44px; width: 2px; background: linear-gradient(var(--accent), var(--border-strong)) }
  .tl > .f { position: relative; margin: 0; padding-left: 46px }
  .bd { position: absolute; left: 0; top: 22px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--accent); color: #fff; box-shadow: 0 0 0 4px var(--bg) }
  .bd svg { width: 15px; height: 15px }
  .f.dl .bd { background: var(--surface-3); color: var(--text-2); border: 1px solid var(--border-strong) }
  .dt { position: relative; display: block }
  .dt input { padding-right: 44px; font-weight: 500; cursor: pointer }
  .dt input::-webkit-calendar-picker-indicator { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer }
  .ci { position: absolute; right: 13px; top: 50%; width: 18px; height: 18px; margin-top: -9px; color: var(--accent-text); pointer-events: none }

  .stepper { display: inline-flex; align-items: center; border: 1px solid transparent; border-radius: 10px; background: var(--surface-3); transition: .15s }
  .stepper:hover { border-color: var(--border-strong) }
  .stepper:focus-within { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent) }
  .stepper button { width: 42px; height: 42px; border: 0; border-radius: 9px; background: transparent; color: var(--accent-text); font-size: 18px; cursor: pointer }
  .stepper button:hover { background: var(--accent-soft) }
  .stepper input { width: 72px !important; padding: 0 !important; border: 0 !important; background: transparent !important; box-shadow: none !important; text-align: center; font-weight: 600; -moz-appearance: textfield; appearance: textfield }
  .stepper input::-webkit-inner-spin-button, .stepper input::-webkit-outer-spin-button { -webkit-appearance: none }

  .opts { display: grid; gap: 8px }
  .opt { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid var(--border-strong); border-radius: 12px; cursor: pointer; transition: .15s }
  .opt:hover { border-color: var(--accent) }
  .opt input { margin: 0; accent-color: var(--accent) }
  .opt strong { font-size: 14px }
  .opt:has(input:checked) { border-color: var(--accent); background: var(--accent-soft) }
  .opt:has(input:disabled) { opacity: .6; cursor: default }

  .bar { position: sticky; bottom: 0; z-index: 10; display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 8px; padding: 12px 0; border-top: 1px solid var(--border); background: color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter: blur(8px) }
  .cancel-button { padding: 10px 16px; border: 1px solid var(--border-strong); border-radius: 10px; background: var(--surface); color: var(--text-2); text-decoration: none; font-size: 14px }
  .cancel-button:hover { border-color: var(--accent); color: var(--accent-text) }
  .save-button { padding: 11px 24px; border: 0; border-radius: 10px; background: var(--accent); color: #fff; font: inherit; font-weight: 600; cursor: pointer }
  .save-button:hover { filter: brightness(1.08) }
  .save-button:disabled { opacity: .6; cursor: default }

  @media (max-width: 640px) { .sec { grid-template-columns: 1fr; gap: 14px } .title { font-size: 26px } }
</style>
