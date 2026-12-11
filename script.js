/**
 * ============================================================================
 * TunjukinBasa-AI - Core Logic (Computer Vision BISINDO + TTS & STT Medis)
 * ============================================================================
 * Indeks Landmark Tangan MediaPipe (21 Titik):
 * 0: WRIST (Pergelangan)
 * 1-4: THUMB (1: CMC, 2: MCP, 3: IP, 4: TIP/Ujung Ibu Jari)
 * 5-8: INDEX (5: MCP, 6: PIP, 7: DIP, 8: TIP/Ujung Telunjuk)
 * 9-12: MIDDLE (9: MCP, 10: PIP, 11: DIP, 12: TIP/Ujung Jari Tengah)
 * 13-16: RING (13: MCP, 14: PIP, 15: DIP, 16: TIP/Ujung Jari Manis)
 * 17-20: PINKY (17: MCP, 18: PIP, 19: DIP, 20: TIP/Ujung Kelingking)
 */

// --- Referensi Elemen DOM ---
const videoElement = document.getElementById('input-video');
const canvasElement = document.getElementById('output-canvas');
const canvasCtx = canvasElement.getContext('2d');
const cameraPlaceholder = document.getElementById('camera-placeholder');
const btnToggleCam = document.getElementById('btn-toggle-cam');
const statusDot = document.getElementById('ai-status-dot');
const statusText = document.getElementById('ai-status-text');
const handCountInfo = document.getElementById('hand-count-info');
const systemAlert = document.getElementById('system-alert');

const currentLetterEl = document.getElementById('current-letter');
const holdBarEl = document.getElementById('hold-bar');
const holdPercentEl = document.getElementById('hold-percent');

const translatedTextEl = document.getElementById('translated-text');
const btnSpace = document.getElementById('btn-space');
const btnBackspace = document.getElementById('btn-backspace');
const btnClear = document.getElementById('btn-clear');
const btnSpeak = document.getElementById('btn-speak');
const phraseButtons = document.querySelectorAll('.phrase-btn');

const btnMic = document.getElementById('btn-mic');
const medicTranscriptEl = document.getElementById('medic-transcript');

const btnGuide = document.getElementById('btn-guide');
const btnCloseGuide = document.getElementById('btn-close-guide');
const guideModal = document.getElementById('guide-modal');
const guideList = document.getElementById('guide-list');

// --- State Aplikasi ---
let camera = null;
let isCameraRunning = false;
let lastDetectedChar = '';
let holdStartTime = 0;
let charLocked = false;
const HOLD_DURATION_MS = 1500; // 1.5 detik menahan gestur untuk mengunci huruf

// Buffer riwayat koordinat untuk huruf dinamis/bergerak (J, R, Y, Z)
const MAX_TRAJECTORY_POINTS = 25;
let pinkyTrajectory = [];  // Untuk huruf J
let indexTrajectory = [];  // Untuk huruf Z
let wristTrajectory = [];  // Untuk huruf Y
let pinchHistory = [];     // Untuk huruf R (jentikan)

