// ============================================================================
// 3D OILY WATER SEPARATOR (OWS) SIMULATOR - MARPOL 73/78 ANNEX I
// ============================================================================

// 1. STATE SIMULASI
const simState = {
  running: true,
  xray: true,
  inletPpm: 2500,       // ppm minyak masuk dari bilge tank
  flowRate: 2.5,        // m3/h
  heaterTemp: 48,       // Celsius (menurunkan viskositas minyak di Stage 1)
  filterHealth: 96,     // % kesehatan elemen coalescer
  dome1OilLevel: 0.18,  // 0.0 - 1.0
  dome2OilLevel: 0.12,  // 0.0 - 1.0
  sludgeLevel: 0.15,    // 0.0 - 1.0
  outletPpm: 4.2,       // ppm terukur di OCM
  alarmActive: false,   // true jika outletPpm > 15
  emulsionFault: false  // simulasi detergen/sabun merusak pemisahan
};

// 2. INISIALISASI SCENE, CAMERA, RENDERER
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b111a);
scene.fog = new THREE.FogExp2(0x0b111a, 0.022);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  150
);
camera.position.set(0, 5.5, 16.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.8, 0);
controls.maxPolarAngle = Math.PI / 2 - 0.03;

// 3. PENCAHAYAAN RUANG MESIN KAPAL (ENGINE ROOM)
const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.65);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
dirLight.position.set(8, 14, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
scene.add(dirLight);

const rimLight = new THREE.PointLight(0x38bdf8, 0.8, 30);
rimLight.position.set(-8, 6, -6);
scene.add(rimLight);

// Lantai & Grid Dek Ruang Mesin
const deckGeo = new THREE.PlaneGeometry(45, 45);
const deckMat = new THREE.MeshStandardMaterial({
  color: 0x131c29,
  roughness: 0.7,
  metalness: 0.4
});
const deck = new THREE.Mesh(deckGeo, deckMat);
deck.rotation.x = -Math.PI / 2;
deck.receiveShadow = true;
scene.add(deck);

const gridHelper = new THREE.GridHelper(40, 40, 0x1e293b, 0x162030);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

// Skid Base Frame (Rangka Baja Bawah Unit OWS)
const skidMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  metalness: 0.8,
  roughness: 0.35
});
const skidBase = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.28, 4.2), skidMat);
skidBase.position.set(0, 0.14, 0);
skidBase.castShadow = true;
skidBase.receiveShadow = true;
scene.add(skidBase);

// 4. MATERIAL STANDAR & INTERAKTIF
const interactiveObjects = [];

function registerInteractive(mesh, title, desc) {
  mesh.userData = { title, desc };
  interactiveObjects.push(mesh);
}

const glassShellMat = new THREE.MeshPhysicalMaterial({
  color: 0x93c5fd,
  transparent: true,
  opacity: 0.24,
  roughness: 0.15,
  metalness: 0.1,
  depthWrite: false,
  side: THREE.DoubleSide
});

const steelMat = new THREE.MeshStandardMaterial({
  color: 0x475569,
  metalness: 0.75,
  roughness: 0.3
});

const brassMat = new THREE.MeshStandardMaterial({
  color: 0xd97706,
  metalness: 0.8,
  roughness: 0.25
});

const pipeBilgeMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.4 });
const pipeCleanMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
const pipeOilMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
const pipeRecircMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

// Fungsi bantu membuat pipa dari titik A ke B
function createPipe(points, radius, material, name, desc) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 32, radius, 12, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  if (name) registerInteractive(mesh, name, desc);
  scene.add(mesh);
  return mesh;
}

// ============================================================================
// 5. PEMBANGUNAN KOMPONEN 3D OWS
// ============================================================================

// --- A. BILGE HOLDING TANK (Kiri) ---
const bilgeGroup = new THREE.Group();
bilgeGroup.position.set(-5.6, 0.28, 0);
scene.add(bilgeGroup);

const bilgeShell = new THREE.Mesh(
  new THREE.CylinderGeometry(1.15, 1.15, 2.8, 32),
  glassShellMat
);
bilgeShell.position.y = 1.4;
registerInteractive(
  bilgeShell,
  'Bilge Holding Tank',
  'Tangki penampungan air got (bilge water) ruang mesin yang terkontaminasi minyak sebelum diproses OWS.'
);
bilgeGroup.add(bilgeShell);

