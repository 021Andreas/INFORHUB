<script lang="ts">
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '#lib/api.js';
  import Brand from '#lib/components/Brand.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
  let { children } = $props();
  let sidebarOpen = $state(false);
  let profileOpen = $state(false);
  let user = $state<{name:string;role:string;email?:string}|null>(null);
  const navGroups = [
    {label:'Pengelolaan acara',items:[
      {label:'Dashboard',href:'/penyelenggara',icon:'home'},
      {label:'Acara Saya',href:'/penyelenggara/acara',icon:'calendar'},
      {label:'Peserta Acara',href:'/penyelenggara/peserta',icon:'users'},
      {label:'Presensi QR',href:'/penyelenggara/absensi',icon:'qr'},
      {label:'Penerbitan Sertifikat',href:'/penyelenggara/sertifikat',icon:'certificate'},
      {label:'Template Sertifikat',href:'/penyelenggara/sertifikat/template',icon:'file'}
    ]}
  ];
  let isEditorRoute = $derived(
  page.url.pathname === '/penyelenggara/sertifikat/template'
  );
  let currentTitle = $derived(navGroups.flatMap(g=>g.items).find(i=>i.href===page.url.pathname)?.label ?? 'Dashboard');
  function isActive(href:string){if(href==='/penyelenggara'||href==='/penyelenggara/sertifikat')return page.url.pathname===href;return page.url.pathname===href||page.url.pathname.startsWith(href+'/');}
  onMount(async()=>{
    try {
      const res=await api<{user:{name:string;role:string;email?:string}}>('/api/auth/me');
      user=res.user;
      if (res.user.role !== 'penyelenggara') { await goto(res.user.role === 'admin' ? '/admin' : '/'); return; }
    } catch { await goto('/login'); }
  });
  async function logout(){try{await api('/api/auth/logout',{method:'POST'});}catch{}await goto('/login');}
