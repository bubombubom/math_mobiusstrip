// =============================================================
//  MÖBIUS STRIP EXPLORER  —  p5.js
//  How to use: go to https://editor.p5js.org, delete the starter
//  code, paste this whole file, and press Play.
//
//  Drag to rotate, scroll to zoom.
// =============================================================

// ---- Settings you can change ----
const R = 150;          // radius of the loop (center line)
const W = 55;           // half the width of the strip
const GAP = 4;          // gap shown where the strip is cut
const U_STEPS = 220;    // smoothness along the loop
const V_STEPS = 6;      // smoothness across the width
const ANT_SPEED = 0.015;
const CUT_SPEED = 0.035;

// ---- Colors ----
const PAPER = [245, 232, 200];
const COL_A = [255, 140, 60];   // orange
const COL_B = [70, 140, 255];   // blue
const COL_C = [90, 200, 120];   // green
const DARK = [40, 40, 40];

// ---- State ----
let cutRow;
let twistSlider, cutSelect, cutBtn, spreadSlider, antBtn, resetBtn, edgeBox, info, panel;
let antOn = false, antU = 0, trail = [];
let cutProgress = 0, cutting = false;
let overPanel = false;
let spreadEnabled = true;

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);

  // ---------- Control panel ----------
  panel = createDiv('');
  panel.position(12, 12);
  panel.style('background', 'rgba(255,255,255,0.93)');
  panel.style('padding', '12px 14px');
  panel.style('border-radius', '10px');
  panel.style('font-family', 'Arial, sans-serif');
  panel.style('font-size', '14px');
  panel.style('max-width', '310px');
  panel.style('box-shadow', '0 2px 10px rgba(0,0,0,0.2)');
  panel.mouseOver(() => (overPanel = true));
  panel.mouseOut(() => (overPanel = false));

  createElement('h3', 'Möbius Strip Explorer').parent(panel).style('margin', '0 0 8px 0');

  createSpan('Half-twists: ').parent(panel);
  twistSlider = createSlider(0, 3, 1, 1).parent(panel);
  twistSlider.style('width', '120px');
  twistSlider.input(onTwistChange);
  createElement('br').parent(panel);

  // Cutting controls — only shown for the Möbius strip (1 half-twist)
  cutRow = createDiv('').parent(panel);
  createSpan('Cut: ').parent(cutRow);
  cutSelect = createSelect().parent(cutRow);
  cutSelect.option('No cut', 'none');
  cutSelect.option('Cut down the middle', 'middle');
  cutSelect.option('Cut at one-third', 'thirds');
  cutSelect.changed(resetAll);
  cutBtn = createButton('✂ Cut!').parent(cutRow);
  cutBtn.mousePressed(startCut);
  createElement('br').parent(cutRow);

  createSpan('Pull pieces apart: ').parent(cutRow);
  spreadSlider = createSlider(0, 1, 0, 0.01).parent(cutRow);
  spreadSlider.style('width', '110px');

  edgeBox = createCheckbox(' Highlight edges', true).parent(panel);

  antBtn = createButton('Start ant walk').parent(panel);
  antBtn.mousePressed(() => {
    antOn = !antOn;
    antBtn.html(antOn ? 'Pause ant' : 'Start ant walk');
  });
  resetBtn = createButton('Reset ant').parent(panel);
  resetBtn.mousePressed(resetAnt);

  info = createDiv('').parent(panel);
  info.style('margin-top', '10px');
  info.style('line-height', '1.4');
}

function resetAnt() {
  antU = 0;
  trail = [];
}

// Show the cutting controls only when the strip is a Möbius strip
function onTwistChange() {
  if (twistSlider.value() === 1) {
    cutRow.show();
  } else {
    cutSelect.selected('none');
    cutRow.hide();
  }
  resetAll();
}

function resetAll() {
  resetAnt();
  cutProgress = 0;
  cutting = false;
  spreadSlider.value(0);
}

function startCut() {
  if (cutSelect.value() === 'none') return;
  cutProgress = 0;
  cutting = true;
  spreadSlider.value(0);
}

// How far the scissors travel (in laps × 2π).
// Middle cut: the center line is ONE lap long.
// One-third cut: two passes (for a Möbius strip, it's ONE line that goes around TWICE).
function cutTotal() {
  return cutSelect.value() === 'middle' ? TWO_PI : 2 * TWO_PI;
}

// ---------- The math ----------
// A segment of length 2W turns by n·u/2 as it travels once around
// the circle (u from 0 to 2π). n = number of half-twists.
//   n = 0 → ordinary loop (cylinder)
//   n = 1 → Möbius strip
function P(u, v, n, rad = R) {
  const k = cos((n * u) / 2);
  const m = sin((n * u) / 2);
  const r = rad + v * m;
  return [r * cos(u), -v * k, r * sin(u)];
}

// Surface normal along the center line (v = 0)
function normalAt(u, n) {
  const k = cos((n * u) / 2);
  const m = sin((n * u) / 2);
  return [-cos(u) * k, -m, -sin(u) * k];
}