// Cairan Bilge di dalam tangki
const bilgeFluid = new THREE.Mesh(
  new THREE.CylinderGeometry(1.08, 1.08, 2.1, 32),
  new THREE.MeshStandardMaterial({ color: 0x713f12, transparent: true, opacity: 0.72 })
);
bilgeFluid.position.y = 1.08;
bilgeGroup.add(bilgeFluid);

// Lapisan minyak mengambang di Bilge Tank
const bilgeTopOil = new THREE.Mesh(
  new THREE.CylinderGeometry(1.08, 1.08, 0.22, 32),
  new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.2 })
);
bilgeTopOil.position.y = 2.22;
bilgeGroup.add(bilgeTopOil);

// --- B. OILY WATER FEED PUMP (Eccentric Screw / Helical Rotor Pump) ---
const pumpGroup = new THREE.Group();
pumpGroup.position.set(-3.4, 0.7, 0);
scene.add(pumpGroup);

const pumpBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.32, 0.32, 1.1, 20),
  new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.6, roughness: 0.3 })
);
pumpBody.rotation.z = Math.PI / 2;
registerInteractive(
  pumpBody,
  'Oily Water Feed Pump',
  'Pompa jenis positive displacement (helical rotor) berkecepatan rendah agar tidak mengemulsikan butiran minyak.'
);
pumpGroup.add(pumpBody);

const pumpRotor = new THREE.Mesh(
  new THREE.BoxGeometry(0.18, 0.55, 0.55),
  brassMat
);
pumpRotor.position.x = -0.62;
pumpGroup.add(pumpRotor);

// --- C. STAGE 1: COARSE GRAVITY SEPARATOR & HEATING CHAMBER ---
const stage1Group = new THREE.Group();
stage1Group.position.set(-1.1, 0.28, 0);
scene.add(stage1Group);

const s1Shell = new THREE.Mesh(
  new THREE.CylinderGeometry(1.35, 1.35, 3.4, 36),
  glassShellMat
);
s1Shell.position.y = 1.9;
registerInteractive(
  s1Shell,
  'Stage 1: Gravity Separation Chamber',
  'Ruang pemisahan gravitasi tahap pertama dengan plat miring (catch plates) dan pemanas untuk memisahkan minyak kasar.'
);
stage1Group.add(s1Shell);

// Tutup bawah & atas Stage 1
const s1BottomCap = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.2, 36), steelMat);
s1BottomCap.position.y = 0.2;
stage1Group.add(s1BottomCap);

const s1TopCap = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.2, 36), steelMat);
s1TopCap.position.y = 3.6;
stage1Group.add(s1TopCap);

// Catch Plates / Baffle Plates Miring di dalam Stage 1
for (let i = 0; i < 5; i++) {
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.05, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
  );
  plate.position.set(0, 1.15 + i * 0.42, 0);
  plate.rotation.z = 0.28; // Sudut kemiringan membantu minyak naik ke puncak
  stage1Group.add(plate);
}

// Heating Coil (Pemanas Uap/Listrik) di bagian bawah Stage 1
const heaterMat = new THREE.MeshStandardMaterial({
  color: 0xf97316,
  emissive: 0xea580c,
  emissiveIntensity: 0.5,
  roughness: 0.3
});
const heaterCoil = new THREE.Mesh(
  new THREE.TorusGeometry(0.75, 0.06, 12, 32),
  heaterMat
);
heaterCoil.rotation.x = Math.PI / 2;
heaterCoil.position.y = 0.68;
registerInteractive(
  heaterCoil,
  'Heating Coil (Stage 1)',
  'Memanaskan air got hingga ~45-60°C untuk menurunkan viskositas minyak dan mempercepat gaya apung (Stokes Law).'
);
stage1Group.add(heaterCoil);

// Akumulasi Sludge di dasar Stage 1
const sludgeMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(1.28, 1.28, 0.35, 32),
  new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 })
);
sludgeMesh.position.y = 0.42;
stage1Group.add(sludgeMesh);

// Oil Collection Dome 1 (Kubah Penampung Minyak di atas Stage 1)
const dome1Shell = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.65, 0.95, 24),
  glassShellMat
);
dome1Shell.position.y = 4.15;
registerInteractive(
  dome1Shell,
  'Oil Collection Dome 1',
  'Kubah pengumpul minyak hasil pemisahan gravitasi Stage 1. Dilengkapi sensor level otomatis untuk membuang minyak ke Sludge Tank.'
);
stage1Group.add(dome1Shell);

