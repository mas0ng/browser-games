// The tunes, all long out of copyright. One token is a note and how many rows it lasts: E5/2. A dash is a gap.
// up is how many rows come before the first full bar, bar is rows in a bar, low is the left hand (chords join notes with +).
const rep = (s, n) => Array(n).fill(s).join(' ');
const RAW = [
  { id: 'twinkle', name: 'Twinkle Twinkle', by: 'Traditional', bar: 4, tint: 0,
    top: 'C5 C5 G5 G5 A5 A5 G5/2 F5 F5 E5 E5 D5 D5 C5/2 G5 G5 F5 F5 E5 E5 D5/2 G5 G5 F5 F5 E5 E5 D5/2 C5 C5 G5 G5 A5 A5 G5/2 F5 F5 E5 E5 D5 D5 C5/2',
    low: 'C3 G3 E3 G3 F3 A3 C3 G3 F3 A3 C3 G3 G2 F3 C3 G3 C3 G3 F3 A3 C3 G3 G2 G3 C3 G3 F3 A3 C3 G3 G2 G3 C3 G3 E3 G3 F3 A3 C3 G3 F3 A3 C3 G3 G2 F3 C3 G3' },
  { id: 'ode', name: 'Ode to Joy', by: 'Beethoven', bar: 4, tint: 1,
    top: 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5 D5 D5/2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5 C5 C5/2 D5 D5 E5 C5 D5 F5 E5 C5 D5 F5 E5 D5 C5 D5 G4/2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5 C5 C5/2',
    low: 'C3+G3/2 E3/2 G2+F3/2 G3/2 C3+G3/2 E3/2 G2+F3/2 G3/2 C3+G3/2 E3/2 G2+F3/2 G3/2 C3+G3/2 E3/2 G2+F3/2 C3+G3/2 G2+F3/2 C3+G3/2 G2+F3/2 C3+G3/2 G2+F3/2 C3+E3/2 D3+F#3/2 G2+G3/2 C3+G3/2 E3/2 G2+F3/2 G3/2 C3+G3/2 E3/2 G2+F3/2 C3+G3/2' },
  { id: 'jingle', name: 'Jingle Bells', by: 'Pierpont', bar: 4, tint: 2,
    top: 'E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5 D5 E5/4 F5 F5 F5 F5 F5 E5 E5 E5 E5 D5 D5 E5 D5/2 G5/2 E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5 D5 E5/4 F5 F5 F5 F5 F5 E5 E5 E5 G5 G5 F5 D5 C5/4',
    low: `${rep('C3 E3+G3 G2 E3+G3', 4)} F2 A3+C4 C3 A3+C4 C3 E3+G3 G2 E3+G3 D3 F#3+A3 A2 F#3+A3 G2 F3+B3 D3 F3+B3 ${rep('C3 E3+G3 G2 E3+G3', 4)} F2 A3+C4 C3 A3+C4 C3 E3+G3 G2 E3+G3 G2 F3+B3 G2 F3+B3 C3 G3 C3/2` },
  { id: 'halls', name: 'Deck the Halls', by: 'Traditional', bar: 8, tint: 3,
    top: `${rep('G5/3 F5 E5/2 D5/2 C5/2 D5/2 E5/2 C5/2 D5 E5 F5 D5 E5/3 D5 C5/2 B4/2 C5/4', 2)} D5/3 E5 F5/2 D5/2 E5/3 F5 G5/2 D5/2 E5 F#5 G5/2 A5 B5 C6/2 B5/2 A5/2 G5/4 G5/3 F5 E5/2 D5/2 C5/2 D5/2 E5/2 C5/2 A5 A5 A5 A5 G5/3 F5 E5/2 D5/2 C5/4`,
    low: `${rep('C3/2 G3/2 C3/2 G3/2 C3/2 G3/2 C3/2 G3/2 G2/2 F3/2 C3/2 G3/2 G2/2 F3/2 C3/4', 2)} G2/2 F3/2 G2/2 F3/2 C3/2 G3/2 C3/2 G3/2 C3/2 G3/2 F#3/2 A3/2 D3/2 F#3/2 G2/4 C3/2 G3/2 C3/2 G3/2 C3/2 G3/2 C3/2 G3/2 F2/2 A3/2 C3/2 G3/2 G2/2 F3/2 C3/4` },
  { id: 'minuet', name: 'Minuet in G', by: 'Petzold', bar: 6, tint: 4,
    top: 'D5/2 G4 A4 B4 C5 D5/2 G4/2 G4/2 E5/2 C5 D5 E5 F#5 G5/2 G4/2 G4/2 C5/2 D5 C5 B4 A4 B4/2 C5 B4 A4 G4 F#4/2 G4 A4 B4 G4 A4/6 D5/2 G4 A4 B4 C5 D5/2 G4/2 G4/2 E5/2 C5 D5 E5 F#5 G5/2 G4/2 G4/2 C5/2 D5 C5 B4 A4 B4/2 C5 B4 A4 G4 A4/2 B4 A4 G4 F#4 G4/6',
    low: 'G3+B3/4 A3/2 B3/6 C4/6 B3/6 A3/6 G3/6 D4/2 B3/2 G3/2 D4/2 D3 C4 B3 A3 B3/4 A3/2 G3/2 B3/2 G3/2 C4/6 B3/2 C4 B3 A3 G3 A3/4 F#3/2 G3/4 B3/2 C4/2 D4/2 D3/2 G3/2 G2/4' },
  { id: 'canon', name: 'Canon in D', by: 'Pachelbel', bar: 16, tint: 5,
    top: 'F#5/2 E5/2 D5/2 C#5/2 B4/2 A4/2 B4/2 C#5/2 D5 F#5 A5 G5 F#5 D5 F#5 E5 D5 B4 D5 A5 G5 B5 A5 G5 A5/2 F#5 G5 A5/2 F#5 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 F#5/2 D5 E5 F#5/2 F#4 G4 A4 B4 A4 G4 A4 F#4 G4 A4 G4/2 B4 A4 G4/2 F#4 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 G4/2 B4 A4 B4/2 C#5 D5 A4 B4 C#5 D5 E5 F#5 G5 A5',
    low: `${rep('D3 A3 A2 E3 B2 F#3 F#2 C#3 G2 D3 D2 A2 G2 D3 A2 E3', 2)} D3/2 A3/2 D4/2 A3/2 A2/2 E3/2 A3/2 E3/2 B2/2 F#3/2 B3/2 F#3/2 F#2/2 C#3/2 F#3/2 C#3/2 G2/2 D3/2 G3/2 D3/2 D2/2 A2/2 D3/2 A2/2 G2/2 D3/2 G3/2 D3/2 A2/2 E3/2 A3/2 E3/2` },
  { id: 'greensleeves', name: 'Greensleeves', by: 'Traditional', bar: 6, up: 1, tint: 6,
    top: 'A4 C5/2 D5 E5 F5 E5 D5/2 B4 G4 A4 B4 C5/2 A4 A4 G#4 A4 B4/2 G#4 E4/2 A4 C5/2 D5 E5 F5 E5 D5/2 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4/3 A4/3 G5/3 G5 F#5 E5 D5/2 B4 G4 A4 B4 C5/2 A4 A4 G#4 A4 B4/2 G#4 E4/3 G5/3 G5 F#5 E5 D5/2 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4/5',
    low: '- A2 E3 A3/4 G2 D3 G3/4 A2 E3 A3/4 E2 B2 E3/4 A2 E3 A3/4 G2 D3 G3/4 A2/3 E3/3 A2 E3 A3/4 C3 G3 C4/4 G2 D3 G3/4 A2 E3 A3/4 E2 B2 E3/4 C3 G3 C4/4 G2 D3 G3/4 A2/3 E3/3 A2 E3 A3/3' },
  { id: 'swan', name: 'Swan Lake', by: 'Tchaikovsky', bar: 8, tint: 7,
    top: 'E5/4 A4 B4 C5 D5 E5/3 C5 E5/3 C5 E5/3 A4 C5 A4 F4 C5 A4/5 D5 C5 B4 E5/4 A4 B4 C5 D5 E5/3 C5 E5/3 C5 E5/3 A4 C5 A4 F4 C5 A4/8',
    low: `${rep('A2 E3 A3 C4 A2 E3 A3 C4 A2 E3 A3 C4 A2 E3 A3 C4 F2 C3 F3 A3 F2 C3 F3 A3', 1)} A2 E3 A3 C4 E2 B2 E3 G#3 A2 E3 A3 C4 A2 E3 A3 C4 A2 E3 A3 C4 A2 E3 A3 C4 F2 C3 F3 A3 F2 C3 F3 A3 A2 E3 A3 C4 A3/4` },
  { id: 'bells', name: 'Carol of the Bells', by: 'Leontovych', bar: 6, tint: 8,
    top: `${rep('A#5/2 A5 A#5 G5/2', 8)} ${rep('D6/2 C6 D6 A#5/2', 4)} ${rep('A#5/2 A5 A#5 G5/2', 4)}`,
    low: 'G3/6 G3/6 G3/6 G3/6 G3+D4/6 F3+D4/6 D#3+C4/6 D3+C4/6 G2+D3/2 G3/2 D3/2 F2+D3/2 A#3/2 D3/2 D#2+A#2/2 G3/2 A#2/2 D2+A2/2 F#3/2 A2/2 G2+D3/6 F2+D3/6 D#2+A#2/6 G2+D3/6' },
  { id: 'elise', name: 'Für Elise', by: 'Beethoven', bar: 6, up: 2, tint: 9,
    top: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4/2 - C4 E4 A4 B4/2 - E4 G#4 B4 C5/2 - E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4/2 - C4 E4 A4 B4/2 - E4 C5 B4 A4/2 - B4 C5 D5 E5/3 G4 F5 E5 D5/3 F4 E5 D5 C5/3 E4 D5 C5 B4/2 - E4 E5 - - E5 E6 - - D#5 E5 - - D#5 E5 D#5 E5 D#5 E5 B4 D5 C5 A4/2 - C4 E4 A4 B4/2 - E4 C5 B4 A4/4',
    low: '-/8 A2 E3 A3 -/3 E2 E3 G#3 -/3 A2 E3 A3 -/9 A2 E3 A3 -/3 E2 E3 G#3 -/3 A2 E3 A3 -/3 C3 G3 C4 -/3 G2 G3 B3 -/3 A2 E3 A3 -/3 E2 E3 E4 -/3 -/18 A2 E3 A3 -/3 E2 E3 G#3 -/3 A2 E3 A3 -' },
  { id: 'king', name: 'Hall of the Mountain King', by: 'Grieg', bar: 8, tint: 10,
    top: `${rep('B4 C#5 D5 E5 F#5 D5 F#5/2 F5 C#5 F5/2 E5 C5 E5/2 B4 C#5 D5 E5 F#5 D5 F#5 B5 A5 F#5 D5 F#5 A5/4', 2)} F#5 G#5 A#5 B5 C#6 A#5 C#6/2 D6 A#5 D6/2 C#6 A#5 C#6/2 F#5 G#5 A#5 B5 C#6 A#5 C#6/2 D6 A#5 D6/2 C#6/4`,
    low: `${rep('B2/2 F#3/2 B2/2 F#3/2 B2/2 F3/2 A2/2 E3/2 B2/2 F#3/2 B2/2 F#3/2 D3/2 A3/2 D3/2 A3/2', 2)} ${rep('F#2/2 C#3/2 F#2/2 C#3/2 F#2/2 D3/2 F#2/2 C#3/2', 2)}` },
  { id: 'cancan', name: 'Can Can', by: 'Offenbach', bar: 8, tint: 11,
    top: 'C5/4 D5 F5 E5 D5 G5/2 G5/2 G5 A5 E5 F5 D5/2 D5/2 D5 F5 E5 D5 C5 C6 B5 A5 G5 F5 E5 D5 C5/4 D5 F5 E5 D5 G5/2 G5/2 G5 A5 E5 F5 D5/2 D5/2 D5 F5 E5 D5 C5 G5 D5 E5 C5/4',
    low: `${rep('C3/2 E3+G3/2 G2/2 F3+B3/2 C3/2 E3+G3/2 C3/2 E3+G3/2 G2/2 F3+B3/2 G2/2 F3+B3/2 C3/2 E3+G3/2 G2/2 F3+B3/2', 1)} C3/2 E3+G3/2 G2/2 F3+B3/2 C3/2 E3+G3/2 C3/2 E3+G3/2 G2/2 F3+B3/2 G2/2 F3+B3/2 C3/2 G2/2 C3+E3/4` },
  { id: 'turkish', name: 'Turkish March', by: 'Mozart', bar: 8, up: 4, tint: 12,
    top: `${rep('B4 A4 G#4 A4 C5/2 -/2 D5 C5 B4 C5 E5/2 -/2 F5 E5 D#5 E5 B5 A5 G#5 A5 B5 A5 G#5 A5 C6/4 A5/2 C6/2 B5/2 A5/2 G5/2 A5/2 B5/2 A5/2 G5/2 A5/2 B5/2 A5/2 G5/2 F#5/2 E5/4', 2)} E5/2 F5/2 G5/2 G5/2 A5 G5 F5 E5 D5/4 E5/2 F5/2 G5/2 G5/2 A5 G5 F5 E5 D5/4 C5/2 D5/2 E5/2 E5/2 F5 E5 D5 C5 B4/4 C5/2 D5/2 E5/2 E5/2 F5 E5 D5 C5 B4/4`,
    low: `-/4 ${rep('A3/2 C4+E4/2 C4+E4/2 C4+E4/2 A3/2 C4+E4/2 C4+E4/2 C4+E4/2 A3/2 C4+E4/2 A3/2 C4+E4/2 A3/2 C4+E4/2 C4+E4/2 C4+E4/2 E3/2 B3+E4/2 B3+E4/2 B3+E4/2 E3/2 B3+E4/2 B3+E4/2 B3+E4/2 E3/2 B3+E4/2 B2/2 B3+D#4/2 E3/8', 2)} E3+C4/2 E3+C4/2 E3+C4/2 E3+C4/2 G3+B3/4 G2/4 E3+C4/2 E3+C4/2 E3+C4/2 E3+C4/2 G3+B3/4 G2/4 C3+A3/2 C3+A3/2 C3+A3/2 C3+A3/2 E3+G#3/4 E2/4 C3+A3/2 C3+A3/2 C3+A3/2 C3+A3/2 E3+G#3/4` },
  { id: 'tell', name: 'William Tell', by: 'Rossini', bar: 8, up: 2, tint: 13,
    top: rep('C5 C5 C5/2 C5 C5 C5/2 C5 C5 F5/2 G5/2 A5/2 C5 C5 C5/2 C5 C5 F5/2 A5 A5 G5/2 E5/2 C5/2 C5 C5 C5/2 C5 C5 C5/2 C5 C5 F5/2 G5/2 A5/2 F5 A5 C6/5 A#5 A5 G5 F5/2 A5/2 F5/2', 2),
    low: `-/2 ${rep('F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 C3/2 A#3+E4/2 C3/2 A#3+E4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 F2/2 A3+C4/2 C3/2 A#3+E4/2 F2/2 A3+C4/2 F2/2 A3+C4/2', 2)}` }
];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const pitch = (n) => { const m = /^([A-G])(#?)(\d)$/.exec(n); if (!m) throw new Error('bad note ' + n); return (Number(m[3]) + 1) * 12 + STEP[m[1]] + (m[2] ? 1 : 0); };
function read(text) {
  let row = 0; const out = [];
  for (const w of text.trim().split(/\s+/)) { const [n, d] = w.split('/'), len = Number(d || 1); if (n !== '-') out.push({ row, len, notes: n.split('+').map(pitch) }); row += len; }
  return { out, rows: row };
}
export const SONGS = RAW.map((s) => {
  const top = read(s.top), low = read(s.low);
  // Rounded up to whole bars, so going round again stays in time.
  const rows = Math.ceil(top.rows / s.bar) * s.bar;
  return { id: s.id, name: s.name, by: s.by, bar: s.bar, up: s.up || 0, tint: s.tint, rows, topRows: top.rows, lowRows: low.rows, notes: top.out.map((n) => ({ row: n.row, len: n.len, n: n.notes[0] })), low: low.out.filter((n) => n.row < rows), pace: Math.min(4.7, Math.max(2.3, 2.75 * rows / top.out.length)) };
});
