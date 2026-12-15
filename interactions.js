// Peak envelope of each 900-sample window from the two demo WAVs.
const peaks = [[13,14,13,13,20,15,36,33,15,18,32,36,37,36,13,32,37,34,31,26,27,27,28,13,24,17,14,13,13,13,13,14,13,13,13,13,13,13,23,36,29,29,15,34,29,23,24,30,28,13,26,18,33,23,46,48,28,24,16,15,17,15,17,14,18,17,16,15,18,68,66,78,86,79,61,22,87,93,54,80,27,73,54,49,45,36,15,19,16,16,16,16,16,17,16,15,22,67,68,83,79,61,86,80,77,100,62,35,31,42,40,23,38,18,18,16,14,13,13,13,14,13,13,14,14,13,27,54,43,25,58,50,36,27,42,42,39,31,39,37,22,34,30,14,13,14,13,14,14,14,14,14,14,15,39,22,45,45,52,52],[4,4,4,4,23,7,33,36,8,10,31,38,40,38,7,31,35,40,24,21,21,22,25,7,29,18,7,4,4,4,4,4,4,6,5,4,4,7,18,39,36,26,10,34,24,19,17,30,25,7,23,17,25,27,51,42,29,7,6,6,7,10,6,7,8,7,6,7,7,70,64,69,62,59,52,14,86,66,47,79,21,73,46,43,41,31,6,7,5,9,6,6,5,6,6,7,15,72,61,74,58,48,88,67,68,76,51,34,28,39,34,24,37,15,14,11,5,4,5,4,4,4,4,5,5,4,33,56,45,22,63,46,38,27,43,42,40,26,38,40,23,29,19,7,5,4,4,4,4,4,5,5,5,4,39,18,47,54,50,58]];

function choices(group, change) {
  const buttons = [...group.querySelectorAll('button')];
  function select(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    change(index);
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  group.hidden = false;
  return select;
}

const film = document.querySelector('.showcase video');
const photo = document.querySelector('.showcase img');
const selectMedia = choices(document.querySelector('.switches'), index => {
  if (index === 1) film.pause();
  film.hidden = index === 1;
  photo.hidden = index === 0;
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#water-leak-intro') selectMedia(0);
});

const summaries = [
  'Pipelining saved 48 cycles per matrix.',
  'Partitioning halved the unrolled design’s LUT estimate.',
  'Both unrolled versions used three DSP blocks.'
];
const bars = [...document.querySelectorAll('.bars li')];
choices(document.querySelector('.fpga-chart .modes'), index => {
  const values = bars.map(bar => Number(bar.dataset.values.split(' ')[index]));
  bars.forEach((bar, i) => {
    bar.querySelector('i').style.setProperty('--size', (100 * values[i] / Math.max(...values)) + '%');
    bar.querySelector('b').textContent = values[i];
  });
  document.querySelector('.chart-note').textContent = summaries[index];
});

function setUpPlayer() {
  const player = document.querySelector('.player');
  const links = document.querySelector('.audio-links');
  const canvas = player.querySelector('canvas');
  const pen = canvas.getContext('2d');
  const seek = player.querySelector('input');
  const clock = player.querySelector('.time');
  const play = player.querySelector('.play');
  if (!window.AudioContext || !pen) return;

  let context, buffers, sources = [], gains = [];
  let offset = 0, start = 0, version = 0, frame = 0;
  const duration = Number(seek.max);
  const position = () => sources.length ? Math.min(duration, context.currentTime - start) : offset;

  function draw() {
    const t = position();
    seek.value = t;
    seek.setAttribute('aria-valuetext', t.toFixed(1) + ' seconds');
    clock.textContent = '0:' + String(Math.floor(t)).padStart(2, '0');
    const w = canvas.width, h = canvas.height;
    const edge = w * t / duration;
    const step = w / peaks[version].length;
    pen.clearRect(0, 0, w, h);
    peaks[version].forEach((value, i) => {
      const height = Math.max(3, h * Math.sqrt(value / 100));
      pen.fillStyle = i * step <= edge ? '#fff7ee' : '#ff9365';
      pen.fillRect(i * step, (h - height) / 2, step * .67, height);
    });
    pen.fillStyle = 'white';
    pen.fillRect(Math.min(w - 3, edge), 0, 3, h);
  }

  function resize() {
    canvas.width = canvas.clientWidth * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
    draw();
  }

  function paintButton(playing) {
    play.setAttribute('aria-label', playing ? 'Pause audio' : 'Play audio');
    play.querySelector('path').setAttribute('d', playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4L20 12 7 20Z');
  }

  function pause() {
    offset = position();
    cancelAnimationFrame(frame);
    sources.forEach(source => {
      source.onended = null;
      source.stop();
      source.disconnect();
    });
    sources = [];
    paintButton(false);
    draw();
  }

  function tick() {
    draw();
    if (sources.length) frame = requestAnimationFrame(tick);
  }

  function begin() {
    if (offset >= duration) offset = 0;
    film.pause();
    const now = context.currentTime;
    start = now - offset;
    sources = buffers.map((buffer, i) => {
      const node = context.createBufferSource();
      node.buffer = buffer;
      node.connect(gains[i]);
      node.start(now, offset);
      return node;
    });
    sources[0].onended = () => {
      pause();
      offset = 0;
      draw();
    };
    paintButton(true);
    tick();
  }

  async function initialise() {
    context = new AudioContext();
    await context.resume();
    buffers = await Promise.all([...links.querySelectorAll('a')].map(async link => {
      const response = await fetch(link.href);
      if (!response.ok) throw Error('Audio file unavailable');
      return context.decodeAudioData(await response.arrayBuffer());
    }));
    // Attenuate only the louder track, using the whole recording as in VoicePrep.
    const rms = buffers.map(buffer => {
      const data = buffer.getChannelData(0);
      return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
    });
    gains = rms.map((level, i) => {
      const mix = context.createGain();
      const trim = context.createGain();
      mix.gain.value = Number(i === version);
      trim.gain.value = Math.min(...rms) / level;
      mix.connect(trim).connect(context.destination);
      return mix;
    });
  }

  choices(player.querySelector('.modes'), index => {
    version = index;
    gains.forEach((node, i) => {
      const now = context.currentTime;
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(node.gain.value, now);
      node.gain.linearRampToValueAtTime(Number(i === version), now + .012);
    });
    draw();
  });

  play.addEventListener('click', async () => {
    if (sources.length) return pause();
    play.disabled = true;
    try {
      if (!buffers) await initialise();
      else await context.resume();
      begin();
    } catch {
      player.hidden = true;
      links.hidden = false;
      links.prepend('Listen to the files directly. ');
    } finally {
      play.disabled = false;
    }
  });
  seek.addEventListener('input', () => {
    const at = Number(seek.value);
    const resume = sources.length > 0;
    pause();
    offset = at;
    if (resume && at < duration) begin();
    else draw();
  });
  film.addEventListener('play', pause);
  window.addEventListener('pagehide', pause);
  links.hidden = true;
  player.hidden = false;
  new ResizeObserver(resize).observe(canvas);
}
setUpPlayer();
