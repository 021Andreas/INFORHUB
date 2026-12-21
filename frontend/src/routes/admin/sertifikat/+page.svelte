<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "#lib/api.js";

  type Certificate = {
    id: number; certificateNumber: string | null; issuedAt: string | null;
    participant: string; email: string; event: string; eventId: number;
  };
  let rows = $state<Certificate[]>([]);
  let loading = $state(true);
  let error = $state("");
  let search = $state("");

  let filtered = $derived(rows.filter((row) =>
    `${row.certificateNumber ?? ""} ${row.participant} ${row.email} ${row.event}`
      .toLowerCase().includes(search.trim().toLowerCase())
  ));

  onMount(async () => {
    try {
      rows = (await api<Certificate[]>("/api/admin/certificates")).filter((row) => Boolean(row.certificateNumber));
    } catch (e) {
      error = e instanceof Error ? e.message : "Gagal memuat sertifikat.";
    } finally {
      loading = false;
    }
  });

  function dateLabel(value: string) {
    return new Date(value).toLocaleDateString("id-ID", { dateStyle: "medium" });
  }
</script>

<svelte:head><title>Sertifikat | INFORHUB Penyelenggara</title></svelte:head>

<section class="page">
  <div class="breadcrumb">Penyelenggara / Sertifikat</div>
  <h1>Sertifikat dan Penerbitan</h1>
  <p class="subtitle">Pantau sertifikat yang telah diterbitkan untuk peserta acara yang dikelola.</p>
  <div class="issue-note"><strong>Penerbitan sertifikat</strong><p>Backend menyediakan penerbitan sertifikat untuk peserta yang hadir setelah acara selesai. Antarmuka aksi penerbitan dan pemrosesan massal perlu dihubungkan ke layanan tersebut.</p></div>

  <div class="summary">
    <div><span>Total sertifikat</span><strong>{rows.length}</strong></div>
  </div>

  <div class="toolbar">
    <input bind:value={search} placeholder="Cari peserta, email, acara, atau nomor sertifikat..." aria-label="Cari sertifikat" />
  </div>

  <section class="panel">
    <div class="panel-head"><div><h2>Daftar Sertifikat</h2><p>{filtered.length} data ditemukan</p></div></div>
    {#if loading}
      <div class="state">Memuat sertifikat...</div>
    {:else if error}
      <div class="state error"><strong>Sertifikat gagal dimuat</strong><p>{error}</p></div>
    {:else if filtered.length === 0}
      <div class="state"><strong>Belum ada sertifikat</strong><p>Sertifikat yang diterbitkan akan muncul di sini.</p></div>
    {:else}
      <div class="table-scroll"><table>
        <thead><tr><th>Peserta</th><th>Acara</th><th>Nomor sertifikat</th><th>Tanggal terbit</th></tr></thead>
        <tbody>{#each filtered as row (row.id)}
          <tr>
            <td><strong>{row.participant}</strong><small>{row.email}</small></td>
            <td>{row.event}</td><td class="number">{row.certificateNumber ?? "—"}</td><td>{row.issuedAt ? dateLabel(row.issuedAt) : "—"}</td>
          </tr>
        {/each}</tbody>
      </table></div>
    {/if}
  </section>
</section>

<style>
.page{max-width:1200px;margin:auto;color:var(--text)}
.breadcrumb{color:var(--muted);font-size:12px;margin-bottom:6px}
h1{margin:0 0 4px;font-size:22px;line-height:1.25;letter-spacing:-.02em;font-weight:600}
.subtitle{margin:0 0 20px;color:var(--text-2);font-size:13px;line-height:1.5;max-width:64ch}
.issue-note{margin:0 0 16px;padding:10px 14px;border-radius:8px;background:var(--surface-2);border:1px solid var(--border);font-size:13px;line-height:1.6}
.issue-note strong{color:var(--text);font-weight:500}
.issue-note p{margin:2px 0 0;color:var(--text-2)}
.summary{display:inline-grid;min-width:200px;gap:4px;margin-bottom:16px;padding:14px 16px;border:1px solid var(--border);border-radius:10px;background:var(--surface)}
.summary span,.panel-head p,small{color:var(--text-2);font-size:12px}
.summary strong{display:block;font-size:24px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.toolbar{display:flex;margin-bottom:12px}
input{width:100%;padding:8px 12px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px}
input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.panel{overflow:hidden;border:1px solid var(--border);border-radius:10px;background:var(--surface)}
.panel-head{padding:12px 16px;border-bottom:1px solid var(--border)}
.panel-head h2{margin:0 0 2px;font-size:13px;font-weight:600}
.panel-head p{margin:0;color:var(--muted)}
.table-scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}
th{padding:9px 16px;background:var(--surface-2);border-bottom:1px solid var(--border);color:var(--muted);font-size:12px;font-weight:500}
td{padding:11px 16px;border-bottom:1px solid var(--border);color:var(--text-2);font-size:13px}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover{background:var(--surface-2)}
td strong,td small{display:block}
td strong{color:var(--text);font-weight:500}
td small{margin-top:2px;color:var(--muted)}
.number{color:var(--text-2);font-family:ui-monospace,Menlo,monospace;font-size:12px}
.state{padding:40px 20px;text-align:center;color:var(--muted);font-size:13px}
.state strong{color:var(--text);font-weight:500}
.state p{line-height:1.6}
.error{color:var(--err-text)}
</style>