const dome1OilMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.52, 0.58, 0.85, 24),
  new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.2 })
);
dome1OilMesh.position.y = 4.55;
stage1Group.add(dome1OilMesh);

// --- D. STAGE 2: COALESCER FILTER CHAMBER ---
const stage2Group = new THREE.Group();
stage2Group.position.set(2.3, 0.28, 0);
scene.add(stage2Group);

const s2Shell = new THREE.Mesh(
  new THREE.CylinderGeometry(1.15, 1.15, 3.1, 36),
  glassShellMat
);
s2Shell.position.y = 1.75;
registerInteractive(
  s2Shell,
  'Stage 2: Coalescer Filter Chamber',
  'Tahap kedua menggunakan elemen filter oleophilic untuk menggabungkan tetesan mikro-minyak (< 20 mikron) menjadi tetesan besar agar naik ke kubah.'
);
stage2Group.add(s2Shell);

const s2BottomCap = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.2, 36), steelMat);
s2BottomCap.position.y = 0.2;
stage2Group.add(s2BottomCap);

const s2TopCap = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.2, 36), steelMat);
s2TopCap.position.y = 3.3;
stage2Group.add(s2TopCap);

// Dua Elemen Filter Coalescer di dalam Stage 2
const coalescerMat = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  roughness: 0.85
});
const filter1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 24), coalescerMat);
filter1.position.set(-0.42, 1.65, 0);
stage2Group.add(filter1);

const filter2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 24), coalescerMat);
filter2.position.set(0.42, 1.65, 0);
stage2Group.add(filter2);

// Oil Collection Dome 2
const dome2Shell = new THREE.Mesh(
  new THREE.CylinderGeometry(0.45, 0.55, 0.85, 24),
  glassShellMat
);
dome2Shell.position.y = 3.8;
registerInteractive(
  dome2Shell,
  'Oil Collection Dome 2',
  'Kubah penampung minyak halus hasil penggabungan (coalescence) di Stage 2.'
);
stage2Group.add(dome2Shell);

const dome2OilMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.42, 0.48, 0.75, 24),
  new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.2 })
);
dome2OilMesh.position.y = 4.15;
stage2Group.add(dome2OilMesh);

// --- E. 15 PPM BILGE ALARM (OCM) & 3-WAY SOLENOID VALVE ---
const ocmGroup = new THREE.Group();
ocmGroup.position.set(5.1, 1.5, 0);
scene.add(ocmGroup);

// Kotak Panel OCM (Oil Content Monitor)
const ocmBox = new THREE.Mesh(
  new THREE.BoxGeometry(0.85, 1.05, 0.55),
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.4 })
);
ocmBox.position.set(0, 1.25, 0.4);
registerInteractive(
  ocmBox,
  '15 ppm Oil Content Meter (OCM)',
  'Sensor optik inframerah yang mengukur kadar minyak (ppm) secara real-time. Jika > 15 ppm, alarm berbunyi dan menutup katup overboard.'
);
ocmGroup.add(ocmBox);

// Lampu Beacon Alarm di atas OCM
const beaconMat = new THREE.MeshStandardMaterial({
  color: 0x22c55e,
  emissive: 0x22c55e,
  emissiveIntensity: 0.8
});
const ocmBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 16), beaconMat);
ocmBeacon.position.set(0, 1.9, 0.4);
ocmGroup.add(ocmBeacon);

// 3-Way Pneumatic/Solenoid Valve
const valveBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), brassMat);
valveBody.position.set(0.35, 0, 0);
registerInteractive(
  valveBody,
  '3-Way Automatic Stopping Device (Valve)',
  'Katup 3-arah otomatis: mengarahkan air bersih (< 15 ppm) ke laut (Overboard) atau mengembalikan air kotor (> 15 ppm) ke Bilge Tank.'
);
ocmGroup.add(valveBody);

// Indikator Arah Katup (Berputar saat alarm)
const valveIndicator = new THREE.Mesh(
  new THREE.BoxGeometry(0.16, 0.65, 0.16),
  new THREE.MeshStandardMaterial({ color: 0x22c55e })
);
valveIndicator.position.set(0.35, 0.45, 0);
ocmGroup.add(valveIndicator);