// --- Data Panduan Gestur BISINDO A-Z ---
const BISINDO_GUIDE = [
  { char: 'A', desc: '2 tangan: Ujung ibu jari & ujung telunjuk saling bertemu di atas membentuk atap segitiga, pangkal telapak berhadapan di bawah.' },
  { char: 'B', desc: '2 tangan: Satu tangan tegak vertikal, tangan lainnya menempel miring membentuk sisi atap segitiga.' },
  { char: 'C', desc: '1 tangan: Telunjuk melengkung di atas dan ibu jari melengkung di bawah membentuk huruf C.' },
  { char: 'D', desc: '2 tangan: Satu telunjuk tegak vertikal sebagai tiang, jari tangan lain menyentuh atas & bawah membentuk lengkungan D.' },
  { char: 'E', desc: '1 tangan: Jari-jari dijulurkan mendatar ke samping dengan sedikit tekukan menyerupai cabang E.' },
  { char: 'F', desc: '2 tangan: Satu tangan mendatar horizontal, telunjuk tangan lain tegak di bawah menopang palang F.' },
  { char: 'G', desc: '2 tangan: Kedua tangan mengepal/menggenggam dan saling mengait di bagian atas.' },
  { char: 'H', desc: '2 tangan berhadapan: Telunjuk kiri tegak, telunjuk & jari tengah kanan mendatar menyentuh tengah membentuk H.' },
  { char: 'I', desc: '1 tangan: Mengepal dengan hanya jari kelingking mengarah lurus ke atas.' },
  { char: 'J', desc: '1 tangan (Dinamis): Mulai dari pose I (kelingking ke atas), gerakkan melengkung ke bawah dan ke samping membentuk J.' },
  { char: 'K', desc: '2 tangan: Telunjuk kanan ke atas/depan disentuh jari tangan kiri membentuk sudut huruf K.' },
  { char: 'L', desc: '1 tangan: Ibu jari mendatar ke samping dan jari telunjuk tegak lurus ke atas (90 derajat).' },
  { char: 'M', desc: '2 tangan: Satu telapak terbuka bersentuhan dengan 3 jari tangan lainnya mengarah ke atas membentuk gelombang M.' },
  { char: 'N', desc: '2 tangan: Mirip M, namun menggunakan 2 jari yang mengarah ke atas.' },
  { char: 'O', desc: '1 tangan: Ujung telunjuk dan ibu jari bertemu membentuk lingkaran O, jari lainnya terangkat ke atas.' },
  { char: 'P', desc: '2 tangan: Satu jari berdiri tegak, tangan lainnya menyentuh bagian atas dan tengah membentuk setengah lingkaran P.' },
  { char: 'Q', desc: '2 tangan: Satu tangan membentuk lingkaran di atas, dihubungkan jari tangan lain menggantung di bawah sebagai ekor Q.' },
  { char: 'R', desc: '1 tangan (Dinamis): Ujung telunjuk dan ibu jari bertemu lalu melakukan gerakan singkat seperti menjentikkan jari.' },
  { char: 'S', desc: '2 tangan: Saling bertemu membentuk rangka/lengkungan S dengan ujung telunjuk dan ibu jari saling mengait.' },
  { char: 'T', desc: '2 tangan: Satu telunjuk tegak ke atas, telunjuk tangan lain diletakkan mendatar tepat di atas ujungnya membentuk T.' },
  { char: 'U', desc: '1 tangan: Jari telunjuk dan jari tengah mengacung rapat lurus ke atas.' },
  { char: 'V', desc: '1 tangan: Jari telunjuk dan jari tengah mengacung ke atas dan direnggangkan membentuk huruf V.' },
  { char: 'W', desc: '2 tangan: Diangkat dengan jari-jari terbuka ke atas membentuk puncak segitiga di tengah menyerupai W.' },
  { char: 'X', desc: '2 tangan: Kedua jari telunjuk saling menyilang di tengah membentuk tanda silang X.' },
  { char: 'Y', desc: '1 tangan (Dinamis): Ibu jari dan telunjuk melengkung di atas disertai gerakan turun vertikal membentuk Y.' },
  { char: 'Z', desc: '1 tangan (Dinamis): Jari telunjuk bergerak mengikuti lintasan zig-zag (kanan -> diagonal kiri bawah -> kanan) membentuk Z.' }
];

// Render Modal Panduan
BISINDO_GUIDE.forEach((item) => {
  const card = document.createElement('div');
  card.className = 'guide-card';
  card.innerHTML = `<strong>Huruf ${item.char}</strong><p>${item.desc}</p>`;
  guideList.appendChild(card);
});

btnGuide.addEventListener('click', () => guideModal.classList.remove('hidden'));
btnCloseGuide.addEventListener('click', () => guideModal.classList.add('hidden'));
guideModal.addEventListener('click', (e) => {
  if (e.target === guideModal) guideModal.classList.add('hidden');
});

// --- Helper Pesan Error / Alert ---
function showAlert(message) {
  systemAlert.textContent = message;
  systemAlert.classList.remove('hidden');
}

