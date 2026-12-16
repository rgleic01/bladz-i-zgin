// Reads the small subset of LilyPond used for the folk tunes in content/music/tunes.json
// (\relative, note names with is/es, octave marks, durations, dots, ties, tuplets, grace notes,
// fermatas) into a list of notes: { midi, beats, fermata }. Rests have midi null.
// Plain JS so Node runs it without a build step; shared by render.mjs and its tests.

const STEPS = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
/** A grace note's length in beats; it is played, but takes almost no time. */
const GRACE_BEATS = 0.1;

/** "fis" → { step: 3, alter: 1 }, "bes" → { step: 6, alter: -1 }, "as" → { step: 5, alter: -1 }. */
function parseName(name) {
  const step = STEPS[name[0]];
  let rest = name.slice(1);
  let alter = 0;
  while (rest) {
    if (rest.startsWith("is")) { alter += 1; rest = rest.slice(2); }
    else if (rest.startsWith("es")) { alter -= 1; rest = rest.slice(2); }
    else if (rest === "s" && (name[0] === "a" || name[0] === "e")) { alter -= 1; rest = ""; }
    else throw new Error(`Unknown note name "${name}"`);
  }
  return { step, alter };
}

function octaveShift(marks) {
  let shift = 0;
  for (const mark of marks) shift += mark === "'" ? 1 : -1;
  return shift;
}

/** LilyPond's c is C3 (MIDI 48); c' is middle C (MIDI 60). */
function midiOf(step, alter, octave) {
  return 12 * (octave + 1) + SEMITONES[step] + alter;
}

const TOKEN = /\\[a-zA-Z]+|"[^"]*"|\d+\/\d+|[a-gr](?:is|es|s)*[',]*\d*\.*|[{}()[\]~|=]|\d+/g;

export function parseLily(source) {
  const tokens = source.match(TOKEN) ?? [];
  const notes = [];
  // Reference pitch for \relative: step and octave (LilyPond octave numbers: c = 3).
  let ref;
  let duration = 1;
  let scale = [1]; // tuplet scaling stack
  let pendingGrace = false;
  let depthAtTuplet = [];
  let depth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "\\relative") {
      const pitch = tokens[++i].match(/^([a-g](?:is|es|s)*)([',]*)$/);
      if (!pitch) throw new Error(`Bad \\relative pitch "${tokens[i]}"`);
      ref = { step: parseName(pitch[1]).step, octave: 3 + octaveShift(pitch[2]) };
      continue;
    }
    if (token === "\\key") { i += 2; continue; }
    if (token === "\\time") { i += 1; continue; }
    if (token === "\\tempo") {
      // \tempo "Largo" 4 = 63, or \tempo 4 = 63
      while (i + 1 < tokens.length && /^"|^\d+$|^=$/.test(tokens[i + 1])) i++;
      continue;
    }
    if (token === "\\times" || token === "\\tuplet") {
      const [num, den] = tokens[++i].split("/").map(Number);
      // \times 2/3 scales by 2/3; \tuplet 3/2 by 2/3.
      scale.push(scale[scale.length - 1] * (token === "\\times" ? num / den : den / num));
      depthAtTuplet.push(depth + 1);
      continue;
    }
    if (token === "\\acciaccatura" || token === "\\appoggiatura" || token === "\\grace") { pendingGrace = true; continue; }
    if (token === "\\fermata") {
      const last = notes[notes.length - 1];
      if (last) last.fermata = true;
      continue;
    }
    if (token === "\\bar") { i += 1; continue; }
    if (token.startsWith("\\")) continue; // \autoBeamOff, dynamics such as \pp
    if (token === "{") { depth++; continue; }
    if (token === "}") {
      if (depthAtTuplet.length && depthAtTuplet[depthAtTuplet.length - 1] === depth) { depthAtTuplet.pop(); scale.pop(); }
      depth--;
      continue;
    }
    if (token === "~") {
      const last = notes[notes.length - 1];
      if (last) last.tie = true;
      continue;
    }
    if ("()[]|=".includes(token) || token.startsWith('"') || /^\d/.test(token)) continue;

    const m = token.match(/^([a-g](?:is|es|s)*|r)([',]*)(\d*)(\.*)$/);
    if (!m) throw new Error(`Unknown token "${token}"`);
    const [, name, marks, length, dots] = m;
    if (length) {
      duration = 4 / Number(length);
      for (let d = 0, add = duration / 2; d < dots.length; d++, add /= 2) duration += add;
    }
    const grace = pendingGrace;
    pendingGrace = false;
    const beats = grace ? GRACE_BEATS : duration * scale[scale.length - 1];

    if (name === "r") {
      notes.push({ midi: null, beats });
      continue;
    }
    if (!ref) throw new Error("Notes before \\relative are not supported");
    const { step, alter } = parseName(name);
    let octave = ref.octave;
    const diff = step - ref.step;
    if (diff > 3) octave -= 1;
    else if (diff < -3) octave += 1;
    octave += octaveShift(marks);
    ref = { step, octave };
    const midi = midiOf(step, alter, octave);
    const previous = notes[notes.length - 1];
    if (previous?.tie && previous.midi === midi && !grace) {
      previous.beats += beats;
      previous.tie = false;
      continue;
    }
    notes.push({ midi, beats, ...(grace ? { grace: true } : {}) });
  }
  return notes.map(({ tie, ...note }) => note);
}

/** The tempo in quarter notes per minute from "\tempo ... 4 = 63", if given. */
export function lilyTempo(source) {
  const m = source.match(/\\tempo[^=]*?(\d+)\s*=\s*(\d+)/);
  if (!m) return undefined;
  // "8 = 120" is 120 eighth notes a minute, which is 60 quarter notes.
  return (Number(m[2]) * 4) / Number(m[1]);
}