// ============================================================================
// 6. JARINGAN PIPA (PIPING NETWORK)
// ============================================================================
// 1. Bilge Tank -> Feed Pump -> Stage 1
createPipe(
  [
    new THREE.Vector3(-4.45, 0.7, 0),
    new THREE.Vector3(-3.95, 0.7, 0),
    new THREE.Vector3(-2.85, 0.7, 0),
    new THREE.Vector3(-2.45, 1.1, 0)
  ],
  0.12,
  pipeBilgeMat,
  'Bilge Suction & Inlet Pipe',
  'Jalur hisap air got dari Bilge Tank menuju pompa dan masuk ke Stage 1.'
);

// 2. Stage 1 -> Stage 2 Transfer Pipe
createPipe(
  [
    new THREE.Vector3(0.25, 2.7, 0),
    new THREE.Vector3(0.75, 2.7, 0),
    new THREE.Vector3(0.75, 0.8, 0),
    new THREE.Vector3(1.15, 0.8, 0)
  ],
  0.12,
  pipeCleanMat,
  'Stage 1 to Stage 2 Transfer Pipe',
  'Menyalurkan air yang telah terpisah dari minyak kasar di Stage 1 menuju dasar ruang Coalescer Stage 2.'
);

// 3. Stage 2 -> OCM & 3-Way Valve
createPipe(
  [
    new THREE.Vector3(3.45, 2.5, 0),
    new THREE.Vector3(4.2, 2.5, 0),
    new THREE.Vector3(4.2, 1.5, 0),
    new THREE.Vector3(5.45, 1.5, 0)
  ],
  0.12,
  pipeCleanMat,
  'Clean Water Outlet & Sample Line',
  'Jalur keluar Stage 2 menuju sensor OCM 15 ppm dan katup 3-arah.'
);

// 4. Overboard Discharge Pipe (Ke Laut - Kanan)
createPipe(
  [
    new THREE.Vector3(5.45, 1.5, 0),
    new THREE.Vector3(6.8, 1.5, 0),
    new THREE.Vector3(6.8, 2.8, 0)
  ],
  0.12,
  pipeCleanMat,
  'Overboard Discharge Line',
  'Saluran pembuangan air bersih (< 15 ppm) ke luar lambung kapal (Overboard).'
);

// 5. Recirculation Line (Kembali ke Bilge Tank jika > 15 ppm)
createPipe(
  [
    new THREE.Vector3(5.45, 1.5, 0),
    new THREE.Vector3(5.45, 0.45, -1.35),
    new THREE.Vector3(-5.6, 0.45, -1.35),
    new THREE.Vector3(-5.6, 2.8, -0.8)
  ],
  0.1,
  pipeRecircMat,
  'Recirculation / Reject Line',
  'Jalur balik otomatis menuju Bilge Holding Tank apabila kadar minyak terdeteksi melebihi 15 ppm.'
);

// 6. Oil Drain Pipes dari Dome 1 & Dome 2 menuju Sludge Tank
createPipe(
  [
    new THREE.Vector3(-1.1, 4.9, 0),
    new THREE.Vector3(-1.1, 5.3, -1.1),
    new THREE.Vector3(2.3, 5.3, -1.1),
    new THREE.Vector3(2.3, 4.5, 0)
  ],
  0.08,
  pipeOilMat,
  'Recovered Oil Drain Manifold',
  'Pipa pembuangan minyak terkumpul dari puncak kubah Stage 1 & 2 menuju Sludge Tank.'
);

// ============================================================================
// 7. SISTEM PARTIKEL ALIRAN DINAMIS (OIL DROPLETS & WATER PARTICLES)
// ============================================================================
const particles = [];
const particleGeo = new THREE.SphereGeometry(0.055, 8, 8);

function spawnParticle(type) {
  const mat = new THREE.MeshBasicMaterial({
    color: type === 'oil' ? 0xf59e0b : type === 'recirc' ? 0xef4444 : 0x38bdf8
  });
  const mesh = new THREE.Mesh(particleGeo, mat);
  scene.add(mesh);

  particles.push({
    mesh,
    type,
    stage: 1,
    progress: Math.random(),
    offsetX: (Math.random() - 0.5) * 1.4,
    offsetZ: (Math.random() - 0.5) * 1.4,
    speed: 0.4 + Math.random() * 0.3
  });
}

