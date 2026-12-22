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
      if (player.closest("dialog[open]")) begin();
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
  document.addEventListener('stopmedia', pause);
  links.hidden = true;
  player.hidden = false;
  new ResizeObserver(resize).observe(canvas);
}
setUpPlayer();

// The board example uses the same unsigned input matrices as the Nexys A7 ROM.
function matrixDemo() {
  const lab = document.querySelector('.math');
  const [a, b, c] = lab.querySelectorAll('.matrices div');
  const row = i => Math.floor(i / 3);
  const column = i => i % 3;
  const A = Array.from({length: 9}, (_, i) => i + 1);
  const B = [...A].reverse();
  function terms(i) {
    return [0, 1, 2].map(k => [A[3 * row(i) + k], B[3 * k + column(i)]]);
  }
  function draw(grid, values, clickable = false) {
    values.forEach((value, i) => {
      const cell = document.createElement(clickable ? 'button' : 'span');
      cell.textContent = value;
      if (clickable) cell.setAttribute('aria-label', 'Row ' + (row(i) + 1) + ', column ' + (column(i) + 1) + ', ' + value);
      grid.appendChild(cell);
    });
  }
  draw(a, A);
  draw(b, B);
  const result = A.map((_, i) => terms(i).reduce((sum, [x,y]) => sum + x*y, 0));
  draw(c, result, true);
  const select = choices(c, index => {
    [...a.children].forEach((el,i) => el.classList.toggle('active', row(i) === row(index)));
    [...b.children].forEach((el,i) => el.classList.toggle('active', column(i) === column(index)));
    lab.querySelector('output').textContent = terms(index).map(pair => pair.join(' × ')).join(' + ') + ' = ' + result[index];
  });
  select(0);
  lab.hidden = false;
}

// Trace the recovered test fixture. These are the nine instructions of the
// restored datapath, with signed 4-bit immediates and 16-bit wrapping.
function cpuDemo() {
  const cpu = document.querySelector('.cpu');
  const seek = cpu.querySelector('input');
  const program = ['4305','4402','7B34','C300','C404','4604','8760','8800','0978','7A01','7A10','35A9','5A57','1BA7','CB85'];
  const reg = new Int16Array(16);
  const memory = new DataView(new ArrayBuffer(256));
  const fmt = n => n.toString(16).toUpperCase().padStart(4, '0');
  const trace = [];
  function save(message, changedIndex) {
    trace.push({message, changedIndex, registers: [...reg], words: [0,4,10].map(i => memory.getInt16(i, true))});
  }
  save('Reset · All registers and memory start at zero.', -1);
  program.forEach((code, i) => {
    const [op, d, s, t] = [...code].map(x => parseInt(x, 16));
    const x = reg[s], y = reg[t], imm = t < 8 ? t : t - 16;
    const addr = (x + imm) & 65535;
    const pc = 'PC ' + fmt(i * 2) + ' · ' + code + ' · ';
    if (op === 12) {
      memory.setInt16(addr, reg[d], true);
      save(pc + 'Stored ' + reg[d] + ' from R' + d + ' at address ' + addr, -1);
      return;
    }
    let operation;
    switch (op) {
      case 0: reg[d] = x+y; operation = x + ' + ' + y; break;
      case 1: reg[d] = x-y; operation = x + ' − ' + y; break;
      case 2: reg[d] = x&y; operation = x + ' AND ' + y; break;
      case 3: reg[d] = x|y; operation = x + ' OR ' + y; break;
      case 4: reg[d] = x+imm; operation = x + ' + ' + imm; break;
      case 5: reg[d] = x-imm; operation = x + ' − ' + imm; break;
      case 7: reg[d] = Number(x<y); operation = x + ' < ' + y; break;
      case 8: reg[d] = memory.getInt16(addr,true); operation = 'Load from address ' + addr; break;
      default: throw Error('Unsupported instruction in test fixture');
    }
    reg[0] = 0;
    save(pc + operation + ' → R' + d + ' = ' + reg[d], d);
  });
  function render(n) {
    const step = Math.max(0, Math.min(program.length, n));
    const state = trace[step];
    seek.value = step;
    cpu.querySelector('.count').textContent = step + ' / ' + program.length;
    cpu.querySelector('.operation').textContent = state.message;
    cpu.querySelector('.registers').replaceChildren(...state.registers.map((value,i) => {
      const box = document.createElement('span');
      const name = document.createElement('small');
      name.textContent = 'R' + i;
      box.append(name,String(value));
      if (i === state.changedIndex) box.className = 'changed';
      return box;
    }));
    cpu.querySelector('.memory').textContent = 'RAM  [0] ' + state.words[0] + '  ·  [4] ' + state.words[1] + '  ·  [10] ' + state.words[2] + '   ·   Next PC ' + fmt(step * 2);
    cpu.querySelector('[data-step="-1"]').disabled = !step;
    cpu.querySelector('[data-step="1"]').disabled = step === program.length;
  }
  cpu.querySelectorAll('button').forEach(button => {
    button.onclick = () => render(+button.dataset.step ? +seek.value + +button.dataset.step : 0);
  });
  seek.oninput = () => render(+seek.value);
  render(0);
  cpu.hidden = false;
}