function hideAlert() {
  systemAlert.classList.add('hidden');
}

/**
 * ============================================================================
 * KALKULASI GEOMETRI & JARAK EUCLIDEAN (Untuk Kalibrasi Lapangan)
 * ============================================================================
 * Koordinat MediaPipe (x, y) berada pada rentang ter-normalisasi [0.0 s/d 1.0].
 * Nilai ambang batas (threshold) jarak seperti 0.06 atau 0.08 setara dengan
 * sekitar 6% - 8% dari lebar/tinggi frame kamera. Sesuaikan nilai ini jika
 * posisi pengguna terlalu dekat atau terlalu jauh dari kamera.
 */
function getEuclideanDistance(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.hypot(dx, dy);
}

// Mengecek apakah jari tertentu dalam posisi terbuka/lurus ke atas (y ujung < y sendi PIP)
function isFingerExtendedUp(lm, tipIdx, pipIdx) {
  return lm[tipIdx].y < lm[pipIdx].y - 0.02;
}

// Mengecek apakah jari dalam posisi terlipat/mengepal
function isFingerCurled(lm, tipIdx, pipIdx) {
  return lm[tipIdx].y > lm[pipIdx].y;
}

// Mengecek jari mengarah mendatar (horizontal)
function isFingerHorizontal(lm, tipIdx, mcpIdx) {
  const dx = Math.abs(lm[tipIdx].x - lm[mcpIdx].x);
  const dy = Math.abs(lm[tipIdx].y - lm[mcpIdx].y);
  return dx > dy * 1.3 && dx > 0.08;
}

// Mengecek apakah tangan membentuk sudut miring (seperti sisi atap segitiga)
function isHandSlanted(lm) {
  const dx = Math.abs(lm[12].x - lm[0].x);
  const dy = Math.abs(lm[12].y - lm[0].y);
  return dx > 0.06 && dy > 0.06 && Math.abs(dx - dy) < 0.12;
}

// Mengecek apakah tangan berdiri tegak vertikal
function isHandVertical(lm) {
  const dx = Math.abs(lm[12].x - lm[0].x);
  const dy = lm[0].y - lm[12].y;
  return dy > 0.15 && dx < 0.08;
}

// --- Manajemen Buffer Lintasan Gerakan (J, R, Y, Z) ---
function updateTrajectories(lm) {
  const now = Date.now();
  pinkyTrajectory.push({ x: lm[20].x, y: lm[20].y, t: now });
  indexTrajectory.push({ x: lm[8].x, y: lm[8].y, t: now });
  wristTrajectory.push({ x: lm[0].x, y: lm[0].y, t: now });

  const pinchDist = getEuclideanDistance(lm[4], lm[8]);
  pinchHistory.push({ dist: pinchDist, t: now });

  // Pertahankan data 1.2 detik terakhir
  const cutoff = now - 1200;
  pinkyTrajectory = pinkyTrajectory.filter((p) => p.t >= cutoff).slice(-MAX_TRAJECTORY_POINTS);
  indexTrajectory = indexTrajectory.filter((p) => p.t >= cutoff).slice(-MAX_TRAJECTORY_POINTS);
  wristTrajectory = wristTrajectory.filter((p) => p.t >= cutoff).slice(-MAX_TRAJECTORY_POINTS);
  pinchHistory = pinchHistory.filter((p) => p.t >= cutoff).slice(-MAX_TRAJECTORY_POINTS);
}

function clearTrajectories() {
  pinkyTrajectory = [];
  indexTrajectory = [];
  wristTrajectory = [];
  pinchHistory = [];
}

// Deteksi Gerakan Huruf J (Kelingking turun lalu melengkung ke samping)
function detectMotionJ() {
  if (pinkyTrajectory.length < 10) return false;
  const start = pinkyTrajectory[0];
  const mid = pinkyTrajectory[Math.floor(pinkyTrajectory.length / 2)];
  const end = pinkyTrajectory[pinkyTrajectory.length - 1];
  const dropY = mid.y - start.y;
  const curveX = Math.abs(end.x - mid.x);
  return dropY > 0.08 && curveX > 0.06;
}

