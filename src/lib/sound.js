// Short, locally synthesised cues. One context serves the whole game.
let context;

function tone(audio, frequency, duration, level, delay = 0, type = 'sine', end = frequency) {
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + .004);
  volume.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(volume);
  volume.connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

export function playCue(cue, index = 0) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ||= new Audio();
    if (context.state === 'suspended') context.resume().catch(() => {});
    if (cue === 'lantern') {
      // A hollow body, a short tap and a slightly detuned resonance.
      const pitch = .82 * ([128, 144, 120, 160, 136][index] ?? 128);
      for (const [delay, level] of [[0, 1], [.17, .29], [.34, .1]]) {
        tone(context, pitch * 1.45, .26, .17 * level, delay, 'sine', pitch * .78);
        tone(context, pitch * 2.24, .15, .068 * level, delay, 'sine', pitch * 1.81);
        tone(context, 660, .037, .033 * level, delay, 'triangle', 210);
      }
      tone(context, pitch * 1.65, .21, .048, .045, 'sine', pitch * 3.1);
    } else if (cue === 'daily') {
      // Descending chimes over a low, warm resonance and two quiet wood taps.
      for (const [note, delay] of [[659, 0], [494, .17], [392, .36], [294, .59]]) {
        tone(context, note, .78, .061, delay);
        tone(context, note * 2.01, .16, .012, delay);
      }
      tone(context, 147, 1.1, .045, .59);
      tone(context, 820, .034, .013, .73, 'triangle', 230);
      tone(context, 610, .048, .009, .92, 'triangle', 180);
    } else if (cue === 'start') {
      tone(context, 294, .14, .078, 0, 'triangle');
      tone(context, 440, .13, .067, .085, 'triangle');
      tone(context, 370, .15, .061, .17, 'triangle');
      tone(context, 587, .34, .074, .31, 'triangle');
    } else {
      tone(context, cue === 'correct' ? 587 : 196, .15, .025, 0, 'square');
      tone(context, cue === 'correct' ? 880 : 130, .15, .025, .1, 'square');
    }
  } catch { /* Audio is optional when unavailable or blocked by the browser. */ }
}
