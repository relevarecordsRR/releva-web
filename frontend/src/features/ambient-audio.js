export function initAmbientAudio() {
  const soundButton = document.getElementById('soundToggle');
  if (!soundButton) return;

  let audioContext;
  let drone;
  let gainNode;
  let lfo;
  let playing = false;

  soundButton.addEventListener('click', async () => {
    if (!audioContext) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      audioContext = new AudioContext();
      drone = audioContext.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 82;

      const filter = audioContext.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;

      gainNode = audioContext.createGain();
      gainNode.gain.value = 0;
      lfo = audioContext.createOscillator();
      lfo.frequency.value = 0.08;

      const lfoGain = audioContext.createGain();
      lfoGain.gain.value = 40;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      drone.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(audioContext.destination);
      drone.start();
      lfo.start();
    }

    if (audioContext.state === 'suspended') await audioContext.resume();
    playing = !playing;
    gainNode.gain.cancelScheduledValues(audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(playing ? 0.05 : 0, audioContext.currentTime + 0.6);
    soundButton.textContent = playing ? 'audio ●' : 'audio';
    soundButton.setAttribute('aria-pressed', String(playing));
    soundButton.setAttribute('aria-label', playing ? 'Desactivar audio ambiental' : 'Activar audio ambiental');
  });
}