// Deteksi Gerakan Huruf Z (Lintasan zig-zag: mendatar -> diagonal turun -> mendatar)
function detectMotionZ() {
  if (indexTrajectory.length < 12) return false;
  const p0 = indexTrajectory[0];
  const p1 = indexTrajectory[Math.floor(indexTrajectory.length * 0.33)];
  const p2 = indexTrajectory[Math.floor(indexTrajectory.length * 0.66)];
  const p3 = indexTrajectory[indexTrajectory.length - 1];

  const seg1X = Math.abs(p1.x - p0.x) > 0.07 && Math.abs(p1.y - p0.y) < 0.05;
  const seg2Diag = (p2.y - p1.y) > 0.06 && Math.abs(p2.x - p1.x) > 0.05;
  const seg3X = Math.abs(p3.x - p2.x) > 0.07 && Math.abs(p3.y - p2.y) < 0.05;
  return seg1X && seg2Diag && seg3X;
}

// Deteksi Gerakan Huruf Y (Tangan turun vertikal saat ibu jari & telunjuk terbuka)
function detectMotionY() {
  if (wristTrajectory.length < 8) return false;
  const start = wristTrajectory[0];
  const end = wristTrajectory[wristTrajectory.length - 1];
  return (end.y - start.y) > 0.1;
}

// Deteksi Gerakan Huruf R (Jentikan: ibu jari & telunjuk sempat menempel lalu menjauh cepat)
function detectMotionR() {
  if (pinchHistory.length < 6) return false;
  const minDist = Math.min(...pinchHistory.map((p) => p.dist));
  const latestDist = pinchHistory[pinchHistory.length - 1].dist;
  return minDist < 0.045 && latestDist > 0.09;
}

/**
 * ============================================================================
 * KLASIFIKASI GESTUR BISINDO (1 TANGAN & 2 TANGAN)
 * ============================================================================
 */
