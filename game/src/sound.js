// All of Lullock's sound, synthesized live with WebAudio — no audio files, nothing
// downloaded. A low two-note drone, a breath of filtered noise like night wind, and one
// soft pentatonic chime each time a piece comes home. Everything gets quieter as the
// scene dims; the breathing cue gets only the slowest swell of the drone.
import { CHIME_NOTES, VOLUME } from './config.js';
import { gainFor } from './dim.js';

export function createLullabySound() {
  let context = null;
  let master = null;
  let droneGain = null;
  let windGain = null;
  let breathGain = null;
  let muted = false;
  let dim = 0;

  function ensure() {
    if (context !== null) return true;
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (AudioContextClass === undefined) return false;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    // The drone: two low sines a fifth apart, breathing almost imperceptibly.
    droneGain = context.createGain();
    droneGain.gain.value = 0.5;
    droneGain.connect(master);
    const droneFilter = context.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 420;
    droneFilter.connect(droneGain);
    for (const frequency of [98, 147]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.connect(droneFilter);
      osc.start();
    }
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain);
    lfoGain.connect(droneGain.gain);
    lfo.start();

    // Night wind: looped noise through a low filter, barely there.
    const noiseLength = context.sampleRate * 2;
    const buffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 320;
    windGain = context.createGain();
    windGain.gain.value = 0.05;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    noise.start();

    // The breathing swell: a sine that rises and falls with each breath, very quiet.
    breathGain = context.createGain();
    breathGain.gain.value = 0;
    breathGain.connect(master);
    const breathOsc = context.createOscillator();
    breathOsc.type = 'sine';
    breathOsc.frequency.value = 196;
    breathOsc.connect(breathGain);
    breathOsc.start();

    return true;
  }

  function applyMaster() {
    if (context === null || master === null) return;
    const target = muted ? 0 : gainFor(dim);
    master.gain.setTargetAtTime(target, context.currentTime, 1.2);
  }

  return {
    /** Start the sound. Called from a user gesture, so the browser allows it. */
    begin() {
      if (!ensure()) return false;
      if (context.state === 'suspended') void context.resume();
      master.gain.setTargetAtTime(VOLUME.start, context.currentTime, 2);
      return true;
    },
    /** Follow the scene's dimming: quieter, smoothly, never a jump. */
    setDim(nextDim) {
      dim = nextDim;
      applyMaster();
    },
    /** One soft chime when a piece comes home; higher, a little brighter, each time. */
    chime(settledIndex) {
      if (context === null || master === null) return;
      const frequency = CHIME_NOTES[Math.min(settledIndex, CHIME_NOTES.length - 1)];
      const now = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      gain.connect(master);
      for (const [partial, level] of [[1, 1], [2, 0.35], [3, 0.12]]) {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency * partial;
        const partialGain = context.createGain();
        partialGain.gain.value = level;
        osc.connect(partialGain);
        partialGain.connect(gain);
        osc.start(now);
        osc.stop(now + 3.4);
      }
    },
    /** A low, warm note when a piece drifts back to its ring — not a failure, a sigh. */
    sigh() {
      if (context === null || master === null) return;
      const now = context.currentTime;
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 220;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 1.5);
    },
    /** Ease the breathing swell toward `level` over `seconds`. */
    breathSwell(level, seconds) {
      if (context === null || breathGain === null) return;
      breathGain.gain.setTargetAtTime(level, context.currentTime, Math.max(0.4, seconds / 2));
    },
    toggleMute() {
      muted = !muted;
      applyMaster();
      return muted;
    },
    isMuted() {
      return muted;
    },
    isReady() {
      return context !== null;
    },
  };
}
