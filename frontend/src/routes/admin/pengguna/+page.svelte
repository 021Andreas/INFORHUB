
<script lang="ts">
  import FilterChips from '#lib/components/FilterChips.svelte';
  import { onMount } from 'svelte';
  import { api } from '#lib/api.js';

  type User = {
    id: number;
    name: string;
    email: string;
    role: 'mahasiswa' | 'penyelenggara' | 'admin';
    status: 'pending_verification' | 'active' | 'suspended';
    createdAt: string;
  };

  let users = $state<User[]>([]);
  let loading = $state(true);
  let error = $state('');
  let search = $state('');
  let roleFilter = $state('Semua');
  let statusFilter = $state('Semua');
  let updatingUser = $state<number | null>(null);

  let filtered = $derived(users.filter((user) => {
    const keyword = search.trim().toLowerCase();

    return (
      `${user.name} ${user.email}`.toLowerCase().includes(keyword) &&
      (roleFilter === 'Semua' || user.role === roleFilter) &&
      (statusFilter === 'Semua' || user.status === statusFilter)
    );
  }));

  const roleLabels: [string, string][] = [
    ['mahasiswa', 'Mahasiswa'],
    ['penyelenggara', 'Penyelenggara'],
    ['admin', 'Admin']
  ];

  const accountLabels: [string, string][] = [
    ['active', 'Aktif'],
    ['pending_verification', 'Menunggu verifikasi'],
    ['suspended', 'Ditangguhkan']
  ];

  let roleOptions = $derived([
    { value: 'Semua', label: 'Semua', count: users.length },
    ...roleLabels.map(([value, label]) => ({
      value,
      label,
      count: users.filter((u) => u.role === value).length
    }))
  ]);

  let accountOptions = $derived([
    { value: 'Semua', label: 'Semua', count: users.length },
    ...accountLabels.map(([value, label]) => ({
      value,
      label,
      count: users.filter((u) => u.status === value).length
    }))
  ]);

  let activeCount = $derived(
    users.filter((user) => user.status === 'active').length
  );

  let adminCount = $derived(
    users.filter((user) => user.role === 'admin').length
  );

  onMount(async () => {
    try {
      users = await api<User[]>('/api/admin/user');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Gagal memuat pengguna.';
    } finally {
      loading = false;
    }
  });

  function dateLabel(value: string) {
    return new Date(value).toLocaleDateString('id-ID', {
      dateStyle: 'medium'
    });
  }

  function roleLabel(role: User['role']) {
    return role === 'mahasiswa'
      ? 'Mahasiswa'
      : role === 'penyelenggara'
        ? 'Penyelenggara'
        : 'Admin';
  }

  function statusLabel(status: User['status']) {
    return status === 'active'
      ? 'Aktif'
      : status === 'suspended'
        ? 'Ditangguhkan'
        : 'Menunggu verifikasi';
  }

  async function makeOrganizer(user: User) {
    if (user.role !== 'mahasiswa') return;

    if (!confirm(`Jadikan ${user.name} sebagai penyelenggara?`)) {
      return;
    }

    updatingUser = user.id;
    error = '';

    try {
      await api(`/api/admin/user/${user.id}/role`, {
        method: 'PATCH',
        body: { role: 'penyelenggara' }
      });

      users = users.map((u) =>
        u.id === user.id
          ? { ...u, role: 'penyelenggara' }
          : u
      );
    } catch (e) {
      error = e instanceof Error
        ? e.message
        : 'Gagal mengubah role pengguna.';
    } finally {
      updatingUser = null;
    }
  }
</script>

<svelte:head>
  <title>Pengguna | INFORHUB Admin</title>
</svelte:head>