function classifyBisindoGesture(multiHandLandmarks) {
  if (!multiHandLandmarks || multiHandLandmarks.length === 0) {
    clearTrajectories();
    return '';
  }

  // --------------------------------------------------------------------------
  // KASUS 1: DETEKSI 2 TANGAN (A, B, D, F, G, H, K, M, N, P, Q, S, T, W, X)
  // --------------------------------------------------------------------------
  if (multiHandLandmarks.length >= 2) {
    // Urutkan tangan berdasarkan posisi X di layar agar konsisten (Tangan A & Tangan B)
    const hands = [...multiHandLandmarks].sort((a, b) => a[0].x - b[0].x);
    const h1 = hands[0];
    const h2 = hands[1];

    // Jarak antar titik kunci kedua tangan (Kalibrasi threshold: 0.065 - 0.09)
    const distThumbs = getEuclideanDistance(h1[4], h2[4]);
    const distIndexes = getEuclideanDistance(h1[8], h2[8]);
    const distWrists = getEuclideanDistance(h1[0], h2[0]);
    const distIndexCross = getEuclideanDistance(h1[6], h2[6]); // Sendi tengah telunjuk

    // 1. Huruf A: Ujung telunjuk bertemu di atas & ujung ibu jari bertemu membentuk atap segitiga
    if (distIndexes < 0.07 && distThumbs < 0.08 && h1[8].y < h1[4].y && distWrists > 0.12) {
      return 'A';
    }

    // 2. Huruf X: Kedua jari telunjuk tegak/miring dan saling menyilang di tengah
    if (
      isFingerExtendedUp(h1, 8, 6) &&
      isFingerExtendedUp(h2, 8, 6) &&
      distIndexCross < 0.055 &&
      distIndexes > 0.04
    ) {
      return 'X';
    }

    // 3. Huruf T: Satu telunjuk tegak ke atas, telunjuk lainnya mendatar tepat di atas ujungnya
    if (
      isFingerExtendedUp(h1, 8, 6) &&
      isFingerHorizontal(h2, 8, 5) &&
      getEuclideanDistance(h1[8], h2[6]) < 0.065
    ) {
      return 'T';
    }
    if (
      isFingerExtendedUp(h2, 8, 6) &&
      isFingerHorizontal(h1, 8, 5) &&
      getEuclideanDistance(h2[8], h1[6]) < 0.065
    ) {
      return 'T';
    }

    // 4. Huruf H: Telunjuk satu tangan tegak, telunjuk & jari tengah tangan lain mendatar menyentuh tengah
    if (
      isFingerExtendedUp(h1, 8, 6) &&
      isFingerHorizontal(h2, 8, 5) &&
      isFingerHorizontal(h2, 12, 9) &&
      getEuclideanDistance(h2[8], h1[6]) < 0.07
    ) {
      return 'H';
    }

    // 5. Huruf F: Satu tangan mengarah mendatar, telunjuk tangan lainnya tegak di bawah menopang
    if (
      isFingerHorizontal(h1, 8, 5) &&
      isFingerExtendedUp(h2, 8, 6) &&
      getEuclideanDistance(h2[8], h1[5]) < 0.07 &&
      h2[8].y >= h1[5].y - 0.03
    ) {
      return 'F';
    }

    // 6. Huruf M & N: Telapak satu tangan terbuka menyentuh 3 jari (M) atau 2 jari (N) tangan lain
    const h2OpenFingers = [
      isFingerExtendedUp(h2, 8, 6),
      isFingerExtendedUp(h2, 12, 10),
      isFingerExtendedUp(h2, 16, 14),
      isFingerExtendedUp(h2, 20, 18)
    ].filter(Boolean).length;

    const palmTouchDist = getEuclideanDistance(h1[9], h2[8]);
    if (palmTouchDist < 0.085 && isFingerExtendedUp(h1, 12, 10)) {
      if (h2OpenFingers === 3) return 'M';
      if (h2OpenFingers === 2) return 'N';
    }

    // 7. Huruf W: Kedua tangan diangkat dengan semua jari terbuka ke atas membentuk puncak W
    const h1AllOpen =
      isFingerExtendedUp(h1, 8, 6) &&
      isFingerExtendedUp(h1, 12, 10) &&
      isFingerExtendedUp(h1, 16, 14);
    const h2AllOpen =
      isFingerExtendedUp(h2, 8, 6) &&
      isFingerExtendedUp(h2, 12, 10) &&
      isFingerExtendedUp(h2, 16, 14);
    if (h1AllOpen && h2AllOpen && distThumbs < 0.09) {
      return 'W';
    }

    // 8. Huruf B: Satu tangan tegak vertikal, tangan lainnya menempel miring membentuk sisi atap
    if (
      (isHandVertical(h1) && isHandSlanted(h2) && getEuclideanDistance(h1[12], h2[12]) < 0.09) ||
      (isHandVertical(h2) && isHandSlanted(h1) && getEuclideanDistance(h1[12], h2[12]) < 0.09)
    ) {
      return 'B';
    }

    // 9. Huruf D & P: Satu telunjuk tegak vertikal, tangan lain menyentuh atas & tengah/bawah
    if (isFingerExtendedUp(h1, 8, 6) && getEuclideanDistance(h2[8], h1[8]) < 0.075) {
      // Jika jari tangan kedua menyentuh pangkal bawah telunjuk -> D; jika di tengah -> P
      if (getEuclideanDistance(h2[4], h1[5]) < 0.075) return 'D';
      if (getEuclideanDistance(h2[4], h1[6]) < 0.075) return 'P';
    }

    // 10. Huruf Q: Satu tangan membentuk lingkaran O di atas, jari tangan lain menggantung di bawah
    const h1Circle = getEuclideanDistance(h1[4], h1[8]) < 0.055;
    if (h1Circle && getEuclideanDistance(h2[8], h1[4]) < 0.075 && h2[0].y > h1[0].y) {
      return 'Q';
    }

    // 11. Huruf K: Telunjuk satu tangan ke atas/depan disentuh jari tangan lain membentuk sudut K
    if (
      isFingerExtendedUp(h2, 8, 6) &&
      getEuclideanDistance(h1[8], h2[6]) < 0.065 &&
      isFingerCurled(h1, 16, 14)
    ) {
      return 'K';
    }

    // 12. Huruf G: Kedua tangan mengepal dan saling mengait/menyentuh di bagian atas
    const h1Fist = isFingerCurled(h1, 8, 6) && isFingerCurled(h1, 12, 10) && isFingerCurled(h1, 16, 14);
    const h2Fist = isFingerCurled(h2, 8, 6) && isFingerCurled(h2, 12, 10) && isFingerCurled(h2, 16, 14);
    if (h1Fist && h2Fist && getEuclideanDistance(h1[6], h2[6]) < 0.08) {
      return 'G';
    }

    // 13. Huruf S: Kedua tangan membentuk lengkungan dengan ujung telunjuk & ibu jari saling mengait
    if (
      getEuclideanDistance(h1[8], h2[4]) < 0.065 &&
      getEuclideanDistance(h1[4], h2[8]) < 0.08
    ) {
      return 'S';
    }
  }

  // --------------------------------------------------------------------------
  // KASUS 2: DETEKSI 1 TANGAN (C, E, I, J, L, O, R, U, V, Y, Z)
  // --------------------------------------------------------------------------
  const lm = multiHandLandmarks[0];
  updateTrajectories(lm);

  const indexUp = isFingerExtendedUp(lm, 8, 6);
  const middleUp = isFingerExtendedUp(lm, 12, 10);
  const ringUp = isFingerExtendedUp(lm, 16, 14);
  const pinkyUp = isFingerExtendedUp(lm, 20, 18);

  const indexCurled = isFingerCurled(lm, 8, 6);
  const middleCurled = isFingerCurled(lm, 12, 10);
  const ringCurled = isFingerCurled(lm, 16, 14);
  const pinkyCurled = isFingerCurled(lm, 20, 18);

  const thumbIndexDist = getEuclideanDistance(lm[4], lm[8]);
  const indexMiddleDist = getEuclideanDistance(lm[8], lm[12]);

  // 1. Cek Huruf R (Gerakan menjentikkan ibu jari & telunjuk)
  if (detectMotionR() && middleCurled && ringCurled) {
    return 'R';
  }

  // 2. Cek Huruf I dan J (Hanya kelingking lurus ke atas)
  if (pinkyUp && indexCurled && middleCurled && ringCurled) {
    if (detectMotionJ()) return 'J';
    return 'I';
  }

  // 3. Cek Huruf Z (Telunjuk tegak bergerak zig-zag)
  if (indexUp && middleCurled && ringCurled && pinkyCurled && detectMotionZ()) {
    return 'Z';
  }

  // 4. Cek Huruf L (Ibu jari mendatar ke samping & telunjuk tegak 90 derajat)
  const thumbHorizontal = Math.abs(lm[4].x - lm[2].x) > 0.07 && Math.abs(lm[4].y - lm[2].y) < 0.05;
  if (indexUp && thumbHorizontal && middleCurled && ringCurled && pinkyCurled) {
    return 'L';
  }

  // 5. Cek Huruf Y (Ibu jari & telunjuk melengkung di atas disertai gerakan turun)
  if (thumbIndexDist > 0.05 && thumbIndexDist < 0.13 && middleCurled && ringCurled && detectMotionY()) {
    return 'Y';
  }

  // 6. Cek Huruf U dan V (Telunjuk & jari tengah mengacung ke atas)
  if (indexUp && middleUp && ringCurled && pinkyCurled) {
    // Jika direnggangkan -> V, jika rapat -> U
    if (indexMiddleDist > 0.055) return 'V';
    return 'U';
  }

  // 7. Cek Huruf O (Ujung telunjuk & ibu jari membentuk lingkaran, jari lain terangkat ke atas)
  if (thumbIndexDist < 0.048 && middleUp && ringUp) {
    return 'O';
  }

  // 8. Cek Huruf C (Telunjuk & ibu jari melengkung membentuk huruf C)
  if (
    thumbIndexDist >= 0.055 &&
    thumbIndexDist <= 0.14 &&
    lm[8].y < lm[4].y &&
    Math.abs(lm[8].x - lm[6].x) > 0.03
  ) {
    return 'C';
  }

  // 9. Cek Huruf E (Jari-jari dijulurkan mendatar ke samping dengan sedikit tekukan)
  if (
    isFingerHorizontal(lm, 8, 5) &&
    isFingerHorizontal(lm, 12, 9) &&
    isFingerHorizontal(lm, 16, 13)
  ) {
    return 'E';
  }

  return '';
}

