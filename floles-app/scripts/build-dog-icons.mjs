// Draws the seasonal accessories over public/dog-icon.png and writes the
// small header icons to public/dog/. Only needed after changing a drawing:
//   node scripts/build-dog-icons.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const SIZE = 192; // 56 px in the settings at 3x
const dog = (await readFile(new URL('../public/dog-icon.png', import.meta.url))).toString('base64');

// All coordinates are pixels of the 1254 x 1254 original. `view` is the visible
// square [x, y, size]; hats need headroom above the original image.
const hat = [-10, -215, 1370];
const face = [75, 60, 1100];
const star = (x, y, r, fill) => `<path fill="${fill}" d="M${x} ${y - r}Q${x + r * .15} ${y - r * .15} ${x + r} ${y}Q${x + r * .15} ${y + r * .15} ${x} ${y + r}Q${x - r * .15} ${y + r * .15} ${x - r} ${y}Q${x - r * .15} ${y - r * .15} ${x} ${y - r}Z"/>`;
const heart = (x, y, s, attrs) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 95C-60 50-105 15-105-35C-105-75-78-98-50-98C-25-98-8-82 0-62C8-82 25-98 50-98C78-98 105-75 105-35C105 15 60 50 0 95Z" ${attrs}/>`;
const flower = (x, y, r, petal, core) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="${-r * .62}" r="${r * .5}" fill="${petal}" transform="rotate(${a})"/>`).join('')}<circle r="${r * .36}" fill="${core}"/></g>`;

