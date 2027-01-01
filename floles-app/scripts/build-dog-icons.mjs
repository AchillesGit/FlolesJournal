// Draws the seasonal accessories over public/dog-icon.png and writes the
// icons to public/dog/. Only needed after changing a drawing:
//   node scripts/build-dog-icons.mjs
//
// Style of the original: no outlines, large flowing shapes in several tones of
// one warm colour, sharp tapered tips, soft gradients, light from the upper left.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const SIZE = 512; // 168 px on the opening screen at 3x
const dog = 'data:image/png;base64,' + (await readFile(new URL('../public/dog-icon.png', import.meta.url))).toString('base64');

// ---- drawing helpers; coordinates are pixels of the 1254 x 1254 original ----
const tones = { // light, base, shade, deep
  red: ['#ee6a4a', '#d8432f', '#ac2a22', '#7d1a1a'],
  rose: ['#f0958a', '#dd6a60', '#b64a44', '#842d2d'],
  cream: ['#fffaf0', '#feeccb', '#f3cd9c', '#d09a67'],
  gold: ['#ffdf86', '#f8b942', '#dd8a1f', '#a65a12'],
  green: ['#a3b562', '#74903f', '#50702f', '#344c22'],
  teal: ['#74b8a6', '#3f9488', '#28706c', '#184d50'],
  plum: ['#96628f', '#6d3f6c', '#4c284f', '#301636'],
  brown: ['#a2501c', '#743011', '#4b1c0c', '#2f1109'],
  orange: ['#ffad5a', '#f18b36', '#d5661a', '#9a3f0c'],
};
let ids = 0, defs = '';
const gradient = (from, to, angle = 65) => {
  const id = 'g' + ids++;
  defs += `<linearGradient id="${id}" gradientTransform="rotate(${angle})"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
  return `url(#${id})`;
};
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/** A tone (0 light .. 3 deep) that softly drifts towards the next one. */
const tone = (name, n) => gradient(tones[name][n], mix(tones[name][n], tones[name][Math.min(3, n + 1)], .38));
const p = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
/** Silhouette with shading shapes that are clipped to it. */
const form = (d, fill, inner = '') => {
  const id = 'c' + ids++;
  defs += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
  return p(d, fill) + `<g clip-path="url(#${id})">${inner}</g>`;
};
const at = (x, y, angle, art, scale = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
/** Tapered, bent strand of fur: the basic shape of the original. */
const lock = (x, y, angle, length, width, bend, fill) => at(x, y, angle,
  p(`M0 ${-width / 2}C${length * .45} ${-width * .6} ${length * .8} ${bend * .25} ${length} ${bend}C${length * .62} ${bend * .55 + width * .32} ${length * .3} ${width * .62} 0 ${width / 2}Z`, fill));
/** Fluffy trim along a quadratic curve. */
function trim(a, c, b, thick, name, count = 13) {
  const [x0, y0] = a, [x1, y1] = c, [x2, y2] = b;
  const point = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * x1 + t * t * x2, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2,
    Math.atan2((1 - t) * (y1 - y0) + t * (y2 - y1), (1 - t) * (x1 - x0) + t * (x2 - x1)) * 180 / Math.PI];
  const row = (n, side, offset, length, fill, phase) => Array.from({ length: n }, (_, i) => {
    const t = (i + phase) / n, [x, y, slope] = point(t), wobble = Math.sin(i * 2.4 + phase * 5);
    // Strands lean outwards from the middle, like the fur around the face.
    return lock(x, y + offset, slope + 90 * side - (t - .5) * 90 * side, length * (1 + wobble * .1), thick * 1.05, thick * .3 * (t < .5 ? side : -side), fill);
  }).join('');
  const line = (w, fill, dy = 0) => `<path d="M${x0} ${y0 + dy}Q${x1} ${y1 + dy} ${x2} ${y2 + dy}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  const q = tones[name];
  return row(count, 1, 0, thick * .84, q[2], .5) + row(count, -1, 0, thick * .68, q[1], .5)
    + line(thick * .95, q[1]) + row(count, 1, -thick * .1, thick * .66, mix(q[1], q[2], .3), .15)
    + row(count - 1, 1, -thick * .26, thick * .56, q[0], .5) + line(thick * .5, q[0], -thick * .18);
}
function pompom(x, y, r, name) {
  const q = tones[name], ring = (n, length, fill, phase, dx = 0, dy = 0) => Array.from({ length: n }, (_, i) =>
    lock(x + dx, y + dy, (i + phase) * 360 / n, length * (1 + Math.sin(i * 2.1) * .04), r * 1.15, r * .3, fill)).join('');
  return ring(9, r * 1.14, q[2], 0) + `<circle cx="${x}" cy="${y}" r="${r * .88}" fill="${q[1]}"/>` + ring(8, r * .92, q[1], .4, -r * .1, -r * .12) + ring(6, r * .6, q[0], .2, -r * .2, -r * .24) + `<circle cx="${x - r * .2}" cy="${y - r * .24}" r="${r * .44}" fill="${q[0]}"/>`;
}
/** Shadow that an accessory casts on the fur. */
const castShadow = d => p(d, '#9a3f0c', 'opacity=".55"');
/** Strands of the dog's own fur falling over an accessory. */
const strands = list => list.map(([x, y, a, l, w, b, n = 1]) => lock(x, y, a, l, w, b, tone('orange', n))).join('');
const petal = (r, w) => `M0 0C${-w} ${-r * .3} ${-w * .95} ${-r * .95} ${-w * .12} ${-r}C${w * .8} ${-r * 1.02} ${w} ${-r * .35} 0 0Z`;
const flower = (x, y, r, name, core = 'gold', turn = 0) => at(x, y, turn,
  [0, 72, 144, 216, 288].map(a => at(0, 0, a, p(petal(r, r * .46), tone(name, 1)) + p(`M0 0C${r * .1} ${-r * .5} ${r * .3} ${-r * .8} ${-r * .05} ${-r}C${r * .44} ${-r} ${r * .46} ${-r * .4} 0 0Z`, tones[name][2], 'opacity=".75"')
    + p(`M${-r * .1} ${-r * .3}C${-r * .36} ${-r * .5} ${-r * .3} ${-r * .84} ${-r * .12} ${-r * .9}C${-r * .2} ${-r * .7} ${-r * .14} ${-r * .5} ${-r * .1} ${-r * .3}Z`, tones[name][0]))).join('')
  + `<circle r="${r * .29}" fill="${tones[core][2]}"/><circle cx="${-r * .04}" cy="${-r * .05}" r="${r * .22}" fill="${tones[core][1]}"/><circle cx="${-r * .09}" cy="${-r * .1}" r="${r * .09}" fill="${tones[core][0]}"/>`);
const leaf = (x, y, a, l, w = l * .42) => at(x, y, a, p(`M0 0C${l * .2} ${-w} ${l * .7} ${-w * .8} ${l} 0C${l * .7} ${w * .7} ${l * .25} ${w * .8} 0 0Z`, tone('green', 1)) + p(`M0 0C${l * .4} ${-w * .1} ${l * .7} ${-w * .05} ${l} 0C${l * .7} ${w * .7} ${l * .25} ${w * .8} 0 0Z`, tones.green[2]));
/** Firework of tapered rays. */
const burst = (x, y, r, name) => Array.from({ length: 9 }, (_, i) => at(x, y, i * 40 - 90, p(`M${r * .3} 0C${r * .55} ${-r * .09} ${r * .85} ${-r * .09} ${r * (i % 2 ? .82 : 1)} 0C${r * .85} ${r * .08} ${r * .55} ${r * .05} ${r * .3} 0Z`, tones[name][i % 2 ? 2 : 1]))).join('');
const heart = 'M0 100C-35 62-118 24-116-42C-114-92-40-112 0-52C40-112 114-92 116-42C118 24 35 62 0 100Z';
const gem = (x, y, r, name) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.08}" fill="${tones[name][3]}"/><ellipse cx="${x}" cy="${y}" rx="${r * .78}" ry="${r * .84}" fill="${tone(name, 1)}"/><path d="M${x - r * .5} ${y + r * .1}Q${x - r * .5} ${y - r * .6} ${x + r * .15} ${y - r * .55}Q${x - r * .25} ${y - r * .3} ${x - r * .5} ${y + r * .1}Z" fill="${tones[name][0]}"/>`;
const shine = (x, y, a, l, w, opacity = .85) => at(x, y, a, p(`M0 0C${l * .2} ${-w} ${l * .75} ${-w * 1.1} ${l} 0C${l * .7} ${-w * .35} ${l * .3} ${-w * .25} 0 0Z`, '#fff8ea', `opacity="${opacity}"`));

// Party hats share a slightly bent cone.
const cone = 'M398 282C470 170 560 10 622-150C640-172 660-172 676-150C730 10 812 165 884 272C800 338 480 350 398 282Z';
const striped = (base, stripe) => form(cone, tone(base, 1),
  [250, 95, -50].map(y => p(`M380 ${y + 60}C520 ${y + 75} 700 ${y + 20} 900 ${y - 90}C800 ${y + 50} 620 ${y + 130} 380 ${y + 118}Z`, tones[stripe][1])).join('')
  + p('M662-160C690 40 730 190 710 350L920 320L700-170Z', '#5a1f10', 'opacity=".24"') + p('M676-150C740 40 800 170 806 340L920 300L720-150Z', '#5a1f10', 'opacity=".28"')
  + p('M430 290C500 180 580 30 634-120C610 40 560 180 510 320Z', '#fff3d0', 'opacity=".32"'));
const foreheadShadow = castShadow('M392 290C520 352 760 352 892 284C890 330 800 372 640 376C490 374 400 340 392 290Z');

const headroom = [-25, -292, 1408];
const close = [70, 55, 1110];

// `behind` is drawn behind the head, `front` on top of it.
const drawings = {
  normal: { view: [0, 0, 1254], original: true, front: () => '' },

  silvester: { view: headroom, behind: burst(165, 15, 165, 'gold') + burst(1115, -45, 175, 'rose') + burst(1215, 210, 95, 'gold') + burst(60, 235, 80, 'rose'),
    lift: 34, front: () => foreheadShadow + at(0, 0, -3, striped('gold', 'plum'))
      + trim([408, 268], [635, 352], [872, 244], 70, 'plum', 8) + pompom(633, -152, 76, 'plum') },

  valentin: { view: close, front: () => castShadow('M330 420C420 380 560 420 640 470C720 410 880 370 965 410C985 540 900 640 815 660C760 620 700 560 655 520C620 590 550 660 490 676C400 620 330 540 330 420Z')
      + p('M352 452C300 430 250 420 196 424C240 440 300 470 350 500Z', tone('red', 3)) + p('M945 418C990 392 1030 384 1085 388C1040 404 990 434 950 468Z', tone('red', 3))
      + p('M580 470C610 428 680 420 722 454C690 448 625 456 592 502Z', tone('red', 2))
      + [[478, 500, -6, 1.5], [824, 478, 3, 1.44]].map(([x, y, a, s]) => at(x, y, a, p(heart, tone('red', 2)) + at(0, -3, 0, form(heart, gradient('#e35a4c', '#9c2626', 60),
        p('M-20 110C70 50 105-10 96-92L150-60V120Z', '#7d1a1a', 'opacity=".55"') + p('M-110 20C-60 10-20-40 -6-110L-130-120Z', '#f58f79', 'opacity=".6"')), .83) + shine(-80, -18, -62, 62, 26) + shine(28, -40, -48, 46, 18, .7), s)).join('') },

  karneval: { view: [-35, -240, 1400], lift: 34, front: () => {
    const curl = (x, y, r, name, turn) => at(x, y, turn, form(`M${-r} 0C${-r * 1.02} ${-r * .62} ${-r * .5} ${-r * 1.04} ${r * .05} ${-r}C${r * .7} ${-r * .95} ${r * 1.05} ${-r * .4} ${r} ${r * .12}C${r * .92} ${r * .72} ${r * .4} ${r * 1.02} ${-r * .1} ${r * .98}C${-r * .66} ${r * .9} ${-r * .98} ${r * .5} ${-r} 0Z`, tone(name, 1),
      p(`M${r * .2} ${-r * 1.1}C${r * .75} ${-r * .3} ${r * .5} ${r * .55} ${-r * .6} ${r * .72}C${-r * .1} ${r * 1.2} ${r * 1.2} ${r * 1.1} ${r * 1.2} 0Z`, tones[name][2], 'opacity=".8"')
      + p(`M${-r * .78} ${r * .18}C${-r * .8} ${-r * .55} ${-r * .2} ${-r * .86} ${r * .36} ${-r * .6}C${-r * .15} ${-r * .6} ${-r * .55} ${-r * .3} ${-r * .78} ${r * .18}Z`, tones[name][0])
      + p(`M${-r * .32} ${r * .28}C${-r * .42} ${-r * .2} ${r * .1} ${-r * .42} ${r * .38} ${-r * .08}C${r * .05} ${-r * .2} ${-r * .2} 0 ${-r * .32} ${r * .28}Z`, tones[name][3], 'opacity=".6"')));
    return castShadow('M330 200C480 330 800 330 950 190C960 300 860 350 640 362C440 350 330 310 330 200Z')
      + [[150, 455, 104, 'gold', 20], [1125, 445, 104, 'green', -10], [205, 300, 126, 'red', 0], [1075, 288, 126, 'teal', 20], [295, 145, 140, 'gold', -20], [985, 135, 140, 'red', 10],
        [435, 20, 146, 'green', 0], [845, 12, 146, 'gold', 30], [640, -45, 152, 'teal', -10], [400, 205, 108, 'plum', 10], [885, 198, 108, 'plum', -25], [520, 175, 112, 'red', 25], [765, 170, 112, 'green', 0], [642, 160, 112, 'gold', -15]].map(c => curl(...c)).join('')
      + `<ellipse cx="706" cy="656" rx="128" ry="122" fill="${tones.brown[2]}"/>` + form('M590 655C588 585 640 545 706 545C776 545 824 590 822 656C820 724 770 766 704 766C640 766 592 722 590 655Z', tone('red', 1),
        p('M760 540C800 640 750 730 610 730L620 800H860V560Z', tones.red[2], 'opacity=".85"') + p('M810 600C800 690 750 740 660 752L700 800L860 760Z', tones.red[3], 'opacity=".6"')) + shine(622, 640, -52, 100, 40); } },

  ostern: { view: [-35, -285, 1400], behind: (() => {
    const left = 'M478 300C400 190 318 60 322-90C326-200 388-268 452-236C540-190 596 60 600 290Z';
    const right = 'M700 290C690 120 730-60 812-150C860-204 930-212 985-168C1060-108 1120-20 1142 62C1070 40 990 42 938 24C920 130 876 220 812 300Z';
    return form(left, tone('cream', 1), p('M440-250C530-120 560 100 540 320H640V-200Z', tones.cream[2]) + p('M500-190C570-20 590 140 580 320H640V-100Z', tones.cream[3], 'opacity=".7"')
        + p('M508 300C420 180 366 40 372-80C378-160 420-196 452-160C512-90 540 120 545 300Z', tone('rose', 0)) + p('M452-160C512-90 540 120 545 300H500C500 130 480-40 430-178Z', tones.rose[1], 'opacity=".75"') + p('M340 40C325-80 350-190 420-225C370-150 352-60 358 60Z', '#fffdf8'))
      + form(right, tone('cream', 1), p('M742 300C735 130 770-10 838-96C880-140 930-130 950-90C900 0 870 160 790 300Z', tone('rose', 0)) + p('M800 300C850 190 880 60 950-90C930 0 930 20 938 24C920 130 876 220 812 300Z', tones.rose[1], 'opacity=".8"')
        + p('M812-150C910-130 960-60 938 24C990 42 1070 40 1142 62L1160-200L900-260Z', tone('cream', 1)) + p('M938 24C965-20 965-75 930-110C1010-70 1090-10 1142 62C1070 40 990 42 938 24Z', tones.cream[2]) + p('M938 24C990 0 1070 10 1142 62C1070 40 990 42 938 24Z', tones.cream[3]) + p('M850-170C910-200 980-160 1030-100C970-140 910-150 850-170Z', '#fffdf8')); })(),
    front: () => leaf(352, 262, 195, 130) + leaf(430, 190, 250, 118) + leaf(480, 262, 20, 120) + flower(345, 212, 96, 'gold', 'brown', 20) + flower(452, 238, 112, 'cream', 'gold', -12) },

  sommer: { view: close, front: () => castShadow('M330 430C440 400 560 440 640 480C720 430 880 380 975 410C985 560 910 640 830 640C740 630 690 570 655 530C620 620 540 670 460 664C370 640 330 560 330 430Z')
      + p('M350 424C300 398 250 392 190 398C240 412 300 446 346 484Z', tone('brown', 3)) + p('M955 396C1000 368 1040 362 1092 368C1046 384 1000 414 962 452Z', tone('brown', 3))
      + p('M560 424C610 396 690 392 742 412L736 474C700 444 640 446 594 486Z', tone('brown', 2)) + p('M585 424C625 404 680 402 720 412C680 412 630 420 592 438Z', tones.brown[0])
      + [['M326 408C410 372 545 380 622 426C640 520 590 634 470 640C360 640 312 530 326 408Z', 'M352 428C424 400 530 406 596 444C606 520 566 608 470 612C380 610 342 524 352 428Z', 352, 560],
        ['M694 412C770 366 890 352 972 380C992 490 950 600 850 612C740 616 690 520 694 412Z', 'M720 426C788 388 884 378 948 400C960 486 924 576 846 584C760 586 718 510 720 426Z', 720, 540]].map(([frame, lens, x, y]) =>
        p(frame, tone('brown', 2)) + form(lens, gradient('#3b1712', '#e0762c', 80), p(`M${x - 20} ${y - 20}C${x + 80} ${y - 70} ${x + 170} ${y - 20} ${x + 270} ${y - 70}V${y + 90}H${x - 20}Z`, '#f8b04c', 'opacity=".5"')
          + p(`M${x + 50} ${y + 40}C${x + 62} ${y - 40} ${x + 100} ${y - 110} ${x + 160} ${y - 180}H${x + 232}C${x + 170} ${y - 110} ${x + 130} ${y - 30} ${x + 112} ${y + 60}Z`, '#ffe7bf', 'opacity=".5"') + p(`M${x + 140} ${y + 60}C${x + 150} ${y - 20} ${x + 190} ${y - 100} ${x + 246} ${y - 180}H${x + 268}C${x + 220} ${y - 100} ${x + 180} ${y - 30} ${x + 166} ${y + 60}Z`, '#ffe7bf', 'opacity=".4"'))).join('')
      + p('M330 440C336 412 345 404 420 394C470 388 520 392 560 402C480 400 390 410 330 440Z', tones.brown[0]) + p('M700 430C760 384 850 368 920 376C840 384 760 398 700 430Z', tones.brown[0]) },

  oktoberfest: { view: [-20, -215, 1340], lift: 34, front: () => castShadow('M285 290C480 380 800 380 1000 280C960 360 820 408 640 412C460 408 330 370 285 290Z')
      + form('M842 226C850 110 900-30 1030-120C1066-144 1108-158 1146-160C1150-96 1128-40 1096 6L1066 4L1076 36C1020 110 950 180 866 250Z', tone('red', 1),
        p('M850 236C900 120 990-20 1146-160C1170-60 1120 100 866 260Z', tones.red[2]) + p('M1030-130C1066-110 1100-60 1104 10L1180-40V-190Z', tones.brown[1]) + p('M860 190C880 80 940-30 1030-96C970-10 910 90 860 190Z', tones.red[0]))
      + p('M836 262C890 110 990-30 1120-140C1010-10 920 120 856 262Z', tones.cream[1])
      + form('M392 262C372 110 408-40 486-104C548-150 604-112 640-76C690-124 770-142 822-82C882 0 908 130 890 262Z', tone('green', 1),
        p('M640-76C690-124 770-142 822-82C882 0 908 130 890 262H760C800 130 750 0 640-76Z', tones.green[2]) + p('M800-120C840 20 850 150 815 262H920V-60Z', tones.green[3], 'opacity=".75"')
        + p('M640-76C600 0 590 90 606 200C640 110 665 20 640-76Z', tones.green[3], 'opacity=".8"') + p('M415 190C405 70 440-50 510-92C470-10 452 80 462 200Z', tones.green[0]))
      + form('M380 172C520 232 760 232 900 168L906 262C760 322 520 322 376 264Z', tone('brown', 1), p('M700 160C740 220 740 270 700 330H920V150Z', tones.brown[2]))
      + Array.from({ length: 11 }, (_, i) => { const t = i / 10, x = 405 + t * 470, y = 222 + Math.sin(t * Math.PI) * 42; return lock(x - 22, y + 16, -38 - (t - .5) * 22, 64, 34, 6, tones.gold[t > .62 ? 2 : 1]); }).join('')
      + form('M205 300C262 236 330 224 386 244C530 298 752 298 898 240C970 222 1040 232 1088 288C1000 376 830 402 640 404C450 402 300 384 205 300Z', tone('green', 1),
        p('M205 300C330 366 480 372 640 372C830 370 980 350 1088 288V420H205Z', tones.green[2]) + p('M700 404C860 380 980 340 1088 288V420Z', tones.green[3]) + p('M245 290C290 252 340 246 380 262C430 282 480 294 540 300C430 312 320 310 245 290Z', tones.green[0])) },

  halloween: { view: [-35, -262, 1385], behind: (() => { const wing = 'M0 20C-20-10-50-20-70-60C-110-50-150-40-190 10C-150 0-125 15-118 50C-90 25-60 35-52 70C-35 50-15 55 0 85C15 55 35 50 52 70C60 35 90 25 118 50C125 15 150 0 190 10C150-40 110-50 70-60C50-20 20-10 0 20Z';
      const bat = (x, y, a, s) => at(x, y, a, form(wing, tone('plum', 2), p('M0 0C40 20 120 0 190 10V90H0Z', tones.plum[3])) + p('M-20 30C-24 0-20-16-16-32L-4-14H4L16-32C20-16 24 0 20 30C12 60-12 60-20 30Z', tones.plum[3]), s);
      return bat(185, 5, -12, .78) + bat(1150, 60, 14, .58); })(),
    lift: 34, front: () => castShadow('M215 310C430 400 850 400 1070 300C1010 390 830 424 640 428C450 424 280 396 215 310Z')
      + form('M402 268C460 150 480 10 560-86C630-172 740-226 862-196C800-176 770-138 786-84C812 40 850 160 888 264C760 330 520 330 402 268Z', tone('plum', 1),
        p('M862-196C800-176 770-138 786-84C812 40 850 160 888 264L740 330C760 160 720 20 640-50C690-130 770-180 862-196Z', tones.plum[2]) + p('M786-84C812 40 850 160 888 264L815 330C820 180 790 40 720-70C740-120 770-130 786-84Z', tones.plum[3], 'opacity=".85"')
        + p('M440 268C500 150 520 30 600-60C570 50 540 160 530 300Z', tones.plum[0], 'opacity=".8"') + p('M560 60C620 90 690 80 750 30C710 110 630 130 548 110Z', tones.plum[3], 'opacity=".6"'))
      + form('M432 188C560 242 740 242 858 180L896 276C750 340 530 340 392 276Z', tone('orange', 1), p('M700 190C740 250 735 300 710 340H910V160Z', tones.orange[2]) + p('M415 240C440 226 450 210 460 205C500 224 540 232 590 236C520 250 460 250 415 240Z', tones.orange[0]))
      + `<path d="M582 226C620 234 664 234 700 226L706 318C664 326 618 326 576 318Z" fill="none" stroke="${tones.gold[2]}" stroke-width="30" stroke-linejoin="round"/><path d="M582 222C620 230 664 230 700 222L704 268M582 222L578 300" fill="none" stroke="${tones.gold[0]}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/>`
      + form('M120 330C200 250 310 238 396 262C540 318 750 318 890 258C985 234 1095 244 1168 318C1100 344 1060 352 1020 372C900 408 780 420 640 422C490 420 370 410 262 380C220 356 180 344 120 330Z', tone('plum', 1),
        p('M120 330C300 384 470 390 640 390C850 388 1010 372 1168 318V440H120Z', tones.plum[2]) + p('M690 424C880 404 1040 372 1168 318V440Z', tones.plum[3]) + p('M180 318C240 268 320 262 380 282C430 300 490 312 560 318C430 336 290 340 180 318Z', tones.plum[0])) },

  weihnachten: { view: [-15, -210, 1335], lift: 34, front: () => castShadow('M330 300C480 372 800 372 950 296C940 360 820 400 640 404C470 400 345 370 330 300Z')
      + form('M388 280C392 130 462-30 596-106C736-184 900-150 990-30C1046 48 1070 130 1056 226L984 214C974 136 940 84 874 56C908 120 912 200 902 280Z', tone('red', 1),
        p('M874 56C800 34 730-10 680-74C742 50 772 160 752 300H910C920 200 908 120 874 56Z', tones.red[2]) + p('M874 56C836 62 806 84 792 118C832 150 850 216 842 300H920C920 190 908 120 874 56Z', tones.red[3], 'opacity=".9"')
        + p('M874 56C940 48 1020 100 1056 226L984 214C974 136 940 84 874 56Z', tones.red[3]) + p('M760-140C870-130 980-50 1010 80C960 10 880-20 810-30C780-60 765-100 760-140Z', tones.red[2], 'opacity=".55"')
        + p('M424 270C430 130 500-10 618-78C548 10 500 120 494 270Z', tones.red[0]) + p('M560 270C572 170 612 80 676 30C640 110 628 190 634 280Z', tones.red[2], 'opacity=".75"'))
      + pompom(1022, 250, 92, 'cream') + trim([372, 284], [640, 352], [908, 276], 96, 'cream', 8) },

  geburtstag: { view: headroom, behind: `<path d="M150 190C120 280 190 330 170 440" fill="none" stroke="${tones.brown[0]}" stroke-width="11" stroke-linecap="round"/>` + form('M138 196C60 150 12 70 22-20C32-112 92-160 162-152C240-142 284-76 272 16C262 104 208 166 138 196Z', tone('rose', 1),
        p('M210-150C240-20 190 110 80 170L150 220L300 100V-120Z', tones.rose[2], 'opacity=".85"') + p('M262-60C256 60 206 140 130 190L240 180L300 20Z', tones.rose[3], 'opacity=".5"')) + p('M138 190L108 232C128 226 150 228 172 236Z', tones.rose[2]) + shine(56, 10, -62, 120, 36)
      + [[1010, -60, 30, 78, 'gold'], [1120, -120, 110, 72, 'teal'], [1205, -10, 60, 78, 'rose'], [1075, 50, -30, 72, 'rose'], [1175, 100, 15, 76, 'gold'], [1265, 130, 120, 62, 'teal'], [965, 55, 100, 54, 'teal']].map(([x, y, a, l, n]) => lock(x, y, a, l, 34, 16, tone(n, 1))).join(''),
    lift: 34, front: () => foreheadShadow + at(0, 0, -3, striped('teal', 'gold'))
      + trim([408, 268], [635, 352], [872, 244], 72, 'rose', 8) + pompom(633, -152, 82, 'rose') },

  hundegeburtstag: { view: [-35, -250, 1380], lift: 34, front: () => foreheadShadow
      + p('M384 130C520 70 760 70 896 130C890 210 760 236 640 236C520 236 390 210 384 130Z', tones.gold[3])
      + form('M396 300C372 180 352 60 330-50C392 0 440 50 486 112C548 40 600-40 640-130C682-40 734 40 796 112C842 50 890 0 952-50C930 60 910 180 886 300C760 362 520 362 396 300Z', tone('gold', 1),
        p('M640-130C682-40 734 40 796 112C842 50 890 0 952-50C930 60 910 180 886 300L720 360C760 180 720 20 640-130Z', tones.gold[2], 'opacity=".8"') + p('M952-50C930 60 910 180 886 300L800 350C860 220 900 80 952-50Z', tones.gold[3], 'opacity=".75"') + p('M796 112C760 180 750 270 756 360H700C700 260 730 170 796 112Z', tones.gold[3], 'opacity=".35"')
        + p('M345-20C400 60 440 170 450 320L390 300Z', tones.gold[0]) + p('M632-90C610 20 560 100 506 150C560 130 620 70 648 0Z', tones.gold[0]))
      + form('M384 244C520 306 760 306 898 244L888 330C760 392 520 392 394 330Z', tone('gold', 1), p('M390 296C520 352 760 352 892 292L880 400H400Z', tones.gold[2]) + p('M710 290C750 320 740 360 720 390H900V240Z', tones.gold[3], 'opacity=".5"') + p('M392 256C480 290 560 302 640 300C540 320 450 306 392 282Z', tones.gold[0]))
      + gem(335, -62, 42, 'rose') + gem(640, -138, 46, 'teal') + gem(947, -62, 42, 'rose') + gem(480, 316, 30, 'teal') + gem(640, 336, 34, 'rose') + gem(802, 316, 30, 'teal')
      + at(640, 158, 0, p('M0-12C34-12 62 30 52 54C40 78 18 62 0 62C-18 62-40 78-52 54C-62 30-34-12 0-12Z', tone('brown', 1)) + [[-66, -6, -28], [-27, -44, -8], [27, -44, 8], [66, -6, 28]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="21" ry="30" transform="rotate(${a} ${x} ${y})" fill="${tone('brown', 1)}"/>`).join('')) },

  jahrestag: { view: [15, -10, 1230], front: () => castShadow('M270 330C420 250 520 240 640 250C770 240 880 250 1010 320C900 320 780 320 640 325C500 330 380 340 270 330Z')
      + [[262, 300, 160], [330, 215, 205], [330, 370, 100], [400, 160, 235], [540, 110, 240], [560, 250, 110], [735, 105, 300], [730, 250, 70], [870, 150, 305], [945, 205, 335], [950, 365, 80], [1015, 295, 20]].map(([x, y, a]) => leaf(x, y, a, 125)).join('')
      + flower(300, 318, 96, 'rose', 'gold', 15) + flower(978, 312, 96, 'rose', 'gold', -20) + flower(425, 218, 112, 'cream', 'gold', -10) + flower(855, 212, 112, 'cream', 'gold', 24) + flower(640, 168, 138, 'red', 'gold', 0)
      + `<path d="M385 800C500 915 760 925 895 780" fill="none" stroke="${tones.brown[2]}" stroke-width="30" stroke-linecap="round"/><path d="M430 838C530 904 640 912 730 894" fill="none" stroke="${tones.brown[0]}" stroke-width="9" stroke-linecap="round"/>`
      + strands([[352, 770, 62, 118, 84, 20, 2], [392, 800, 58, 112, 80, 22, 1], [436, 826, 62, 96, 66, 18, 2], [922, 750, 112, 122, 84, -20, 2], [884, 784, 116, 112, 80, -22, 1], [842, 812, 112, 98, 66, -18, 2]])
      + `<circle cx="650" cy="905" r="24" fill="none" stroke="${tones.gold[1]}" stroke-width="13"/>` + at(650, 1020, -4, form(heart, tone('red', 1), p('M-20 110C60 50 80-20 50-110H150V120Z', tones.red[2], 'opacity=".9"') + p('M10 110C80 50 112-10 96-92H150V120Z', tones.red[3], 'opacity=".6"')) + shine(-88, -20, -60, 70, 28), 1.12) },
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage();
// Cut the head out of its plain background, so things can sit behind it.
const head = await page.evaluate(async source => {
  const image = new Image(); image.src = source; await image.decode();
  const w = image.width, h = image.height;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, w, h), d = pixels.data, bg = [254, 244, 222];
  const distance = i => Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]);
  const outside = new Uint8Array(w * h), stack = [0]; outside[0] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % w;
    for (const n of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
      if (n >= 0 && n < w * h && !outside[n] && distance(n) < 26) { outside[n] = 1; stack.push(n); }
  }
  const alpha = new Uint8ClampedArray(w * h).fill(255);
  for (let i = 0; i < w * h; i++) {
    if (outside[i]) { alpha[i] = 0; continue; }
    // Anti-aliased rim: compare with the solid colour a few pixels further in.
    const x = i % w, y = (i - x) / w; let edge = false, solid = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const n = (y + dy) * w + x + dx;
      if (n < 0 || n >= w * h) continue;
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3 && outside[n]) edge = true;
      solid = Math.max(solid, distance(n));
    }
    if (edge) alpha[i] = 255 * Math.min(1, distance(i) / (solid * .92));
  }
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i] / 255; d[i * 4 + 3] = alpha[i];
    if (a > 0 && a < 1) for (let c = 0; c < 3; c++) d[i * 4 + c] = (d[i * 4 + c] - bg[c] * (1 - a)) / a;
  }
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}, dog);

const out = new URL('../public/dog/', import.meta.url);
await mkdir(out, { recursive: true });
for (const [name, { view: [x, y, size], behind = '', lift = 0, original = false, front }] of Object.entries(drawings)) {
  const art = front();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="${x} ${y} ${size} ${size}"><defs>${defs}</defs>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fef4de"/>${behind}<image href="${original ? dog : head}" width="1254" height="1254"/><g transform="translate(0 ${-lift})">${art}</g></svg>`;
  const data = await page.evaluate(async ({ svg, size }) => {
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    canvas.getContext('2d').drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/webp', .96).split(',')[1];
  }, { svg, size: SIZE });
  await writeFile(new URL(name + '.webp', out), Buffer.from(data, 'base64'));
}
await browser.close();