/**
 * ============================================================================
 * PEMROSESAN FRAME MEDIAPIPE & LOGIKA PENGUNCIAN HURUF (1.5 DETIK)
 * ============================================================================
 */
function onResults(results) {
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

  const multiHands = results.multiHandLandmarks || [];
  handCountInfo.textContent = `Tangan terdeteksi: ${multiHands.length}`;

  // Gambar kerangka & titik sendi tangan dengan warna kontras tinggi
  for (const landmarks of multiHands) {
    drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
      color: '#00f5d4',
      lineWidth: 4
    });
    drawLandmarks(canvasCtx, landmarks, {
      color: '#ffbe0b',
      lineWidth: 2,
      radius: 4
    });
  }
  canvasCtx.restore();

  // Klasifikasi Gestur BISINDO
  const detectedChar = classifyBisindoGesture(multiHands);
  handleGestureStabilization(detectedChar);
}

function handleGestureStabilization(detectedChar) {
  const now = Date.now();

  if (!detectedChar) {
    currentLetterEl.textContent = '-';
    lastDetectedChar = '';
    holdStartTime = 0;
    charLocked = false;
    updateProgressBar(0);
    return;
  }

  currentLetterEl.textContent = detectedChar;

  if (detectedChar !== lastDetectedChar) {
    lastDetectedChar = detectedChar;
    holdStartTime = now;
    charLocked = false;
    updateProgressBar(0);
    return;
  }

  // Hitung durasi menahan gestur yang sama
  const elapsed = now - holdStartTime;
  const progress = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
  updateProgressBar(progress);

  if (elapsed >= HOLD_DURATION_MS && !charLocked) {
    translatedTextEl.value += detectedChar;
    charLocked = true; // Cegah duplikasi berulang sebelum gestur diubah
    // Efek visual singkat saat huruf terkunci
    currentLetterEl.style.color = '#0f766e';
    setTimeout(() => {
      currentLetterEl.style.color = '#0b5ed7';
    }, 300);
  }
}