const icons = {
  silvester: { view: hat, art: `
    <path d="M385 265L640-175L895 265Q640 340 385 265Z" fill="#f0b92d"/>
    <path d="M640-175L895 265Q830 285 760 294Z" fill="#cf8f14"/>
    <path d="M463 130L545-10L800 285Q735 297 665 300Z" fill="#fff0b3" opacity=".75"/>
    <path d="M372 262Q640 345 908 262L900 322Q640 400 380 322Z" fill="#34406f"/>
    <circle cx="640" cy="-150" r="58" fill="#34406f"/>
    ${star(190, 20, 105, '#e0a11b')}${star(1090, -20, 125, '#e0a11b')}${star(1190, 170, 62, '#34406f')}${star(90, 190, 55, '#34406f')}` },
  valentin: { view: face, art: `
    <path d="M585 462Q632 420 690 455" fill="none" stroke="#b51f3f" stroke-width="34"/>
    <path d="M345 440L215 400M955 430L1060 395" stroke="#b51f3f" stroke-width="34" stroke-linecap="round"/>
    ${heart(475, 490, 1.5, 'fill="#ef4565" fill-opacity=".93" stroke="#b51f3f" stroke-width="20"')}
    ${heart(818, 480, 1.5, 'fill="#ef4565" fill-opacity=".93" stroke="#b51f3f" stroke-width="20"')}
    <path d="M385 440Q395 395 435 390M730 430Q740 385 780 380" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" opacity=".85"/>` },
  karneval: { view: [-10, -170, 1330], art: `
    ${[[250, 300, 125, '#e53b4e'], [170, 440, 105, '#f6b829'], [1030, 290, 125, '#3d7fd9'], [1110, 430, 105, '#35a86b'],
      [330, 150, 140, '#f6b829'], [950, 140, 140, '#e53b4e'], [470, 45, 145, '#35a86b'], [815, 40, 145, '#f6b829'], [642, 0, 150, '#3d7fd9'],
      [500, 185, 105, '#e53b4e'], [790, 180, 105, '#35a86b'], [645, 165, 110, '#f6b829']]
      .map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x - r * .5} ${y + r * .1}A${r * .5} ${r * .5} 0 1 1 ${x + r * .3} ${y + r * .4}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="20" stroke-linecap="round"/>`).join('')}
    <circle cx="705" cy="655" r="122" fill="#e3263b"/><ellipse cx="665" cy="610" rx="36" ry="26" fill="#fff" opacity=".75"/>` },
  ostern: { view: [-45, -290, 1390], art: `
    <g transform="rotate(-10 480 250)"><path d="M480 285C330 170 330-250 455-265C590-275 625 130 560 275Z" fill="#fffaf3" stroke="#d9c3b2" stroke-width="14"/><path d="M485 235C400 130 400-165 458-178C530-185 560 110 525 232Z" fill="#f4a3b4"/></g>
    <g transform="rotate(12 800 250)"><path d="M800 285C950 170 950-250 825-265C690-275 655 130 720 275Z" fill="#fffaf3" stroke="#d9c3b2" stroke-width="14"/><path d="M795 235C880 130 880-165 822-178C750-185 720 110 755 232Z" fill="#f4a3b4"/></g>
    <path d="M395 290Q640 190 890 285" fill="none" stroke="#8cc49a" stroke-width="44" stroke-linecap="round"/>
    ${flower(420, 285, 72, '#fff', '#f2b632')}${flower(865, 282, 72, '#f7d558', '#dd7f27')}` },
  sommer: { view: face, art: `
    <path d="M335 420L205 390M965 410L1070 380" stroke="#1d2433" stroke-width="36" stroke-linecap="round"/>
    <path d="M320 395Q490 360 640 405Q800 355 975 385Q985 590 855 605Q715 612 680 470Q645 440 612 472Q580 625 440 622Q315 612 320 395Z" fill="#1d2433"/>
    <path d="M350 425Q480 395 590 430Q570 590 445 592Q350 585 350 425Z" fill="#2c6f9c"/><path d="M705 425Q820 390 945 415Q950 570 850 577Q735 575 705 425Z" fill="#2c6f9c"/>
    <path d="M385 560L470 412L530 414L425 588ZM745 535L830 404L885 405L785 565Z" fill="#a9e0f2" opacity=".75"/>` },
  oktoberfest: { view: hat, art: `
    <path d="M845 190C860 30 930-130 1060-190C1075-60 1000 110 890 215Z" fill="#fffaf0" stroke="#cdbda3" stroke-width="12"/><path d="M868 200Q930 20 1040-150" fill="none" stroke="#b9a684" stroke-width="12"/>
    <path d="M395 235Q400-40 510-85Q580-105 640-60Q720-115 790-75Q880-20 890 235Z" fill="#4f7a4b"/><path d="M640-60Q720-115 790-75Q880-20 890 235L760 250Q770 40 640-60Z" fill="#3b5f39"/>
    <path d="M390 150Q640 215 888 150L895 245Q640 305 385 245Z" fill="#f6eedc"/><path d="M430 160l50 50-40 48-50-50ZM550 180l50 48-45 48-50-50ZM675 183l50 46-45 48-50-48ZM800 170l48 44-45 50-48-46Z" fill="#3e85c6"/>
    <path d="M235 265Q310 215 395 232Q640 295 890 232Q975 215 1045 265Q930 372 640 372Q350 372 235 265Z" fill="#5d8d58"/><path d="M235 265Q350 335 640 335Q930 335 1045 265Q930 372 640 372Q350 372 235 265Z" fill="#345532"/>` },
  halloween: { view: hat, art: `
    <path d="M405 255Q500 60 560-95Q620-205 800-185Q730-130 745-50Q790 100 885 255Z" fill="#3c2a5c"/><path d="M800-185Q730-130 745-50Q790 100 885 255L735 270Q700 60 660-60Q690-150 800-185Z" fill="#2a1c43"/>
    <path d="M437 190Q640 245 857 190L890 262Q640 330 400 262Z" fill="#f08a24"/>
    <path d="M165 290Q270 215 403 245Q640 310 885 245Q1020 215 1115 290Q960 385 640 385Q320 385 165 290Z" fill="#4b3573"/><path d="M165 290Q320 345 640 345Q960 345 1115 290Q960 385 640 385Q320 385 165 290Z" fill="#2a1c43"/>
    <rect x="583" y="198" width="118" height="106" rx="14" fill="none" stroke="#ffd34f" stroke-width="26"/>
    <path transform="translate(190 15)" d="M0 30Q-30-20-120-25Q-85 5-90 50Q-55 30-35 62Q-15 50 0 80Q15 50 35 62Q55 30 90 50Q85 5 120-25Q30-20 18 22L12 5L0 15L-12 5Z" fill="#2a1c43"/>` },
  weihnachten: { view: hat, art: `
    <path d="M385 255Q440-85 690-150Q930-165 1040 90Q1060 150 1058 195L985 190Q950 75 850 45Q905 150 905 255Z" fill="#d22f38"/>
    <path d="M850 45Q905 150 905 255L770 262Q780 90 690-20Q780 0 850 45Z" fill="#a81f2b"/><path d="M850 45Q950 75 985 190L1058 195Q1060 150 1040 90Q960 30 850 45Z" fill="#a81f2b"/>
    <circle cx="1025" cy="235" r="82" fill="#fffdf8"/><path d="M1097 200A82 82 0 0 1 965 292A100 100 0 0 0 1097 200Z" fill="#dfd6cb"/>
    <path d="M375 205Q640 130 910 205A65 65 0 0 1 895 335Q640 265 385 335A65 65 0 0 1 375 205Z" fill="#fffdf8"/><path d="M322 285Q345 335 385 335Q640 265 895 335Q940 335 960 285Q930 302 895 297Q640 228 385 297Q345 302 322 285Z" fill="#dfd6cb"/>` },
  geburtstag: { view: hat, art: `
    <clipPath id="c"><path d="M400 265L640-145L880 265Q640 335 400 265Z"/></clipPath>
    <g clip-path="url(#c)"><rect x="380" y="-180" width="520" height="520" fill="#38a3a5"/><path d="M350 130L900-130V-20L350 240ZM350 340L900 80V190L350 450Z" fill="#ffd34f"/><path d="M640-145L880 265V340H760Z" fill="#14505a" opacity=".22"/></g>
    ${[395, 493, 591, 689, 787, 885].map((x, i) => `<circle cx="${x}" cy="${[278, 302, 313, 313, 302, 278][i]}" r="53" fill="#f25f7a"/>`).join('')}
    <circle cx="640" cy="-130" r="72" fill="#f25f7a"/>
    <path d="M135 210Q110 320 150 420" fill="none" stroke="#9c6b5c" stroke-width="12"/><ellipse cx="140" cy="60" rx="112" ry="138" fill="#8b5fbf"/><path d="M140 190l-26 36h52Z" fill="#8b5fbf"/><ellipse cx="102" cy="10" rx="24" ry="42" fill="#fff" opacity=".5" transform="rotate(20 102 10)"/>
    <path d="M1050-90l55 25-25 52-55-25ZM1210 60l50-28 27 50-50 28Z" fill="#38a3a5"/><circle cx="1165" cy="-90" r="32" fill="#f25f7a"/><circle cx="1070" cy="75" r="30" fill="#ffd34f"/>` },
  hundegeburtstag: { view: [20, -155, 1310], art: `
    <path d="M385 265L345-45L500 95L640-120L780 95L935-45L895 265Q640 340 385 265Z" fill="#f4bd32"/><path d="M640-120L780 95L935-45L895 265Q820 290 740 298Z" fill="#dc9a1c"/>
    <path d="M382 235Q640 310 898 235L888 325Q640 398 392 325Z" fill="#ffd869"/>
    <circle cx="345" cy="-50" r="42" fill="#e5405e"/><circle cx="640" cy="-112" r="42" fill="#3d7fd9"/><circle cx="935" cy="-50" r="42" fill="#e5405e"/>
    <g fill="#8a4b12"><ellipse cx="640" cy="215" rx="52" ry="42"/><circle cx="572" cy="165" r="23"/><circle cx="615" cy="130" r="24"/><circle cx="665" cy="130" r="24"/><circle cx="708" cy="165" r="23"/></g>
    <circle cx="480" cy="308" r="27" fill="#3d7fd9"/><circle cx="640" cy="328" r="30" fill="#e5405e"/><circle cx="800" cy="308" r="27" fill="#3d7fd9"/>` },
  jahrestag: { view: [25, 10, 1220], art: `
    <path d="M290 330Q400 180 640 165Q890 180 985 325" fill="none" stroke="#5f9a63" stroke-width="42" stroke-linecap="round"/>
    ${[[255, 300, -60], [360, 190, -45], [560, 110, -20], [740, 110, 20], [920, 185, 45], [1020, 300, 60]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="66" fill="#78b57a" transform="rotate(${a} ${x} ${y})"/>`).join('')}
    ${flower(300, 325, 88, '#f7a8b8', '#f7d558')}${flower(455, 215, 104, '#fff', '#f2b632')}${flower(645, 170, 122, '#ea5573', '#ffe08a')}${flower(835, 212, 104, '#fff', '#f2b632')}${flower(980, 322, 88, '#f7a8b8', '#f7d558')}
    ${heart(640, 1010, 1.55, 'fill="#dc3553"')}<path d="M525 945Q535 900 575 893" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round" opacity=".7"/>` },
};

const out = new URL('../public/dog/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage();
for (const [name, { view: [x, y, size], art }] of Object.entries(icons)) {
  // The mask fades out the original's background so its square edge stays invisible.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE * 2}" height="${SIZE * 2}" viewBox="${x} ${y} ${size} ${size}">
    <defs><filter id="b"><feGaussianBlur stdDeviation="18"/></filter><mask id="m"><rect x="55" y="55" width="1144" height="1144" rx="120" fill="#fff" filter="url(#b)"/></mask></defs>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff4df"/>
    <image href="data:image/png;base64,${dog}" width="1254" height="1254" mask="url(#m)"/>${art}</svg>`;
  const data = await page.evaluate(async ({ svg, size }) => {
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/webp', .9).split(',')[1];
  }, { svg, size: SIZE });
  await writeFile(new URL(name + '.webp', out), Buffer.from(data, 'base64'));
}
await browser.close();
