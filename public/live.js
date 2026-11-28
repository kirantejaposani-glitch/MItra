// Live conversation with the voice engine over WebRTC (Pipecat SmallWebRTC).
// Her microphone streams to Mitra and Mitra's voice streams back, so she can
// just talk, pause, and even interrupt.
const Live = (() => {
  let pc = null;
  let mic = null;
  let audio = null;
  let ctx = null;
  const meters = { her: null, mitra: null };

  // How loud a stream is right now, 0..1 (drives the orb).
  function meter(stream) {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    return () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i += 1) sum += ((buf[i] - 128) / 128) ** 2;
      return Math.min(1, Math.sqrt(sum / buf.length) * 4);
    };
  }

  function levels() {
    return { her: meters.her ? meters.her() : 0, mitra: meters.mitra ? meters.mitra() : 0 };
  }

  function waitForIce(conn) {
    if (conn.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => { if (conn.iceGatheringState === 'complete') resolve(); };
      conn.addEventListener('icegatheringstatechange', done);
      setTimeout(resolve, 2500); // good enough on a local network
    });
  }

  let starting = false;

  async function start(onState) {
    // Saying "Mitra" can be heard twice in a row: never open two conversations.
    if (pc || starting) return;
    starting = true;
    try { await open(onState); } finally { starting = false; }
  }

  async function open(onState) {
    onState('connecting');
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    try {
      ctx = new AudioContext();
      meters.her = meter(mic);
    } catch (err) { ctx = null; }
    pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    mic.getAudioTracks().forEach((t) => pc.addTrack(t, mic));
    audio = new Audio();
    audio.autoplay = true;
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0];
      audio.play().catch(() => {});
      if (ctx) { try { meters.mitra = meter(e.streams[0]); } catch (err) { meters.mitra = null; } }
    };
    pc.onconnectionstatechange = () => {
      if (!pc) return;
      if (pc.connectionState === 'connected') onState('live');
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { stop(); onState('ended'); }
    };
    await pc.setLocalDescription(await pc.createOffer());
    await waitForIce(pc);
    const res = await fetch('/voice/offer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sdp: pc.localDescription.sdp, type: pc.localDescription.type })
    });
    if (!res.ok) { stop(); throw new Error('Live voice engine is not running'); }
    const answer = await res.json();
    await pc.setRemoteDescription({ sdp: answer.sdp, type: answer.type });
  }

  function stop() {
    if (mic) mic.getTracks().forEach((t) => t.stop());
    if (pc) pc.close();
    if (audio) { audio.srcObject = null; }
    if (ctx) ctx.close().catch(() => {});
    ctx = null;
    meters.her = null;
    meters.mitra = null;
    pc = null;
    mic = null;
  }

  return { start, stop, levels, active: () => Boolean(pc) || starting };
})();