function updateProgressBar(percent) {
  holdBarEl.style.width = `${percent}%`;
  holdPercentEl.textContent = `${percent}%`;
}

// --- Inisialisasi MediaPipe Hands ---
const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
  maxNumHands: 2, // Mendukung deteksi 1 hingga 2 tangan untuk BISINDO
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.65
});

hands.onResults(onResults);

// --- Kontrol Hidup/Mati Kamera ---
btnToggleCam.addEventListener('click', async () => {
  if (isCameraRunning) {
    stopCamera();
  } else {
    await startCamera();
  }
});

async function startCamera() {
  hideAlert();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Browser Anda tidak mendukung akses webcam.');
    }

    btnToggleCam.disabled = true;
    btnToggleCam.textContent = '⏳ Memuat AI...';

    camera = new Camera(videoElement, {
      onFrame: async () => {
        if (videoElement.videoWidth && videoElement.videoHeight) {
          canvasElement.width = videoElement.videoWidth;
          canvasElement.height = videoElement.videoHeight;
        }
        await hands.send({ image: videoElement });
      },
      width: 640,
      height: 480
    });

    await camera.start();
    isCameraRunning = true;
    cameraPlaceholder.classList.add('hidden');
    btnToggleCam.disabled = false;
    btnToggleCam.textContent = '⏹️ Hentikan Kamera';
    btnToggleCam.classList.replace('btn-primary', 'btn-danger-outline');
    statusDot.classList.replace('offline', 'online');
    statusText.textContent = 'Sensor BISINDO Aktif';
  } catch (err) {
    btnToggleCam.disabled = false;
    btnToggleCam.textContent = '📷 Mulai Kamera';
    showAlert(
      `Gagal mengakses kamera: ${err.message}. Pastikan izin kamera diizinkan dan halaman dibuka melalui HTTPS atau localhost.`
    );
  }
}