function catalogue() {
  const list = document.querySelector('#projects');
  const projects = [...list.querySelectorAll('.project')];
  const reader = document.querySelector('#reader');
  const content = reader.querySelector('.reader-content');
  const close = reader.querySelector('.close');
  const next = reader.querySelector('.next');
  const more = document.querySelector('.more');
  const filters = document.querySelector('.filters');
  const status = document.querySelector('#filter-status');
  const tour = document.querySelector('#board').content.firstElementChild;
  const nav = document.querySelector('#nav');
  const menu = document.querySelector('#menu');
  const inspect = document.querySelector('.inspect');
  let current, opener, returnURL, selection = 'featured';
  function toggleNav(show) {
    menu.setAttribute('aria-expanded', String(show));
    nav.classList.toggle('open', show);
  }
  menu.hidden = false;
  menu.onclick = () => toggleNav(!nav.classList.contains('open'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleNav(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { toggleNav(false); menu.focus(); }
  });
  if (typeof reader.showModal !== 'function') return;
  const buttons = [...filters.querySelectorAll('button')];
  const choose = choices(filters, i => {
    selection = buttons[i].dataset.filter;
    list.dataset.layout = selection;
    projects.forEach((p, j) => p.hidden = !(selection === 'all' || (selection === 'featured' ? j < 7 : p.dataset.kind === selection)));
    more.hidden = selection === 'all';
    status.textContent = projects.filter(p => !p.hidden).length + ' projects visible.';
    document.querySelector('#work-title').innerHTML = selection === 'featured' ? 'Selected <em>work</em>' : 'Project <em>index</em>';
  });
  choose(0);
  more.firstChild.textContent = 'Browse all ' + projects.length + ' projects ';
  more.onclick = () => {
    choose(buttons.length-1);
    buttons.at(-1).focus({preventScroll:true});
    document.querySelector('#work').scrollIntoView();
  };
  document.body.classList.add('enhanced');
  inspect.hidden = false;
  document.querySelector(".board-art").addEventListener("click", () => open("board", inspect));
  choices(tour.querySelector('.markers'), i => {
    tour.querySelectorAll('section').forEach((panel,k) => panel.hidden = i !== k);
  });

  function putBack() {
    film.pause();
    document.dispatchEvent(new Event('stopmedia'));
    if (current && current !== tour) current.append(content.firstElementChild);
    else content.replaceChildren();
    current = null;
  }
  function dismiss() {
    if (!reader.open) return;
    putBack();
    reader.close();
    if (opener && opener.isConnected && !opener.closest('[hidden]')) opener.focus({preventScroll:true});
  }
  function display(key) {
    const board = key === 'board';
    const intro = key === 'water-leak-intro';
    const item = board ? tour : projects.find(p => p.id === (intro ? 'water-leak' : key));
    if (!item) { dismiss(); return; }
    if (current) putBack();
    current = item;
    reader.querySelector('.reader-bar span').textContent = board ? 'Board explorer' : item.querySelector('.category').textContent;
    close.setAttribute('aria-label', board ? 'Close board explorer' : 'Close project');
    content.replaceChildren(board ? tour : item.querySelector('.case'));
    next.hidden = board;
    if (!board) {
      const matches = projects.filter(p => !p.hidden);
      const order = matches.includes(item) ? matches : projects;
      const sibling = order[(order.indexOf(item)+1)%order.length];
      next.textContent = 'Next · ' + sibling.querySelector('h3').textContent + '  →';
      next.onclick = () => open(sibling.id);
    }
    if (!reader.open) reader.showModal();
    close.focus({preventScroll:true});
    reader.scrollTop = 0;
    if (intro) {
      selectMedia(0);
      reader.scrollTop = Math.max(0, film.offsetTop - 76);
    }
  }
  function open(key, source) {
    if (!reader.open) {
      opener = source;
      returnURL = location.href;
      history.pushState({fromPage:true}, '', '#' + key);
    } else history.replaceState(history.state, '', '#' + key);
    display(key);
  }
  function exit() {
    if (history.state?.fromPage) history.back();
    else {
      history.replaceState(null,'',returnURL || location.pathname + location.search + (current === tour ? '#top' : '#work'));
      dismiss();
      if (!returnURL) document.querySelector(location.hash || '#work')?.scrollIntoView();
    }
  }
  for (const link of [...list.querySelectorAll('.opener'), inspect, ...tour.querySelectorAll('a')]) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(link.hash.slice(1),link);
    });
  }
  close.onclick = exit;
  reader.addEventListener('cancel', e => {e.preventDefault(); exit();});
  reader.addEventListener('click', e => {
    if (e.target !== reader) return;
    const rect = reader.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) exit();
  });
  function route() {
    const key = location.hash.slice(1);
    if (key === 'coursework') document.getElementById(key).open = true;
    display(key);
  }
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', () => {if (!reader.open) route()});
  route();
}
matrixDemo();
cpuDemo();
catalogue();