for (let i = 0; i < 95; i++) {
  spawnParticle(i % 3 === 0 ? 'oil' : 'water');
}

function updateParticles(dt) {
  if (!simState.running) return;
  const speedMult = simState.flowRate * 0.45;

  particles.forEach((p) => {
    p.progress += dt * p.speed * speedMult;

    if (p.stage === 1) {
      // Gerakan di dalam Stage 1
      const y = 0.6 + p.progress * 3.1;
      if (p.type === 'oil') {
        // Butiran minyak naik menuju Oil Dome 1
        p.mesh.position.set(
          -1.1 + p.offsetX * (1 - p.progress * 0.75),
          y,
          p.offsetZ * (1 - p.progress * 0.75)
        );
        if (p.progress >= 1) {
          p.progress = 0;
          // Sebagian kecil lolos ke Stage 2 jika inlet ppm tinggi atau emulsi
          if (Math.random() < 0.25 || simState.emulsionFault) {
            p.stage = 2;
          }
        }
      } else {
        // Air bergerak melintasi baffle menuju pipa transfer Stage 2
        p.mesh.position.set(-1.1 + p.offsetX, 0.7 + p.progress * 2.1, p.offsetZ);
        if (p.progress >= 1) {
          p.progress = 0;
          p.stage = 2;
        }
      }
    } else if (p.stage === 2) {
      // Gerakan di dalam Stage 2 (Coalescer)
      const y = 0.6 + p.progress * 2.9;
      if (p.type === 'oil') {
        p.mesh.position.set(
          2.3 + p.offsetX * (1 - p.progress * 0.8),
          y,
          p.offsetZ * (1 - p.progress * 0.8)
        );
        if (p.progress >= 1) {
          p.progress = 0;
          // Lolos ke OCM hanya jika filter rusak atau emulsi aktif
          if (simState.alarmActive && Math.random() < 0.45) {
            p.stage = 3;
          } else {
            p.stage = 1;
          }
        }
      } else {
        p.mesh.position.set(2.3 + p.offsetX * 0.7, 0.7 + p.progress * 2.0, p.offsetZ * 0.7);
        if (p.progress >= 1) {
          p.progress = 0;
          p.stage = 3;
        }
      }
    } else if (p.stage === 3) {
      // Dari Stage 2 -> OCM -> Overboard atau Recirculate
      if (simState.alarmActive) {
        // Jalur Recirculate (Merah kembali ke kiri)
        p.mesh.material.color.setHex(0xef4444);
        const x = 5.45 - p.progress * 11.0;
        p.mesh.position.set(x, 0.45, -1.35);
      } else {
        // Jalur Overboard (Biru cerah keluar kanan)
        p.mesh.material.color.setHex(p.type === 'oil' ? 0xf59e0b : 0x38bdf8);
        const x = 3.5 + p.progress * 3.3;
        const y = p.progress > 0.6 ? 1.5 + (p.progress - 0.6) * 3.2 : 1.5;
        p.mesh.position.set(x, y, 0);
      }

      if (p.progress >= 1) {
        p.progress = 0;
        p.stage = 1;
      }
    }
  });
}