function stopCamera() {
  if (camera) {
    camera.stop();
  }
  isCameraRunning = false;
  cameraPlaceholder.classList.remove('hidden');
  btnToggleCam.textContent = '📷 Mulai Kamera';
  btnToggleCam.classList.replace('btn-danger-outline', 'btn-primary');
  statusDot.classList.replace('online', 'offline');
  statusText.textContent = 'Kamera Dijeda';
  handCountInfo.textContent = 'Tangan terdeteksi: 0';
  handleGestureStabilization('');
}

/**
 * ============================================================================
 * FITUR TEKS, TEXT-TO-SPEECH (TTS), & SPEECH-TO-TEXT (STT MEDIS)
 * ============================================================================
 */
btnSpace.addEventListener('click', () => {
  translatedTextEl.value += ' ';
  translatedTextEl.focus();
});

btnBackspace.addEventListener('click', () => {
  translatedTextEl.value = translatedTextEl.value.slice(0, -1);
  translatedTextEl.focus();
});

btnClear.addEventListener('click', () => {
  translatedTextEl.value = '';
  translatedTextEl.focus();
});

function speakIndonesian(text) {
  hideAlert();
  const cleanText = text.trim();
  if (!cleanText) {
    showAlert('Tidak ada teks untuk dibacakan. Silakan peragakan gestur atau pilih frasa cepat.');
    return;
  }

  if (!('speechSynthesis' in window)) {
    showAlert('Browser Anda tidak mendukung fitur Text-to-Speech (Suara).');
    return;
  }

  window.speechSynthesis.cancel(); // Hentikan suara sebelumnya jika masih berjalan
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'id-ID';
  utterance.rate = 0.95; // Kecepatan sedikit diperlambat agar jelas di ruang medis
  utterance.pitch = 1.0;

  // Pilih suara Bahasa Indonesia jika tersedia di perangkat
  const voices = window.speechSynthesis.getVoices();
  const idVoice = voices.find((v) => v.lang.includes('id'));
  if (idVoice) utterance.voice = idVoice;

  window.speechSynthesis.speak(utterance);
}

btnSpeak.addEventListener('click', () => {
  speakIndonesian(translatedTextEl.value);
});

// Tombol Frasa Cepat Medis
phraseButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const phrase = btn.getAttribute('data-phrase');
    translatedTextEl.value = phrase;
    speakIndonesian(phrase);
  });
});

// --- Speech-to-Text (Suara Tenaga Medis ke Teks untuk Pasien) ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isRecordingMedic = false;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = 'id-ID';
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.onstart = () => {
    isRecordingMedic = true;
    btnMic.classList.add('recording');
    btnMic.textContent = '🛑 Mendengarkan... (Klik untuk Stop)';
    medicTranscriptEl.textContent = 'Mendengarkan suara tenaga medis...';
  };

  recognition.onresult = (event) => {
    let transcript = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    medicTranscriptEl.textContent = transcript;
  };

  recognition.onerror = (event) => {
    showAlert(`Gagal mengenali suara mikrofon: ${event.error}. Pastikan izin mikrofon aktif.`);
  };

  recognition.onend = () => {
    isRecordingMedic = false;
    btnMic.classList.remove('recording');
    btnMic.textContent = '🎙️ Mulai Bicara (Dokter/Perawat)';
  };
}

btnMic.addEventListener('click', () => {
  hideAlert();
  if (!recognition) {
    showAlert(
      'Browser Anda tidak mendukung fitur Speech-to-Text (Web Speech API). Gunakan Google Chrome atau Microsoft Edge.'
    );
    return;
  }

  if (isRecordingMedic) {
    recognition.stop();
  } else {
    recognition.start();
  }
});