<section class="page">
  <div class="breadcrumb">Admin / Pengguna</div>

  <h1>Manajemen Pengguna</h1>

  <p class="subtitle">
    Kelola identitas akun, peran pengguna, dan status verifikasi penyelenggara.
  </p>

  <div class="access-note">
    <strong>Catatan integrasi:</strong>
    Halaman ini menampilkan data akun dari backend.
    Perubahan role membutuhkan endpoint backend yang sesuai.
  </div>

  <div class="stats">
    <article>
      <span>Total pengguna</span>
      <strong>{users.length}</strong>
    </article>

    <article>
      <span>Akun aktif</span>
      <strong class="blue">{activeCount}</strong>
    </article>

    <article>
      <span>Administrator</span>
      <strong>{adminCount}</strong>
    </article>
  </div>

  <section class="panel">
    <div class="filterbar">
      <input
        bind:value={search}
        placeholder="Cari nama atau email..."
        aria-label="Cari pengguna"
      />

      <FilterChips
        label="Peran"
        options={roleOptions}
        bind:value={roleFilter}
      />

      <FilterChips
        label="Status akun"
        options={accountOptions}
        bind:value={statusFilter}
      />
    </div>

    <div class="count">
      {filtered.length} pengguna ditemukan
    </div>

    {#if error}
      <div class="state error" role="alert">
        <strong>Terjadi kesalahan</strong>
        <p>{error}</p>
      </div>
    {/if}

    {#if loading}
      <div class="state">Memuat pengguna...</div>

    {:else if filtered.length === 0}
      <div class="state">
        <strong>Belum ada pengguna</strong>
        <p>Akun yang terdaftar akan muncul di sini.</p>
      </div>

    {:else}
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Peran</th>
              <th>Bergabung</th>
              <th>Status akun</th>
              <th>Aksi</th>
            </tr>
          </thead>

          <tbody>
            {#each filtered as user (user.id)}
              <tr>
                <td>
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                </td>

                <td>
                  <span class="role">
                    {roleLabel(user.role)}
                  </span>
                </td>

                <td>{dateLabel(user.createdAt)}</td>

                <td>
                  <span
                    class:active={user.status === 'active'}
                    class:suspended={user.status === 'suspended'}
                    class="status"
                  >
                    {statusLabel(user.status)}
                  </span>
                </td>

                <td>
                  {#if user.role === 'mahasiswa'}
                    <button
                      class="promote-button"
                      disabled={updatingUser !== null}
                      onclick={() => makeOrganizer(user)}
                    >
                      {#if updatingUser === user.id}
                        Memproses...
                      {:else}
                        + Jadikan Penyelenggara
                      {/if}
                    </button>

                  {:else if user.role === 'penyelenggara'}
                    <span class="organizer-label">
                      Penyelenggara
                    </span>

                  {:else}
                    <span class="no-action">—</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
</section>

<style>
.page {
  max-width: 1200px;
  margin: auto;
  color: var(--text);
}

.breadcrumb {
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 6px;
}

h1 {
  margin: 0 0 4px;
  font-size: 22px;
  line-height: 1.25;
  letter-spacing: -.02em;
  font-weight: 600;
}

.subtitle {
  margin: 0 0 20px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
  max-width: 64ch;
}

.access-note {
  margin: 0 0 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--warn-bg);
  color: var(--warn-text);
  font-size: 13px;
  line-height: 1.6;
}

.access-note strong {
  font-weight: 600;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--border);
  overflow: hidden;
}

.stats article {
  display: grid;
  gap: 4px;
  padding: 14px 16px;
  background: var(--surface);
}

.stats span {
  color: var(--text-2);
  font-size: 12px;
}

.stats strong {
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -.02em;
  font-variant-numeric: tabular-nums;
}

.stats .blue {
  color: var(--accent-text);
}

.panel {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
}

.filterbar {
  display: grid;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}

input {
  width: 100%;
  min-width: 0;
  padding: 7px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font-size: 13px;
}

input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.count {
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--muted);
  font-size: 12px;
}

.table-scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  white-space: nowrap;
}

th {
  padding: 9px 16px;
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}

td {
  padding: 11px 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text-2);
  font-size: 13px;
}

tbody tr:last-child td {
  border-bottom: 0;
}

tbody tr:hover {
  background: var(--surface-2);
}

td strong,
td small {
  display: block;
}

td strong {
  color: var(--text);
  font-weight: 500;
}

td small {
  margin-top: 2px;
  color: var(--muted);
  font-size: 12px;
}

.role {
  color: var(--text-2);
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 99px;
  background: var(--warn-bg);
  color: var(--warn-text);
  font-size: 12px;
}

.status::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.status.active {
  background: var(--ok-bg);
  color: var(--ok-text);
}

.status.suspended {
  background: var(--err-bg);
  color: var(--err-text);
}

.promote-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 11px;
  border: 1px solid var(--accent);
  border-radius: 7px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: filter .15s ease;
}

.promote-button:hover {
  filter: brightness(1.1);
}

.promote-button:disabled {
  opacity: .55;
  cursor: wait;
}

.organizer-label {
  color: var(--ok-text);
  font-size: 12px;
  font-weight: 500;
}

.no-action {
  color: var(--muted);
  font-size: 12px;
}

.state {
  padding: 40px 20px;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
}

.state strong {
  color: var(--text);
  font-weight: 500;
}

.state p {
  line-height: 1.6;
}

.error {
  color: var(--err-text);
}

@media(max-width: 700px) {
  .stats {
    grid-template-columns: 1fr;
  }
}
</style>