// Draw a surface patch using any position function fn(u, v)
function bandFn(u0, u1, v0, v1, col, fn, steps) {
  if (u1 - u0 < 1e-6) return;
  fill(col[0], col[1], col[2]);
  for (let j = 0; j < V_STEPS; j++) {
    const va = lerp(v0, v1, j / V_STEPS);
    const vb = lerp(v0, v1, (j + 1) / V_STEPS);
    beginShape(TRIANGLE_STRIP);
    for (let i = 0; i <= steps; i++) {
      const u = lerp(u0, u1, i / steps);
      const p = fn(u, va);
      const q = fn(u, vb);
      vertex(p[0], p[1], p[2]);
      vertex(q[0], q[1], q[2]);
    }
    endShape();
  }
}

// Draw the part of the strip with u in [u0,u1] and v in [v0,v1]
function band(u0, u1, v0, v1, col, n) {
  const steps = max(2, ceil((U_STEPS * (u1 - u0)) / TWO_PI));
  bandFn(u0, u1, v0, v1, col, (u, v) => P(u, v, n), steps);
}

// Draw a line on the strip at a fixed v
function curveAt(u0, u1, v, col, n, weight = 4) {
  if (u1 - u0 < 1e-6) return;
  noFill();
  stroke(col[0], col[1], col[2]);
  strokeWeight(weight);
  const steps = max(2, ceil((U_STEPS * (u1 - u0)) / TWO_PI));
  beginShape();
  for (let i = 0; i <= steps; i++) {
    const p = P(lerp(u0, u1, i / steps), v, n);
    vertex(p[0], p[1], p[2]);
  }
  endShape();
  noStroke();
}

// Little silver "scissors" marker at the cutting point
function drawScissors(p) {
  push();
  translate(p[0], p[1], p[2]);
  fill(210);
  sphere(9);
  fill(220, 40, 60);
  sphere(4);
  pop();
}

function draw() {
  background(30, 32, 40);
  if (!overPanel) orbitControl();

  ambientLight(130);
  directionalLight(255, 255, 255, 0.3, 0.6, -1);
  directionalLight(120, 120, 120, -0.3, -0.6, 1);

  rotateX(-0.45);
  rotateY(frameCount * 0.002);

  const n = twistSlider.value();
  const odd = n % 2 === 1;
  const cut = cutSelect.value();
  const t = W / 3;
  noStroke();

  // ---------- Cutting animation ----------
  if (cutting) {
    cutProgress = min(cutProgress + CUT_SPEED, cutTotal());
    if (cutProgress >= cutTotal()) cutting = false;
  }
  const done = cut !== 'none' && cutProgress >= cutTotal();

  // Pieces can only be pulled apart if they are NOT linked or knotted
  const canSpread =
    done && ((cut === 'middle' && (n === 0 || n === 1)) || (cut === 'thirds' && n === 0));
  if (canSpread !== spreadEnabled) {
    if (canSpread) spreadSlider.removeAttribute('disabled');
    else spreadSlider.attribute('disabled', '');
    spreadEnabled = canSpread;
  }
  const f = canSpread ? spreadSlider.value() : 0;

  // Key fact: for an odd number of half-twists, the point (u + 2π, v)
  // is the same as (u, −v). Going around twice on one side of a cut
  // covers "both" halves — so it's one piece.
  let pieces = 1;

  if (cut === 'none') {
    // ---------- Whole strip ----------
    band(0, TWO_PI, -W, W, PAPER, n);
    if (edgeBox.checked()) {
      if (odd) {
        curveAt(0, 2 * TWO_PI, W, COL_A, n);   // ONE edge, goes around twice
      } else {
        curveAt(0, TWO_PI, W, COL_A, n);       // two separate edges
        curveAt(0, TWO_PI, -W, COL_B, n);
      }
    }
    drawAnt(n);
  } else if (cut === 'middle') {
    // ---------- Cut down the middle ----------
    const a = min(cutProgress, TWO_PI);
    band(a, TWO_PI, -W, W, PAPER, n);           // not cut yet
    curveAt(a, TWO_PI, 0, DARK, n, 2);          // dashed "cut here" line

    if (n === 1 && f > 0) {
      // Morph the single long loop into its relaxed shape:
      // a loop twice as long with 2 FULL twists (4 half-twists).
      const c = (W + GAP) / 2, hw = (W - GAP) / 2, R2 = 1.7 * R;
      const lift = -sin(PI * f) * 70;
      bandFn(0, TWO_PI, -hw, hw, COL_A, (s, w) => {
        const p = P(2 * s, c + w, 1);          // where it is after cutting
        const q = P(s, w, 4, R2);              // relaxed: bigger loop, 4 half-twists
        return [lerp(p[0], q[0], f), lerp(p[1], q[1], f) + lift, lerp(p[2], q[2], f)];
      }, 2 * U_STEPS);
    } else {
      push();
      translate(0, -f * 80, 0);
      band(0, a, GAP, W, COL_A, n);
      pop();
      push();
      translate(0, f * 80, 0);
      band(0, a, -W, -GAP, odd ? COL_A : COL_B, n);
      pop();
    }
    pieces = odd ? 1 : 2;
    if (cutting) drawScissors(P(a, 0, n));
  } else {
    // ---------- Cut at one-third ----------
    const a = min(cutProgress, TWO_PI);                 // first pass  (v = +W/3)
    const b = constrain(cutProgress - TWO_PI, 0, TWO_PI); // second pass (v = −W/3)

    band(0, b, -t + GAP, t - GAP, COL_C, n);            // middle piece
    push();
    translate(0, -f * 90, 0);
    band(0, a, t + GAP, W, COL_A, n);                   // top outer piece
    pop();
    push();
    translate(0, f * 90, 0);
    band(0, b, -W, -t - GAP, odd ? COL_A : COL_B, n);   // bottom outer piece
    pop();
    band(b, a, -W, t - GAP, PAPER, n);                  // cut on one line only
    band(a, TWO_PI, -W, W, PAPER, n);                   // not cut yet

    curveAt(a, TWO_PI, t, DARK, n, 2);
    curveAt(b, TWO_PI, -t, DARK, n, 2);

    pieces = odd ? 2 : 3;
    if (cutting) {
      drawScissors(cutProgress < TWO_PI ? P(cutProgress, t, n) : P(cutProgress - TWO_PI, -t, n));
    }
  }

  // ---------- Info text ----------
  info.html(makeInfo(n, odd, cut, done, canSpread, pieces));
}

