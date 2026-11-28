// Live conversation with the voice engine over WebRTC (Pipecat SmallWebRTC).
// Her microphone streams to Mitra and Mitra's voice streams back, so she can
// just talk, pause, and even interrupt.
const Live = (() => {
  let pc = null;
  let mic = null;
  let audio = null;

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
    pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    mic.getAudioTracks().forEach((t) => pc.addTrack(t, mic));
    audio = new Audio();
    audio.autoplay = true;
    pc.ontrack = (e) => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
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
    pc = null;
    mic = null;
  }

  return { start, stop, active: () => Boolean(pc) || starting };
})();
