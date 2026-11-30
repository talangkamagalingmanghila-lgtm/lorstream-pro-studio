import { MASTER_CREATOR_EMAIL, type StudioConfig } from '../types/studio';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStandaloneStudioHtml(config: StudioConfig): string {
  const safeTitle = escapeHtml(config.studioName || 'LORSTREAM PRO STUDIO');
  const safeTicker = escapeHtml(config.marqueeText || 'WELCOME TO LORSTREAM PRO STUDIO');
  const safeRoomId = escapeHtml(config.roomId || 'client1');
  const safeTheme = config.theme || 'clean-dark';

  return `<!DOCTYPE html>
<html lang="en" data-theme="${safeTheme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Outfit:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"></script>
  <style>
    :root, [data-theme="clean-dark"] {
      --bg:#0b0f17; --surface:#131a26; --elev:#1a2334; --border:#243148;
      --text:#f8fafc; --muted:#94a3b8; --accent:#e11d48; --ring:#38bdf8;
    }
    [data-theme="neon-glow"] {
      --bg:#070913; --surface:#0e1326; --elev:#151d38; --border:#253463;
      --text:#f8fafc; --muted:#9aa7d6; --accent:#ec4899; --ring:#06b6d4;
    }
    [data-theme="golden-vip"] {
      --bg:#0c0a07; --surface:#17130e; --elev:#221c14; --border:#443622;
      --text:#faf6ee; --muted:#baa98c; --accent:#d4af37; --ring:#f3d27a;
    }
    [data-theme="frosted-glass"] {
      --bg:#0f172a; --surface:rgba(30,41,59,0.68); --elev:rgba(51,65,85,0.62); --border:rgba(226,232,240,0.18);
      --text:#f8fafc; --muted:#cbd5e1; --accent:#38bdf8; --ring:#7dd3fc;
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Plus Jakarta Sans',system-ui,sans-serif; background:var(--bg); color:var(--text); min-height:100vh; }
    h1,h2,h3,.display { font-family:'Outfit',sans-serif; }
    .mono { font-family:'JetBrains Mono',monospace; font-variant-numeric:tabular-nums; }
    button { font-family:inherit; cursor:pointer; border:none; border-radius:8px; color:var(--text); transition:opacity .15s, transform .15s; }
    button:disabled { opacity:.45; cursor:not-allowed; }
    input,select,textarea { font-family:inherit; background:var(--elev); color:var(--text); border:1px solid var(--border); border-radius:8px; padding:7px 9px; width:100%; font-size:12px; }
    .hidden { display:none !important; }
    #entryGate { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:radial-gradient(circle at top, rgba(225,29,72,.16), transparent 48%), var(--bg); }
    .gate-card { width:100%; max-width:440px; background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:28px; display:flex; flex-direction:column; gap:14px; }
    .btn-primary { background:var(--accent); color:#fff; padding:9px 14px; font-weight:600; font-size:12px; }
    .btn-secondary { background:var(--elev); border:1px solid var(--border); padding:8px 12px; font-weight:600; font-size:12px; }
    .btn-google { background:#fff; color:#111827; padding:11px 16px; font-weight:600; font-size:14px; }
    #studioApp { display:flex; flex-direction:column; height:100vh; }
    header { height:48px; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:0 12px; background:var(--surface); border-bottom:1px solid var(--border); flex-shrink:0; }
    .main-grid { flex:1; display:grid; grid-template-columns:1fr 300px; min-height:0; position:relative; }
    @media (max-width:1024px) { .main-grid { grid-template-columns:1fr; height:auto; } #studioApp { height:auto; } }
    .drawer { position:fixed; top:48px; left:0; bottom:0; width:300px; z-index:40; background:var(--surface); border-right:1px solid var(--border); padding:12px; overflow-y:auto; display:flex; flex-direction:column; gap:12px; box-shadow:12px 0 36px rgba(0,0,0,.55); }
    .chat-col { background:var(--surface); border-left:1px solid var(--border); display:flex; flex-direction:column; min-height:0; }
    .stage-col { padding:8px; display:flex; flex-direction:column; gap:8px; overflow-y:auto; min-width:0; }
    .stage-wrap { position:relative; width:100%; aspect-ratio:16/9; background:#05070c; border:1px solid var(--border); border-radius:12px; overflow:hidden; display:flex; align-items:center; justify-content:center; padding:38px 12px 42px; }
    .stage-bg-video { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.65; }
    .stage-grid { position:relative; z-index:2; display:grid; gap:10px; grid-template-columns:repeat(2,1fr); grid-template-rows:repeat(2,1fr); }
    .cam-slot { position:relative; background:#0a0f1a; border:2px solid var(--border); border-radius:10px; overflow:hidden; display:flex; align-items:center; justify-content:center; flex-direction:column; min-height:100px; }
    .cam-slot.empty { border-style:dashed; color:var(--muted); font-size:12px; }
    .cam-slot.voice-glow { border-color:var(--ring); box-shadow:0 0 0 2px var(--ring), 0 0 24px rgba(56,189,248,.55); }
    .cam-slot video, .cam-slot iframe { width:100%; height:100%; object-fit:cover; border:none; }
    .cam-feed-wrap { width:100%; height:100%; display:flex; align-items:center; justify-content:center; flex-direction:column; }
    .cam-motion-slow-breathe { animation:camSlowBreathe 10s ease-in-out infinite; }
    @keyframes camSlowBreathe { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
    .cam-motion-gentle-float { animation:camGentleFloat 8s ease-in-out infinite; }
    @keyframes camGentleFloat { 0%,100%{transform:translateY(-5px)} 50%{transform:translateY(5px)} }
    .cam-motion-cinematic-pan { animation:camCinematicPan 12s ease-in-out infinite; }
    @keyframes camCinematicPan { 0%,100%{transform:translateX(-6px) scale(1.04)} 50%{transform:translateX(6px) scale(1.04)} }
    .cam-motion-heartbeat-groove { animation:camHeartbeat 4s ease-in-out infinite; }
    @keyframes camHeartbeat { 0%,100%{transform:scale(1)} 22%{transform:scale(1.035)} 42%{transform:scale(1.008)} 62%{transform:scale(1.028)} }
    .slot-label { position:absolute; left:8px; bottom:8px; background:rgba(0,0,0,.8); padding:4px 9px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer; }
    .backstage-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px; }
    .guest-card { background:var(--elev); border:1px solid var(--border); border-radius:10px; padding:10px; display:flex; flex-direction:column; gap:8px; }
    .chat-list { flex:1; overflow-y:auto; padding:10px; display:flex; flex-direction:column; gap:8px; scroll-behavior:smooth; }
    .chat-item { padding:9px 10px; border-radius:10px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.1); cursor:pointer; font-size:12px; transition:transform .2s, border-color .2s; animation:chatPop .32s ease; }
    .chat-item:hover { transform:translateX(4px); border-color:var(--ring); }
    .chat-item.pinned { border-color:var(--accent); box-shadow:0 0 16px rgba(225,29,72,.5); }
    @keyframes chatPop { from{opacity:0;transform:translateY(12px) scale(.97)} to{opacity:1;transform:translateY(0) scale(1)} }
    .marquee { position:absolute; left:0; right:0; bottom:0; z-index:10; height:34px; background:rgba(11,15,23,.88); border-top:1px solid var(--border); display:flex; align-items:center; justify-content:center; overflow:hidden; font-size:13px; font-weight:600; }
    .anim-marquee { white-space:nowrap; display:inline-block; animation:marq 20s linear infinite; }
    @keyframes marq { from{transform:translateX(100%)} to{transform:translateX(-100%)} }
    .anim-neon { animation:neonP 2s ease-in-out infinite; text-shadow:0 0 12px var(--ring); }
    @keyframes neonP { 0%,100%{opacity:.85} 50%{opacity:1;transform:scale(1.03)} }
    .row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .dock { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:10px; display:flex; flex-direction:column; gap:10px; }
    .pinned-banner { position:absolute; left:16px; bottom:44px; z-index:14; max-width:74%; display:flex; border-radius:10px; overflow:hidden; box-shadow:0 12px 32px rgba(0,0,0,.55); }
    .pinned-head { background:var(--accent); color:#fff; padding:4px 12px; font-size:12px; font-weight:700; display:flex; justify-content:space-between; gap:12px; }
    .pinned-msg { background:#fff; color:#0f172a; padding:8px 12px; font-size:14px; font-weight:600; }
    .fm-overlay { position:absolute; inset:0; z-index:20; pointer-events:none; display:flex; align-items:center; justify-content:center; padding:16px; background:radial-gradient(circle, rgba(250,204,21,.22), transparent 68%); }
    .fm-card { background:linear-gradient(90deg, rgba(4,120,87,.96), rgba(217,119,6,.96), rgba(162,28,175,.96)); border:2px solid #fde047; border-radius:16px; padding:16px 24px; text-align:center; box-shadow:0 0 36px rgba(250,204,21,.65); animation:chatPop .4s ease; }
  </style>
</head>
<body>
  <section id="entryGate">
    <div class="gate-card">
      <h1 class="display" style="font-size:24px">${safeTitle}</h1>
      <p style="font-size:12px;color:var(--muted)">Standalone Widescreen Broadcast Studio · Firebase &amp; Local Demo Ready</p>
      <button id="btnGoogleSignIn" class="btn-google">Sign in with Google</button>
      <select id="demoRoleSelect">
        <option value="master">Master Creator (${MASTER_CREATOR_EMAIL})</option>
        <option value="owner">Primary Studio Owner (Slot #0)</option>
        <option value="member">Trusted Member</option>
        <option value="viewer">Viewer</option>
      </select>
      <input id="gateRoomInput" value="${safeRoomId}" placeholder="Room slug (e.g. client1, client2)" />
      <button id="btnDemoLogin" class="btn-primary">Enter Isolated Room</button>
    </div>
  </section>

  <div id="studioApp" class="hidden">
    <header>
      <div class="row">
        <strong id="headerStudioName" class="display" style="font-size:16px">${safeTitle}</strong>
        <span id="headerRoomBadge" class="mono" style="font-size:11px;color:#7dd3fc;background:var(--elev);border:1px solid var(--border);padding:3px 7px;border-radius:6px">?room=${safeRoomId}</span>
        <button id="btnControls" class="btn-secondary">Controls</button>
      </div>
      <div class="row">
        <button id="btnConnectYt" class="btn-primary">Connect YouTube</button>
      </div>
    </header>

    <div class="main-grid">
      <aside id="producerDrawer" class="drawer hidden">
        <div class="row" style="justify-content:space-between">
          <strong class="display">Studio Controls</strong>
          <button id="btnCloseDrawer" class="btn-secondary">Close</button>
        </div>
        <input id="inputStudioName" value="${safeTitle}" placeholder="Studio Name" />
        <select id="selectTheme">
          <option value="clean-dark">Clean Dark</option>
          <option value="neon-glow">Neon Glow</option>
          <option value="golden-vip">Golden VIP</option>
          <option value="frosted-glass">Frosted Glass</option>
        </select>
        <div>
          <div style="font-size:11px;color:var(--muted);margin-bottom:4px">Custom Sound Effects (.mp3)</div>
          <input id="uploadSfx" type="file" accept="audio/*" multiple />
          <div id="sfxList" style="display:flex;flex-direction:column;gap:6px;margin-top:6px"></div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--muted);margin-bottom:4px">Cinematic Camera Movement</div>
          <button id="btnToggleCamMotion" class="btn-secondary" style="width:100%;display:flex;justify-content:space-between;align-items:center">
            <span>Camera Movement</span>
            <strong id="camMotionStatus" class="mono">OFF</strong>
          </button>
          <select id="selectCamMotion" class="hidden" style="margin-top:6px">
            <option value="slow-breathe">Slow Breathe / Zoom</option>
            <option value="gentle-float">Gentle Float</option>
            <option value="cinematic-pan">Cinematic Pan</option>
            <option value="heartbeat-groove">Heartbeat Groove</option>
          </select>
        </div>
        <div>
          <div style="font-size:11px;color:var(--muted);margin-bottom:4px">Multi-Slot Banner Manager</div>
          <input id="newBannerInput" placeholder="Banner text..." />
          <div class="row" style="margin-top:6px">
            <select id="newBannerAnim" style="flex:1">
              <option value="marquee">Smooth Scroll (Marquee)</option>
              <option value="neon">Neon Pulse Glow</option>
            </select>
            <button id="btnAddBanner" class="btn-primary">+ Add</button>
          </div>
          <div id="bannerList" style="display:flex;flex-direction:column;gap:6px;margin-top:8px"></div>
        </div>
      </aside>

      <main class="stage-col">
        <div class="stage-wrap">
          <div id="stageGrid" class="stage-grid" style="width:100%;height:100%"></div>
          <div id="fmOverlay" class="fm-overlay hidden">
            <div class="fm-card">
              <div id="fmSender" style="font-size:13px;font-weight:700;color:#fef08a;margin-bottom:4px"></div>
              <div class="display" style="font-size:22px;font-weight:800;color:#fff">WOW CONGRATS! THANK YOU SA PAKULAY PO!</div>
            </div>
          </div>
          <div id="pinnedBanner" class="pinned-banner hidden">
            <div style="flex:1">
              <div class="pinned-head">
                <span id="pinnedAuthor"></span>
                <button id="btnUnpin" style="background:rgba(0,0,0,.3);padding:1px 6px;font-size:11px">Hide</button>
              </div>
              <div class="pinned-msg" id="pinnedText"></div>
            </div>
          </div>
          <div id="marqueeBar" class="marquee"><span id="marqueeSpan" class="anim-marquee">${safeTicker}</span></div>
        </div>

        <div class="dock">
          <div class="row" style="justify-content:space-between">
            <div class="row">
              <button id="btnToggleCam" class="btn-primary">Cam ON/OFF</button>
              <button id="btnToggleMic" class="btn-secondary">Mic Live</button>
              <button id="btnShareScreen" class="btn-secondary" title="Choose a Chrome Tab, Application Window, or Entire Screen to preview backstage first">Share Screen</button>
            </div>
            <div class="row">
              <select id="layoutSelect" style="width:auto">
                <option value="grid">Equal Grid</option>
                <option value="side">Side Strip (Gilid)</option>
                <option value="center">Center Stage (Gitna)</option>
                <option value="top">Top Bar (Taas)</option>
              </select>
              <label style="font-size:11px;color:var(--muted)">Size <input id="camScaleRange" type="range" min="40" max="100" value="100" style="width:90px;vertical-align:middle" /></label>
            </div>
          </div>
          <div id="screenPreviewCard" class="hidden" style="padding:10px;border-radius:10px;background:rgba(14,165,233,.12);border:1px solid rgba(56,189,248,.45);display:flex;gap:12px;align-items:center;flex-wrap:wrap">
            <video id="screenPreviewVideo" autoplay playsinline muted style="width:190px;aspect-ratio:16/9;background:#000;border-radius:8px;object-fit:contain;border:1px solid var(--border)"></video>
            <div style="flex:1;min-width:200px;display:flex;flex-direction:column;gap:8px">
              <div style="font-size:12px;font-weight:700">Screen Share Backstage Preview <span id="screenStageBadge" style="font-size:10px;color:#fbbf24;margin-left:6px">PRIVATE PREVIEW</span></div>
              <div class="row">
                <button id="btnAddToScreen" class="btn-primary" style="background:#059669">Add to Screen</button>
                <button id="btnRemoveFromScreen" class="btn-secondary hidden">Remove from Screen</button>
                <button id="btnStopScreen" class="btn-secondary" style="border-color:#e11d48;color:#fda4af">Stop Sharing</button>
              </div>
            </div>
          </div>
          <div class="backstage-grid" id="backstageList"></div>
        </div>
      </main>

      <aside class="chat-col">
        <div style="padding:10px;border-bottom:1px solid var(--border);font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px">
          <span style="width:8px;height:8px;border-radius:50%;background:#34d399;display:inline-block"></span>
          <span>Public Live Chat</span>
        </div>
        <div id="chatList" class="chat-list"></div>
        <form id="chatForm" style="padding:10px;border-top:1px solid var(--border);display:flex;gap:6px">
          <input id="chatInput" placeholder="Write a live message..." />
          <button type="submit" class="btn-primary">Send</button>
        </form>
      </aside>
    </div>
  </div>

  <script>
    const urlRoomParam = new URLSearchParams(window.location.search).get('room');
    const cleanRoom = (r) => (r || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || '${safeRoomId}';
    const initialRoom = cleanRoom(urlRoomParam || '${safeRoomId}');
    document.getElementById('gateRoomInput').value = initialRoom;
    const state = {
      roomId: initialRoom,
      name: 'Your Channel Name',
      camOn: true,
      micMuted: false,
      scale: 100,
      screenStream: null,
      screenOnStage: false,
      camMotionEnabled: false,
      camMotionPreset: 'slow-breathe',
      banners: [{ id: 'b1', text: '${safeTicker}', anim: 'marquee', shown: true }],
      sfx: [],
      messages: [],
      pinnedId: ''
    };
    function renderStage() {
      const grid = document.getElementById('stageGrid');
      const activeSlots = [1]; // Only render active participants (zero empty placeholder boxes)
      grid.style.width = state.scale + '%';
      grid.style.height = state.scale + '%';
      if (state.screenOnStage) {
        grid.style.gridTemplateColumns = '3fr 1fr';
        grid.style.gridTemplateRows = '1fr';
      } else if (activeSlots.length <= 1) {
        grid.style.gridTemplateColumns = '1fr';
        grid.style.gridTemplateRows = '1fr';
      } else if (activeSlots.length === 2) {
        grid.style.gridTemplateColumns = 'repeat(2,1fr)';
        grid.style.gridTemplateRows = '1fr';
      } else {
        grid.style.gridTemplateColumns = 'repeat(2,1fr)';
        grid.style.gridTemplateRows = 'repeat(2,1fr)';
      }
      grid.innerHTML = '';
      if (state.screenOnStage) {
        const scr = document.createElement('div');
        scr.className = 'cam-slot';
        if (state.screenStream) {
          const v = document.createElement('video');
          v.autoplay = true; v.playsInline = true; v.muted = true;
          v.srcObject = state.screenStream;
          v.style.objectFit = 'contain';
          scr.appendChild(v);
        } else {
          scr.innerHTML = '<div style="font-weight:700;font-size:15px">Shared Screen Live</div>';
        }
        grid.appendChild(scr);
      }
      const camHost = state.screenOnStage ? document.createElement('div') : grid;
      if (state.screenOnStage) {
        camHost.style.cssText = 'display:flex;flex-direction:column;gap:8px;height:100%';
        grid.appendChild(camHost);
      }
      activeSlots.forEach((i) => {
        const box = document.createElement('div');
        const vdoId = 'lorstream_' + state.roomId + '_slot_' + i;
        const tileAnim = state.camMotionEnabled && state.camMotionPreset === 'gentle-float' ? ' cam-motion-gentle-float' : '';
        const feedAnim = state.camMotionEnabled && state.camMotionPreset !== 'gentle-float' ? ' cam-motion-' + state.camMotionPreset : '';
        box.className = 'cam-slot' + (!state.micMuted ? ' voice-glow' : '') + tileAnim;
        box.innerHTML = '<div class="cam-feed-wrap' + feedAnim + '"><div style="font-weight:700;font-size:15px">' + (state.camOn ? 'Camera Live' : 'Camera Off') + '</div><div class="mono" style="font-size:10px;color:var(--muted);margin-top:4px">' + vdoId + '</div></div>';
        const lbl = document.createElement('div');
        lbl.className = 'slot-label';
        lbl.textContent = state.name + ' ✎';
        lbl.onclick = () => {
          const next = prompt('Edit channel/display name:', state.name);
          if (next && next.trim()) { state.name = next.trim(); renderStage(); }
        };
        box.appendChild(lbl);
        if (state.screenOnStage) box.style.flex = '1';
        camHost.appendChild(box);
      });
    }
    function renderChat() {
      const list = document.getElementById('chatList');
      list.innerHTML = '';
      state.messages.forEach((m) => {
        const div = document.createElement('div');
        div.className = 'chat-item' + (state.pinnedId === m.id ? ' pinned' : '');
        div.innerHTML = (state.pinnedId === m.id ? '<div style="color:#fb7185;font-size:10px;font-weight:700;margin-bottom:3px">LIVE ON SCREEN</div>' : '') + '<strong>' + m.author + '</strong><div>' + m.text + '</div>';
        div.onclick = () => {
          state.pinnedId = state.pinnedId === m.id ? '' : m.id;
          document.getElementById('pinnedBanner').classList.toggle('hidden', !state.pinnedId);
          document.getElementById('pinnedAuthor').textContent = m.author;
          document.getElementById('pinnedText').textContent = m.text;
          renderChat();
        };
        list.appendChild(div);
      });
      list.scrollTop = list.scrollHeight;
    }
    function renderBanners() {
      const box = document.getElementById('bannerList');
      box.innerHTML = '';
      state.banners.forEach((b) => {
        const row = document.createElement('div');
        row.style.cssText = 'padding:6px;background:var(--elev);border:1px solid var(--border);border-radius:8px;font-size:11px;display:flex;flex-direction:column;gap:4px';
        row.innerHTML = '<div>' + b.text + '</div>';
        const btn = document.createElement('button');
        btn.className = b.shown ? 'btn-primary' : 'btn-secondary';
        btn.textContent = b.shown ? 'Hide from Screen' : 'Show on Screen';
        btn.onclick = () => {
          state.banners.forEach((x) => { x.shown = x.id === b.id ? !x.shown : false; });
          const active = state.banners.find((x) => x.shown);
          document.getElementById('marqueeBar').classList.toggle('hidden', !active);
          if (active) {
            const sp = document.getElementById('marqueeSpan');
            sp.textContent = active.text;
            sp.className = active.anim === 'neon' ? 'anim-neon' : 'anim-marquee';
          }
          renderBanners();
        };
        row.appendChild(btn);
        box.appendChild(row);
      });
    }
    document.getElementById('btnDemoLogin').onclick = () => {
      state.roomId = cleanRoom(document.getElementById('gateRoomInput').value);
      document.getElementById('headerRoomBadge').textContent = '?room=' + state.roomId;
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('room', state.roomId);
        window.history.replaceState(null, '', u.toString());
      } catch {}
      document.getElementById('entryGate').classList.add('hidden');
      document.getElementById('studioApp').classList.remove('hidden');
      renderStage(); renderChat(); renderBanners();
    };
    document.getElementById('btnGoogleSignIn').onclick = () => document.getElementById('btnDemoLogin').click();
    document.getElementById('btnControls').onclick = () => document.getElementById('producerDrawer').classList.toggle('hidden');
    document.getElementById('btnCloseDrawer').onclick = () => document.getElementById('producerDrawer').classList.add('hidden');
    document.getElementById('inputStudioName').oninput = (e) => { document.getElementById('headerStudioName').textContent = e.target.value; };
    document.getElementById('selectTheme').onchange = (e) => document.documentElement.setAttribute('data-theme', e.target.value);
    document.getElementById('btnToggleCam').onclick = () => { state.camOn = !state.camOn; renderStage(); };
    document.getElementById('btnToggleMic').onclick = () => { state.micMuted = !state.micMuted; renderStage(); };
    document.getElementById('camScaleRange').oninput = (e) => { state.scale = Number(e.target.value); renderStage(); };
    function updateScreenPreviewUI() {
      document.getElementById('btnAddToScreen').classList.toggle('hidden', state.screenOnStage);
      document.getElementById('btnRemoveFromScreen').classList.toggle('hidden', !state.screenOnStage);
      document.getElementById('screenStageBadge').textContent = state.screenOnStage ? 'LIVE ON STAGE' : 'PRIVATE PREVIEW';
      document.getElementById('screenStageBadge').style.color = state.screenOnStage ? '#34d399' : '#fbbf24';
    }
    document.getElementById('btnShareScreen').onclick = async () => {
      try {
        const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        if (state.screenStream) state.screenStream.getTracks().forEach((t) => t.stop());
        state.screenStream = s;
        state.screenOnStage = false;
        document.getElementById('screenPreviewVideo').srcObject = s;
        document.getElementById('screenPreviewCard').classList.remove('hidden');
        updateScreenPreviewUI();
        s.getVideoTracks()[0].addEventListener('ended', () => { document.getElementById('btnStopScreen').click(); });
      } catch {
        state.screenStream = null;
        state.screenOnStage = false;
        document.getElementById('screenPreviewCard').classList.remove('hidden');
        updateScreenPreviewUI();
      }
    };
    document.getElementById('btnAddToScreen').onclick = () => { state.screenOnStage = true; document.getElementById('layoutSelect').value = 'side'; updateScreenPreviewUI(); renderStage(); };
    document.getElementById('btnRemoveFromScreen').onclick = () => { state.screenOnStage = false; document.getElementById('layoutSelect').value = 'grid'; updateScreenPreviewUI(); renderStage(); };
    document.getElementById('btnStopScreen').onclick = () => {
      if (state.screenStream) state.screenStream.getTracks().forEach((t) => t.stop());
      state.screenStream = null;
      state.screenOnStage = false;
      document.getElementById('screenPreviewVideo').srcObject = null;
      document.getElementById('screenPreviewCard').classList.add('hidden');
      document.getElementById('layoutSelect').value = 'grid';
      renderStage();
    };
    document.getElementById('btnToggleCamMotion').onclick = () => {
      state.camMotionEnabled = !state.camMotionEnabled;
      document.getElementById('camMotionStatus').textContent = state.camMotionEnabled ? 'ON' : 'OFF';
      document.getElementById('selectCamMotion').classList.toggle('hidden', !state.camMotionEnabled);
      renderStage();
    };
    document.getElementById('selectCamMotion').onchange = (e) => {
      state.camMotionPreset = e.target.value;
      renderStage();
    };
    document.getElementById('btnAddBanner').onclick = () => {
      const inp = document.getElementById('newBannerInput');
      if (!inp.value.trim()) return;
      state.banners.push({ id: String(Date.now()), text: inp.value.trim(), anim: document.getElementById('newBannerAnim').value, shown: false });
      inp.value = ''; renderBanners();
    };
    document.getElementById('uploadSfx').onchange = (e) => {
      Array.from(e.target.files).forEach((f) => {
        const url = URL.createObjectURL(f);
        const btn = document.createElement('button');
        btn.className = 'btn-secondary';
        btn.textContent = f.name.replace(/\\.[^.]+$/, '');
        btn.onclick = () => new Audio(url).play();
        document.getElementById('sfxList').appendChild(btn);
      });
    };
    document.getElementById('btnUnpin').onclick = () => { state.pinnedId = ''; document.getElementById('pinnedBanner').classList.add('hidden'); renderChat(); };
    let fmTimer = null;
    function triggerStandaloneFlyingMoney(author, emoji) {
      document.getElementById('fmSender').textContent = '✨ ' + author + ' ' + (emoji || '💸');
      document.getElementById('fmOverlay').classList.remove('hidden');
      if (fmTimer) clearTimeout(fmTimer);
      fmTimer = setTimeout(() => {
        document.getElementById('fmOverlay').classList.add('hidden');
      }, 6000);
    }
    document.getElementById('chatForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById('chatInput');
      const txt = inp.value.trim();
      if (!txt) return;
      state.messages.push({ id: String(Date.now()), author: state.name, text: txt });
      const fmMatch = txt.match(/(💸|💵|💰|🤑)/u);
      if (fmMatch) triggerStandaloneFlyingMoney(state.name, fmMatch[1]);
      inp.value = ''; renderChat();
    };
  </script>
</body>
</html>`;
}

export function downloadStandaloneStudioHtml(config: StudioConfig): void {
  const html = buildStandaloneStudioHtml(config);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lorstream-pro-studio.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