// ============================================================================
// 8. LOGIKA FISIKA & KALKULASI EFFISIENSI PEMISAHAN OWS
// ============================================================================
function updateSimulationPhysics(dt) {
  if (!simState.running) return;

  // Faktor pemisahan Stage 1 (dipengaruhi suhu heater & flow rate)
  const tempFactor = Math.min(1.15, 0.7 + (simState.heaterTemp - 20) * 0.01);
  const flowPenalty = Math.max(0.65, 1.15 - (simState.flowRate - 0.5) * 0.1);
  const stage1Eff = Math.min(0.985, 0.92 * tempFactor * flowPenalty);

  const afterStage1Ppm = simState.inletPpm * (1 - stage1Eff);

  // Faktor pemisahan Stage 2 (dipengaruhi kesehatan filter coalescer & emulsi)
  const filterFactor = simState.filterHealth / 100;
  let stage2Eff = 0.985 * filterFactor * flowPenalty;
  if (simState.emulsionFault) {
    stage2Eff *= 0.45; // Sabun/emulsi membuat tetesan minyak sulit bergabung
  }

  const rawOutlet = afterStage1Ppm * (1 - Math.min(0.995, stage2Eff));
  // Tambah fluktuasi sensor optik realistis
  const jitter = (Math.random() - 0.5) * 0.35;
  simState.outletPpm = Math.max(0.5, Number((rawOutlet + jitter).toFixed(1)));

  // Cek Ambang Batas MARPOL 15 ppm
  simState.alarmActive = simState.outletPpm > 15.0;

  // Akumulasi minyak di Dome 1, Dome 2, Sludge & degradasi filter perlahan
  const oilLoad = (simState.inletPpm / 10000) * simState.flowRate * dt * 0.012;
  simState.dome1OilLevel = Math.min(1.0, simState.dome1OilLevel + oilLoad);
  simState.dome2OilLevel = Math.min(1.0, simState.dome2OilLevel + oilLoad * 0.35);
  simState.sludgeLevel = Math.min(1.0, simState.sludgeLevel + oilLoad * 0.25);
  simState.filterHealth = Math.max(15, simState.filterHealth - dt * 0.08 * (simState.inletPpm / 5000));

  // Auto-drain jika Dome 1 penuh (95%)
  if (simState.dome1OilLevel >= 0.95) {
    simState.dome1OilLevel = 0.15;
  }
  if (simState.dome2OilLevel >= 0.95) {
    simState.dome2OilLevel = 0.1;
  }

  // Update Visual 3D berdasarkan state
  dome1OilMesh.scale.y = Math.max(0.05, simState.dome1OilLevel);
  dome1OilMesh.position.y = 4.6 - (1 - simState.dome1OilLevel) * 0.4;

  dome2OilMesh.scale.y = Math.max(0.05, simState.dome2OilLevel);
  dome2OilMesh.position.y = 4.2 - (1 - simState.dome2OilLevel) * 0.35;

  sludgeMesh.scale.y = Math.max(0.1, simState.sludgeLevel * 2.2);

  // Warna coalescer filter mengikuti kesehatan
  coalescerMat.color.setHSL(0.14 * (simState.filterHealth / 100), 0.85, 0.55);

  // Warna lampu beacon OCM & posisi katup 3-arah
  if (simState.alarmActive) {
    beaconMat.color.setHex(0xef4444);
    beaconMat.emissive.setHex(0xef4444);
    valveIndicator.rotation.z = Math.PI / 2;
    valveIndicator.material.color.setHex(0xef4444);
  } else {
    beaconMat.color.setHex(0x22c55e);
    beaconMat.emissive.setHex(0x22c55e);
    valveIndicator.rotation.z = 0;
    valveIndicator.material.color.setHex(0x22c55e);
  }

  // Heater glow
  heaterMat.emissiveIntensity = (simState.heaterTemp - 20) / 55;
}

// ============================================================================
// 9. PEMBARUAN ANTARMUKA UI (HUD)
// ============================================================================
function updateHUD() {
  const valPpmEl = document.getElementById('val-ppm');
  const ppmCard = document.getElementById('ppm-card');
  const ppmBar = document.getElementById('ppm-bar-fill');
  const alarmBanner = document.getElementById('alarm-banner');
  const alarmText = document.getElementById('alarm-status-text');
  const valValve = document.getElementById('val-valve');

  valPpmEl.textContent = simState.outletPpm.toFixed(1);
  const pct = Math.min(100, (simState.outletPpm / 30) * 100);
  ppmBar.style.width = `${pct}%`;

  if (simState.alarmActive) {
    ppmCard.classList.add('danger');
    ppmBar.style.background = '#ef4444';
    alarmBanner.classList.remove('normal');
    alarmBanner.classList.add('alarm');
    alarmText.textContent = 'HIGH PPM ALARM (>15) - RECIRCULATING';
    valValve.textContent = 'RECIRCULATE';
    valValve.className = 'status-red';
  } else {
    ppmCard.classList.remove('danger');
    ppmBar.style.background = 'linear-gradient(90deg, #22c55e, #eab308)';
    alarmBanner.classList.remove('alarm');
    alarmBanner.classList.add('normal');
    alarmText.textContent = 'NORMAL - OVERBOARD OPEN';
    valValve.textContent = 'OVERBOARD';
    valValve.className = 'status-green';
  }

  document.getElementById('val-flow').textContent = `${simState.flowRate.toFixed(1)} m³/h`;
  document.getElementById('val-temp').textContent = `${simState.heaterTemp.toFixed(1)} °C`;
  document.getElementById('val-filter').textContent = `${Math.round(simState.filterHealth)}%`;
  document.getElementById('val-dome1').textContent = `${Math.round(simState.dome1OilLevel * 100)}%`;
  document.getElementById('val-dome2').textContent = `${Math.round(simState.dome2OilLevel * 100)}%`;
}

