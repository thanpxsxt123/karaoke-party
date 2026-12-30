import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>คาราโอเกะ (TV Lite)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; background: #1B0308; color: #FFF4EF; font-family: sans-serif; overflow: hidden; }
  .wrap { position: relative; width: 100%; height: 100%; background: #6B0819; }
  .center { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); -webkit-transform: translate(-50%, -50%); text-align: center; width: 90%; max-width: 720px; }
  h1 { font-size: 48px; margin-bottom: 12px; color: #FFF4EF; }
  p { font-size: 22px; color: #FFD0C8; margin-bottom: 20px; line-height: 1.4; }
  .code-big { font-size: 84px; font-weight: bold; letter-spacing: 12px; color: #FFD45C; margin: 16px 0; }
  .row { margin: 20px 0; }
  input { font-size: 32px; padding: 14px 20px; border-radius: 12px; border: 0; width: 260px; text-align: center; text-transform: uppercase; letter-spacing: 6px; font-weight: bold; color: #35070F; background: #FFF7F3; vertical-align: middle; }
  button { font-size: 26px; padding: 16px 32px; border-radius: 99px; border: 0; background: #FFC93C; color: #35070F; font-weight: bold; cursor: pointer; vertical-align: middle; margin: 6px; }
  button.ghost { background: transparent; color: #FFF4EF; border: 2px solid #FFD0C8; }
  button:disabled { opacity: 0.6; }
  .err { color: #FFD45C; font-size: 20px; min-height: 28px; margin-top: 12px; }
  #stage { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: #000; display: none; }
  #player { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  #bar { position: absolute; left: 0; right: 0; top: 0; background: rgba(27, 3, 8, 0.78); padding: 10px 24px; font-size: 20px; pointer-events: none; display: none; }
  #bar b { color: #FFD45C; }
  #tapBtn { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); -webkit-transform: translate(-50%, -50%); z-index: 10; display: none; font-size: 32px; padding: 22px 44px; }
</style>
</head>
<body>
<div class="wrap">
  <div id="lobby" class="center">
    <h1>คาราโอเกะปาร์ตี้</h1>
    <p>สร้างห้องจากมือถือ แล้วนำรหัส 6 ตัวมากรอกด้านล่าง</p>
    <div class="row">
      <input id="codeInput" type="text" maxlength="6" placeholder="รหัสห้อง">
      <button id="joinBtn" type="button">เปิดจอทีวี</button>
    </div>
    <div class="row">
      <button id="createBtn" class="ghost" type="button">หรือสร้างห้องใหม่บนทีวี</button>
    </div>
    <div id="err" class="err"></div>
  </div>

  <div id="roomScreen" class="center" style="display:none;">
    <p id="roomSub">สแกน QR หรือกรอกรหัสบนมือถือ</p>
    <img id="roomQr" alt="QR Code" style="display:none;width:220px;height:220px;background:#fff;padding:12px;border-radius:16px;margin:12px auto;">
    <div id="roomCode" class="code-big">------</div>
    <p id="roomStatus">รอเจ้าของห้องเลือกเพลงจากมือถือ...</p>
    <button id="leaveBtn" class="ghost" type="button" style="font-size:18px;padding:10px 22px;margin-top:20px;">ออกจากห้อง</button>
  </div>

  <div id="stage">
    <div id="player"></div>
    <button id="tapBtn" type="button">แตะเพื่อเล่นเพลง</button>
    <div id="bar"><b id="barTitle"></b> <span id="barSinger"></span></div>
  </div>
</div>

<script>
(function () {
  var SB_URL = ${JSON.stringify(url)};
  var SB_KEY = ${JSON.stringify(key)};
  var STORE_KEY = 'karaoke-tv-lite-auth';
  var ROOM_KEY = 'karaoke-tv-lite-room';
  var CLAIM_KEY = 'karaoke-tv-lite-claim';

  var lobbyEl = document.getElementById('lobby');
  var roomEl = document.getElementById('roomScreen');
  var stageEl = document.getElementById('stage');
  var codeInput = document.getElementById('codeInput');
  var joinBtn = document.getElementById('joinBtn');
  var createBtn = document.getElementById('createBtn');
  var leaveBtn = document.getElementById('leaveBtn');
  var errEl = document.getElementById('err');
  var roomCodeEl = document.getElementById('roomCode');
  var roomQrEl = document.getElementById('roomQr');
  var lastQrCode = '';
  var roomSubEl = document.getElementById('roomSub');
  var roomStatusEl = document.getElementById('roomStatus');
  var barEl = document.getElementById('bar');
  var barTitleEl = document.getElementById('barTitle');
  var barSingerEl = document.getElementById('barSinger');
  var tapBtn = document.getElementById('tapBtn');

  var session = null;
  try { session = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) {}

  var roomId = null;
  try { roomId = localStorage.getItem(ROOM_KEY) || null; } catch (e) {}

  var claimToken = '';
  try { claimToken = localStorage.getItem(CLAIM_KEY) || ''; } catch (e) {}

  var pollTimer = null;
  var sceneTimer = null;
  var tickTimer = null;
  var lastSceneKey = '';
  var currentRoom = null;
  var ytPlayer = null;
  var ytReady = false;
  var pendingVideo = null;
  var activeSongId = null;
  var activeVideo = null;
  var lastRestarts = null;

  function setErr(msg) {
    errEl.innerHTML = msg || '';
  }

  function xhr(method, path, body, token, cb) {
    var req = new XMLHttpRequest();
    req.open(method, SB_URL + path, true);
    req.setRequestHeader('apikey', SB_KEY);
    req.setRequestHeader('Content-Type', 'application/json');
    if (token) req.setRequestHeader('Authorization', 'Bearer ' + token);
    req.onreadystatechange = function () {
      if (req.readyState !== 4) return;
      var data = null;
      try { data = req.responseText ? JSON.parse(req.responseText) : null; } catch (e) {}
      if (req.status >= 200 && req.status < 300) {
        cb(null, data);
      } else {
        cb(data || { message: 'HTTP ' + req.status });
      }
    };
    req.send(body ? JSON.stringify(body) : null);
  }

  function ensureAuth(cb) {
    if (session && session.access_token) {
      cb(null, session.access_token);
      return;
    }
    xhr('POST', '/auth/v1/signup', {}, null, function (err, data) {
      if (err || !data || !data.access_token) {
        cb(err || { message: 'เข้าสู่ระบบไม่สำเร็จ' });
        return;
      }
      session = { access_token: data.access_token, refresh_token: data.refresh_token };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(session)); } catch (e) {}
      cb(null, session.access_token);
    });
  }

  function refreshAuth(cb) {
    if (!session || !session.refresh_token) {
      session = null;
      try { localStorage.removeItem(STORE_KEY); } catch (e) {}
      ensureAuth(cb);
      return;
    }
    xhr('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token }, null, function (err, data) {
      if (err || !data || !data.access_token) {
        session = null;
        try { localStorage.removeItem(STORE_KEY); } catch (e) {}
        ensureAuth(cb);
        return;
      }
      session = { access_token: data.access_token, refresh_token: data.refresh_token };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(session)); } catch (e) {}
      cb(null, session.access_token);
    });
  }

  function rpc(fn, args, cb, retried) {
    ensureAuth(function (err, token) {
      if (err) { cb(err); return; }
      xhr('POST', '/rest/v1/rpc/' + fn, args || {}, token, function (rpcErr, data) {
        if (rpcErr && !retried && (rpcErr.code === 'PGRST301' || rpcErr.code === 'PGRST303' || rpcErr.message === 'JWT expired')) {
          refreshAuth(function (rErr) {
            if (rErr) { cb(rErr); return; }
            rpc(fn, args, cb, true);
          });
          return;
        }
        cb(rpcErr, data);
      });
    });
  }

  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) {
      initPlayer();
      return;
    }
    if (document.getElementById('yt-api-script')) return;
    var s = document.createElement('script');
    s.id = 'yt-api-script';
    s.src = 'https://www.youtube.com/iframe_api';
    document.body.appendChild(s);
  }

  window.onYouTubeIframeAPIReady = function () {
    initPlayer();
  };

  function initPlayer() {
    if (ytPlayer || !window.YT || !window.YT.Player) return;
    ytPlayer = new window.YT.Player('player', {
      width: '100%',
      height: '100%',
      playerVars: { autoplay: 1, controls: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onReady: function () {
          ytReady = true;
          if (pendingVideo) {
            playVideoNow(pendingVideo.video, pendingVideo.pos, pendingVideo.paused);
            pendingVideo = null;
          }
        },
        onStateChange: function (e) {
          if (e.data === 1) {
            tapBtn.style.display = 'none';
            sendTick();
          } else if (e.data === 0) {
            onVideoEnded();
          }
        },
        onError: function () {
          if (currentRoom && currentRoom.scene === 'sing' && currentRoom.current) {
            setTimeout(onVideoEnded, 3000);
          }
        }
      }
    });
  }

  function playVideoNow(video, pos, paused) {
    if (!ytReady || !ytPlayer) {
      pendingVideo = { video: video, pos: pos, paused: paused };
      loadYouTubeAPI();
      return;
    }
    if (paused) {
      ytPlayer.cueVideoById({ videoId: video, startSeconds: pos || 0 });
    } else {
      ytPlayer.loadVideoById({ videoId: video, startSeconds: pos || 0 });
      setTimeout(function () {
        try {
          if (ytPlayer && ytPlayer.getPlayerState && ytPlayer.getPlayerState() !== 1 && currentRoom && currentRoom.scene === 'sing' && !currentRoom.paused) {
            tapBtn.style.display = 'inline-block';
          }
        } catch (e) {}
      }, 2500);
    }
  }

  function stopVideoNow() {
    pendingVideo = null;
    if (ytReady && ytPlayer && ytPlayer.stopVideo) {
      try { ytPlayer.stopVideo(); } catch (e) {}
    }
  }

  tapBtn.onclick = function () {
    tapBtn.style.display = 'none';
    if (ytPlayer && ytPlayer.playVideo) {
      try { ytPlayer.playVideo(); } catch (e) {}
    }
  };

  function sendTick() {
    if (!roomId || !ytReady || !ytPlayer || !currentRoom) return;
    var pos = 0, dur = 0;
    try {
      pos = ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0;
      dur = ytPlayer.getDuration ? ytPlayer.getDuration() : 0;
    } catch (e) {}
    rpc('tick', {
      p_room: roomId,
      p_song: currentRoom.scene === 'sing' && currentRoom.current ? currentRoom.current.id : null,
      p_pos: pos || 0,
      p_dur: dur || 0
    }, function () {});
  }

  function onVideoEnded() {
    if (!currentRoom || currentRoom.scene !== 'sing' || !currentRoom.current) return;
    var sid = currentRoom.current.id;
    if (currentRoom.listen) {
      rpc('next_song', { p_room: roomId, p_after: sid }, function () { fetchState(); });
    } else {
      rpc('set_scene', { p_room: roomId, p_song: sid, p_scene: 'score' }, function () { fetchState(); });
    }
  }

  function clearSceneTimer() {
    if (sceneTimer) { clearTimeout(sceneTimer); sceneTimer = null; }
  }

  function showLobby() {
    clearSceneTimer();
    stopVideoNow();
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    roomId = null;
    currentRoom = null;
    activeSongId = null;
    activeVideo = null;
    lastSceneKey = '';
    lastQrCode = '';
    claimToken = '';
    roomQrEl.style.display = 'none';
    try { localStorage.removeItem(ROOM_KEY); localStorage.removeItem(CLAIM_KEY); } catch (e) {}
    stageEl.style.display = 'none';
    roomEl.style.display = 'none';
    lobbyEl.style.display = 'block';
  }

  function renderRoom(r) {
    currentRoom = r;
    if (!r || r.scene === 'closed') {
      showLobby();
      return;
    }

    lobbyEl.style.display = 'none';

    if (r.scene === 'sing' && r.current) {
      roomEl.style.display = 'none';
      stageEl.style.display = 'block';
      barEl.style.display = 'block';
      barTitleEl.innerHTML = r.current.title || '';
      barSingerEl.innerHTML = r.current.names && r.current.names.length ? ' · ' + r.current.names.join(' กับ ') : '';

      if (activeSongId !== r.current.id || activeVideo !== r.current.video) {
        activeSongId = r.current.id;
        activeVideo = r.current.video;
        lastRestarts = r.restarts;
        playVideoNow(r.current.video, r.pos > 3 ? r.pos : 0, r.paused);
      } else {
        if (lastRestarts !== null && r.restarts !== lastRestarts) {
          lastRestarts = r.restarts;
          if (ytReady && ytPlayer && ytPlayer.seekTo) {
            try { ytPlayer.seekTo(r.pos || 0, true); } catch (e) {}
          }
        }
        if (ytReady && ytPlayer) {
          try {
            if (r.paused && ytPlayer.pauseVideo) ytPlayer.pauseVideo();
            else if (!r.paused && ytPlayer.playVideo) ytPlayer.playVideo();
          } catch (e) {}
        }
      }
      return;
    }

    stageEl.style.display = 'none';
    barEl.style.display = 'none';
    roomEl.style.display = 'block';
    if (activeSongId !== null) {
      activeSongId = null;
      activeVideo = null;
      stopVideoNow();
    }

    if (r.scene !== 'claim' && claimToken) {
      claimToken = '';
      try { localStorage.removeItem(CLAIM_KEY); } catch (e) {}
    }
    var origin = location.protocol + '//' + location.host;
    var qrText = (r.scene === 'claim' && claimToken)
      ? (origin + '/claim#' + claimToken)
      : (r.code ? (origin + '/r/' + r.code) : '');
    var qrKey = r.scene + ':' + qrText;
    roomCodeEl.innerHTML = r.code || '------';
    if (qrText && qrKey !== lastQrCode) {
      lastQrCode = qrKey;
      roomQrEl.src = '/api/qr?text=' + encodeURIComponent(qrText);
      roomQrEl.style.display = 'block';
    }
    if (r.scene === 'claim') {
      roomSubEl.innerHTML = 'สแกน QR นี้เพื่อเป็นเจ้าของห้อง (คนแรก)';
      roomStatusEl.innerHTML = 'เมื่อเจ้าของห้องสแกนแล้ว เพื่อนๆ จะสแกน QR ถัดไปเข้าห้องได้';
    } else if (r.scene === 'next' && r.current) {
      roomSubEl.innerHTML = 'เพลงถัดไป';
      roomStatusEl.innerHTML = '<b>' + (r.current.title || '') + '</b><br>' + (r.current.names ? r.current.names.join(' กับ ') : '');
    } else if (r.scene === 'score') {
      roomSubEl.innerHTML = 'จบเพลงแล้ว';
      roomStatusEl.innerHTML = 'เพื่อนๆ กำลังให้คะแนนบนมือถือ...';
    } else {
      roomSubEl.innerHTML = 'รหัสเข้าห้อง (กรอกบนมือถือ)';
      roomStatusEl.innerHTML = r.queue && r.queue.length
        ? 'มีเพลงในคิว ' + r.queue.length + ' เพลง · กดเริ่มร้องจากมือถือได้เลย'
        : 'รอจองเพลงจากมือถือ...';
    }

    var sceneKey = r.scene + ':' + (r.current ? r.current.id : '') + ':' + (r.started ? '1' : '0') + ':' + (r.queue ? r.queue.length : 0);
    if (sceneKey !== lastSceneKey) {
      lastSceneKey = sceneKey;
      clearSceneTimer();
      var sid = r.current ? r.current.id : null;
      if (r.scene === 'next' && sid) {
        sceneTimer = setTimeout(function () {
          rpc('set_scene', { p_room: roomId, p_song: sid, p_scene: 'sing' }, function () { fetchState(); });
        }, r.listen ? 100 : 1500);
      } else if (r.scene === 'score') {
        sceneTimer = setTimeout(function () {
          rpc('next_song', { p_room: roomId, p_after: sid }, function () { fetchState(); });
        }, r.listen ? 100 : 3000);
      } else if (r.scene === 'lobby' && r.started && r.queue && r.queue.length) {
        sceneTimer = setTimeout(function () {
          rpc('next_song', { p_room: roomId, p_after: null }, function () { fetchState(); });
        }, r.listen ? 300 : 1000);
      }
    }
  }

  function fetchState() {
    if (!roomId) return;
    rpc('room_state', { p_room: roomId }, function (err, r) {
      if (err) {
        if (err.code === 'NOT_IN_ROOM') showLobby();
        return;
      }
      renderRoom(r);
    });
  }

  function enterRoom(id) {
    roomId = id;
    try { localStorage.setItem(ROOM_KEY, id); } catch (e) {}
    loadYouTubeAPI();
    fetchState();
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(fetchState, 1200);
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(sendTick, 15000);
  }

  joinBtn.onclick = function () {
    var code = (codeInput.value || '').replace(/\\s+/g, '').toUpperCase();
    if (code.length < 4) {
      setErr('กรุณากรอกรหัสห้องให้ครบ');
      return;
    }
    setErr('');
    joinBtn.disabled = true;
    rpc('attach_tv', { p_code: code }, function (err, id) {
      joinBtn.disabled = false;
      if (err || !id) {
        setErr((err && err.message) || 'ไม่พบห้องนี้');
        return;
      }
      enterRoom(id);
    });
  };

  createBtn.onclick = function () {
    setErr('');
    createBtn.disabled = true;
    rpc('create_room', { p_key: null }, function (err, res) {
      createBtn.disabled = false;
      if (err || !res || !res.id) {
        setErr((err && err.message) || 'สร้างห้องไม่สำเร็จ');
        return;
      }
      claimToken = res.claim || '';
      try { if (claimToken) localStorage.setItem(CLAIM_KEY, claimToken); } catch (e) {}
      enterRoom(res.id);
    });
  };

  leaveBtn.onclick = showLobby;

  if (roomId) {
    enterRoom(roomId);
  }
})();
</script>
</body>
</html>`

  return new NextResponse(html, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
}