</script>
<svelte:head><title>{currentTitle} | INFORHUB Penyelenggara</title><meta name="description" content="Panel pengelolaan acara INFORHUB"/></svelte:head>
<div class="admin-shell">
  {#if sidebarOpen}<button class="overlay" aria-label="Tutup navigasi" onclick={()=>sidebarOpen=false}></button>{/if}
  <aside class:sidebar-open={sidebarOpen} class="sidebar">
    <div class="brand-row"><Brand href="/penyelenggara"/></div>
    <nav class="nav-content">{#each navGroups as group}<div class="nav-group"><p class="group-label">{group.label}</p>{#each group.items as item}<a href={item.href} class:active={isActive(item.href)} class="nav-item" onclick={()=>sidebarOpen=false}><Icon name={item.icon} size={19}/><span>{item.label}</span></a>{/each}</div>{/each}
      <div class="nav-group"><p class="group-label">Lainnya</p><a href="/" class="nav-item"><Icon name="home" size={19}/><span>Lihat situs</span></a><button class="nav-item nav-button" onclick={logout}><Icon name="logout" size={19}/><span>Keluar</span></button></div>
    </nav>
    <div class="sidebar-footer"><div class="footer-mark"><Brand compact href="/penyelenggara"/></div><div><strong>INFORHUB Penyelenggara</strong><p>Kelola acara, peserta, presensi, dan penerbitan sertifikat.</p></div></div>
  </aside>
  <div class="main-area">
    <header class="topbar"><button class="menu-toggle" aria-label={sidebarOpen ? 'Tutup navigasi' : 'Buka navigasi'} aria-expanded={sidebarOpen} onclick={()=>sidebarOpen=!sidebarOpen}><Icon name="menu" size={22}/></button><div class="mobile-title">{currentTitle}</div>
      <div class="search-box"><Icon name="search" size={18}/><input type="search" placeholder="Cari acara atau peserta..." aria-label="Cari acara atau peserta" /></div>
      <div class="topbar-right"><ThemeToggle /><div class="profile-wrap"><button class="profile" aria-expanded={profileOpen} onclick={()=>profileOpen=!profileOpen}><span class="avatar">{(user?.name??'A').slice(0,1).toUpperCase()}</span><span class="profile-copy"><strong>{user?.name??'Memuat akun...'}</strong><small>{user?.role==='admin'?'Penyelenggara':user?.role==='penyelenggara'?'Penyelenggara':''}</small></span><Icon name="chevron-down" size={16}/></button>
        {#if profileOpen}<div class="profile-menu"><div class="menu-user"><strong>{user?.name??'Pengguna'}</strong><small>{user?.email??''}</small></div><a href="/">Lihat situs publik</a><button onclick={logout}>Keluar dari akun</button></div>{/if}</div></div>
    </header>
    <main class="page-content" class:editor-page={isEditorRoute}>{@render children()}</main>
  </div>
</div>
<style>
:global(*){box-sizing:border-box}:global(body){margin:0;background:var(--bg);color:var(--text);font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}:global(a){color:inherit;text-decoration:none}:global(button),:global(input){font:inherit}
.admin-shell{min-height:100vh;background:var(--bg)}
.sidebar{position:fixed;inset:0 auto 0 0;z-index:30;width:236px;display:flex;flex-direction:column;background:var(--surface);border-right:1px solid var(--border);transform:translateX(-105%);transition:transform .2s ease}
.sidebar.sidebar-open{transform:translateX(0);box-shadow:12px 0 32px #0003}
.brand-row{height:56px;display:flex;align-items:center;padding:0 16px;border-bottom:1px solid var(--border)}
.brand-row :global(img){width:150px}
.nav-content{flex:1;overflow:auto;padding:14px 10px}
.nav-group{margin-bottom:18px}
.group-label{margin:0 10px 6px;color:var(--muted);font-size:12px;font-weight:500}
.nav-item{display:flex;align-items:center;gap:10px;min-height:34px;width:100%;margin:1px 0;padding:0 10px;border:0;border-radius:7px;background:transparent;color:var(--text-2);font-size:13px;text-align:left;cursor:pointer}
.nav-item :global(svg){width:17px;height:17px;flex-shrink:0;color:var(--muted)}
.nav-item:hover{background:var(--surface-2);color:var(--text)}
.nav-item.active{background:var(--accent-soft);color:var(--accent-text);font-weight:500}
.nav-item.active :global(svg){color:var(--accent-text)}
.nav-item:focus-visible,.menu-toggle:focus-visible,.profile:focus-visible,.profile-menu a:focus-visible,.profile-menu button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.sidebar-footer{display:flex;align-items:flex-start;gap:10px;padding:14px 16px;border-top:1px solid var(--border)}
.footer-mark :global(img){width:26px}
.sidebar-footer strong{font-size:12px;font-weight:500}
.sidebar-footer p{margin:2px 0 0;color:var(--muted);font-size:12px;line-height:1.5}
.main-area{min-height:100vh;width:100%;min-width:0}
.topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:14px;height:56px;padding:0 24px;border-bottom:1px solid var(--border);background:var(--bg)}
.search-box{display:flex;align-items:center;gap:8px;width:min(100%,420px);height:34px;padding:0 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--muted)}
.search-box:focus-within{outline:2px solid var(--accent);outline-offset:1px}
.search-box :global(svg){width:16px;height:16px}
.search-box input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:var(--text);font-size:13px}
.topbar-right{display:flex;align-items:center;gap:10px;margin-left:auto}
.profile-wrap{position:relative}
.profile{display:flex;align-items:center;gap:8px;padding:3px 6px;border:0;border-radius:8px;background:transparent;color:var(--text);text-align:left;cursor:pointer}
.profile:hover,.profile[aria-expanded=true]{background:var(--surface-2)}
.profile :global(svg){color:var(--muted);transition:transform .15s ease}
.profile[aria-expanded=true] :global(svg){transform:rotate(180deg)}
.avatar{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;font-weight:600}
.profile-copy{display:grid;gap:0;min-width:96px;line-height:1.3}
.profile-copy strong{font-size:13px;font-weight:500}
.profile-copy small{color:var(--muted);font-size:12px;text-transform:none}
.profile-menu{position:absolute;top:calc(100% + 8px);right:0;z-index:70;width:220px;padding:6px;border:1px solid var(--border-strong);border-radius:10px;background:var(--surface);box-shadow:0 10px 30px #0003}
.menu-user{display:grid;gap:2px;padding:9px 10px;border-bottom:1px solid var(--border);margin-bottom:4px}
.menu-user strong{font-size:13px;font-weight:500}
.menu-user small{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.profile-menu a,.profile-menu button{display:block;width:100%;padding:8px 10px;border:0;border-radius:6px;background:transparent;color:var(--text-2);text-align:left;font-size:13px;cursor:pointer}
.profile-menu a:hover,.profile-menu button:hover{background:var(--surface-2);color:var(--text)}
.page-content{max-width:1440px;margin:0 auto;padding:24px 28px 48px}
.menu-toggle{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;flex-shrink:0;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);color:var(--text);cursor:pointer}
.mobile-title{display:none}
.overlay{display:block;position:fixed;inset:0;z-index:25;border:0;background:#0009}
@media(min-width:1001px){.sidebar{transform:none;box-shadow:none}.main-area{margin-left:236px;width:auto}.menu-toggle,.overlay{display:none}}
@media(max-width:1000px){.page-content{padding:20px 16px 36px}.topbar{padding:0 16px}.profile-copy{display:none}}
@media(max-width:720px){.sidebar{width:270px}.topbar{gap:10px;padding:0 12px}.mobile-title{display:block;font-size:14px;font-weight:600}.search-box{display:none}.profile-copy{display:grid;min-width:0}.profile-copy strong{max-width:105px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}
@media(prefers-reduced-motion:reduce){.sidebar,.profile :global(svg){transition:none}}
</style>