// ============================================================================
// 10. EVENT LISTENERS KONTROL & RAYCASTER TOOLTIP
// ============================================================================
document.getElementById('btn-power').addEventListener('click', (e) => {
  simState.running = !simState.running;
  e.target.textContent = simState.running ? 'SYSTEM: RUNNING' : 'SYSTEM: STOPPED';
  e.target.classList.toggle('active', simState.running);
});

document.getElementById('btn-xray').addEventListener('click', (e) => {
  simState.xray = !simState.xray;
  e.target.textContent = simState.xray ? 'X-RAY: ON' : 'X-RAY: OFF';
  glassShellMat.opacity = simState.xray ? 0.24 : 0.88;
});

document.getElementById('slider-inlet-ppm').addEventListener('input', (e) => {
  simState.inletPpm = Number(e.target.value);
  document.getElementById('lbl-inlet-ppm').textContent = `${simState.inletPpm} ppm`;
});

document.getElementById('slider-flow').addEventListener('input', (e) => {
  simState.flowRate = Number(e.target.value);
  document.getElementById('lbl-flow').textContent = `${simState.flowRate.toFixed(1)} m³/h`;
});

document.getElementById('slider-heater').addEventListener('input', (e) => {
  simState.heaterTemp = Number(e.target.value);
  document.getElementById('lbl-heater').textContent = `${simState.heaterTemp} °C`;
});

document.getElementById('btn-drain-oil').addEventListener('click', () => {
  simState.dome1OilLevel = 0.08;
  simState.dome2OilLevel = 0.05;
  simState.sludgeLevel = 0.08;
});

document.getElementById('btn-clean-filter').addEventListener('click', () => {
  simState.filterHealth = 100;
  simState.emulsionFault = false;
  document.getElementById('btn-simulate-fault').textContent = 'Simulasi Emulsi / Sabun (High PPM)';
});

document.getElementById('btn-simulate-fault').addEventListener('click', (e) => {
  simState.emulsionFault = !simState.emulsionFault;
  e.target.textContent = simState.emulsionFault
    ? 'Hentikan Simulasi Emulsi (Aktif!)'
    : 'Simulasi Emulsi / Sabun (High PPM)';
});

// Preset Kamera
const camPresets = {
  overview: { pos: [0, 5.5, 16.5], target: [0, 1.8, 0] },
  stage1: { pos: [-1.1, 3.2, 6.8], target: [-1.1, 2.2, 0] },
  stage2: { pos: [2.3, 3.0, 6.5], target: [2.3, 2.0, 0] },
  ocm: { pos: [5.2, 2.8, 5.8], target: [5.1, 1.8, 0] }
};

document.querySelectorAll('.btn-cam').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = camPresets[btn.dataset.cam];
    if (preset) {
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
    }
  });
});

// Raycaster untuk Tooltip Komponen 3D
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const tooltip = document.getElementById('component-tooltip');
const tooltipTitle = document.getElementById('tooltip-title');
const tooltipDesc = document.getElementById('tooltip-desc');

window.addEventListener('mousemove', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(interactiveObjects);

  if (intersects.length > 0) {
    const obj = intersects[0].object;
    tooltipTitle.textContent = obj.userData.title;
    tooltipDesc.textContent = obj.userData.desc;
    tooltip.style.left = `${event.clientX + 14}px`;
    tooltip.style.top = `${event.clientY + 14}px`;
    tooltip.classList.remove('hidden');
    document.body.style.cursor = 'pointer';
  } else {
    tooltip.classList.add('hidden');
    document.body.style.cursor = 'default';
  }
});

// Responsif Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// 11. ANIMATION LOOP
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (simState.running) {
    pumpRotor.rotation.x += dt * simState.flowRate * 4.5;
  }

  updateSimulationPhysics(dt);
  updateParticles(dt);
  updateHUD();

  controls.update();
  renderer.render(scene, camera);
}

animate();