function drawAnt(n) {
  if (antOn) {
    antU += ANT_SPEED;
    const p = P(antU, 0, n);
    const nr = normalAt(antU, n);
    trail.push([p[0] + nr[0] * 3, p[1] + nr[1] * 3, p[2] + nr[2] * 3]);
    if (trail.length > 1000) trail.shift();
  }
  noFill();
  stroke(220, 40, 60);
  strokeWeight(3);
  beginShape();
  for (const q of trail) vertex(q[0], q[1], q[2]);
  endShape();
  noStroke();

  const p = P(antU, 0, n);
  const nr = normalAt(antU, n);
  push();
  translate(p[0] + nr[0] * 8, p[1] + nr[1] * 8, p[2] + nr[2] * 8);
  fill(220, 40, 60);
  sphere(7);
  pop();
}

function makeInfo(n, odd, cut, done, canSpread, pieces) {
  let s =
    `<b>Half-twists:</b> ${n} ${n === 0 ? '(normal loop)' : n === 1 ? '(Möbius strip)' : ''}<br>` +
    `<b>Sides:</b> ${odd ? 1 : 2} &nbsp; <b>Edges:</b> ${odd ? 1 : 2}<br>`;

  if (cut === 'none') {
    const laps = floor(antU / TWO_PI);
    if (antU > 0) {
      s += `<b>Ant laps:</b> ${laps}<br>`;
      if (odd && laps % 2 === 1) {
        s += '🐜 Back at the start, but on the <b>other side</b> — without crossing an edge!';
      } else if (laps >= 1) {
        s += '🐜 Back at the start, on the same side.';
      }
    }
    return s;
  }

  if (cutProgress === 0) {
    return s + 'The dark line shows where you will cut.<br>Guess how many pieces you will get, then press <b>✂ Cut!</b>';
  }

  if (!done) {
    s += '✂ Cutting...<br>';
    if (cut === 'thirds' && cutProgress > TWO_PI) {
      s += odd
        ? 'Notice: the scissors went all the way around and are <b>still cutting</b>. On this strip the one-third cut goes around <b>twice</b> before it meets itself!'
        : 'First cut finished — now the second cut.';
    }
    return s;
  }

  s += `<b>Pieces:</b> ${pieces}<br>`;
  if (cut === 'middle') {
    if (n === 0) s += 'Result: <b>2 separate loops</b>.';
    else if (n === 1) s += 'Result: <b>1 long loop</b>, twice as long, with 2 full twists. It has 2 sides, so it is no longer a Möbius strip!';
    else if (n === 2) s += 'Result: <b>2 loops linked together</b> like a chain.';
    else s += 'Result: <b>1 long loop tied in a knot</b> (a trefoil knot)!';
  } else {
    if (n === 0) s += 'Result: <b>3 separate loops</b>.';
    else if (n === 1) s += 'Result: <b>2 loops linked together</b>: a thinner Möbius strip (green) and a long loop (orange).';
    else if (n === 2) s += 'Result: <b>3 loops, linked together</b>.';
    else s += 'Result: <b>2 loops linked together</b> (green and orange).';
  }
  s += '<br>';
  s += canSpread
    ? '👉 Use <b>Pull pieces apart</b> to see the real shape.'
    : '🔗 These pieces are linked or knotted, so they can’t be pulled apart without another cut.';
  return s;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
