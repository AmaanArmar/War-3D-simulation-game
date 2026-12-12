// War 3D view: draws the game state (window.SQ.G) as a see-through cube.

let threeScene = null;
let threeCamera = null;
let threeRenderer = null;
let orbitControls = null;
let dynamic3DGroup = null;
let static3DGroup = null;
let raycaster = null;
let pointerDownPos = { x: 0, y: 0 };

function init3DScene() {
  const container = document.getElementById("board-3d");
  if (!container || threeRenderer || typeof THREE === "undefined") return;

  threeScene = new THREE.Scene();
  const width = Math.max(container.clientWidth, 240);
  const height = Math.max(container.clientHeight, 240);

  threeCamera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
  threeCamera.position.set(0, 12.5, 13.5);

  threeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  threeRenderer.setSize(width, height);
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.innerHTML = "";
  container.appendChild(threeRenderer.domElement);

  if (THREE.OrbitControls) {
    orbitControls = new THREE.OrbitControls(threeCamera, threeRenderer.domElement);
    orbitControls.enableDamping = true;
    orbitControls.target.set(0, 0.5, 0);
  }

  const ambient = new THREE.AmbientLight(0xffffff, 0.85);
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
  dirLight.position.set(8, 16, 10);
  threeScene.add(ambient, dirLight);

  static3DGroup = new THREE.Group();
  dynamic3DGroup = new THREE.Group();
  threeScene.add(static3DGroup, dynamic3DGroup);

  buildTransparentDotCube();

  raycaster = new THREE.Raycaster();
  threeRenderer.domElement.addEventListener("pointerdown", (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });
  threeRenderer.domElement.addEventListener("pointerup", (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved < 8) handle3DTap(e);
  });

  window.addEventListener("resize", resize3DScene);
  animate3DLoop();
}

function resize3DScene() {
  const container = document.getElementById("board-3d");
  if (!container || !threeRenderer || !threeCamera) return;
  const w = Math.max(container.clientWidth, 240);
  const h = Math.max(container.clientHeight, 240);
  threeCamera.aspect = w / h;
  threeCamera.updateProjectionMatrix();
  threeRenderer.setSize(w, h);
}

function reset3DCamera() {
  if (!threeCamera || !orbitControls) return;
  threeCamera.position.set(0, 12.5, 13.5);
  orbitControls.target.set(0, 0.5, 0);
  orbitControls.update();
}

function buildTransparentDotCube() {
  static3DGroup.clear();
  const cellSize = 1.0;
  const yStep = 0.65;
  const half = 4.5;

  // Hollow wireframe boundary for the 9x9x11 cube
  const boxGeo = new THREE.BoxGeometry(9 * cellSize, 10 * yStep, 9 * cellSize);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.25 });
  const wireBox = new THREE.LineSegments(edgesGeo, wireMat);
  wireBox.position.set(0, 2 * yStep, 0);
  static3DGroup.add(wireBox);

  // See-through grid dots across air (y = 1..7), surface (y = 0), and depth (y = -1..-3)
  const dotPositions = [];
  for (let iy = -3; iy <= 7; iy++) {
    for (let r = 0; r <= 9; r++) {
      for (let c = 0; c <= 9; c++) {
        if (iy === 0 || r % 3 === 0 || c % 3 === 0) {
          dotPositions.push(c * cellSize - half, iy * yStep, r * cellSize - half);
        }
      }
    }
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute("position", new THREE.Float32BufferAttribute(dotPositions, 3));
  const dotMat = new THREE.PointsMaterial({ color: 0x111318, size: 0.085, transparent: true, opacity: 0.72 });
  static3DGroup.add(new THREE.Points(dotGeo, dotMat));
}

function clearGroup(group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
  }
}

function rebuild3DEntities() {
  if (!dynamic3DGroup || typeof THREE === "undefined") return;
  clearGroup(dynamic3DGroup);

  const cellSize = 1.0;
  const yStep = 0.65;
  const half = 4.5;
  const isDark =
    document.documentElement.getAttribute("data-theme") === "dark" ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);

  // 9x9 surface layer (water ring + 5x5 island)
  for (let sr = 0; sr < 9; sr++) {
    for (let sc = 0; sc < 9; sc++) {
      const wx = sc * cellSize - half + 0.5;
      const wz = sr * cellSize - half + 0.5;
      const isLand = sr >= 2 && sr <= 6 && sc >= 2 && sc <= 6;

      if (!isLand) {
        const waterGeo = new THREE.BoxGeometry(0.96, 0.14, 0.96);
        const waterMat = new THREE.MeshLambertMaterial({
          color: isDark ? 0x173a5c : 0x7cc4f5,
          transparent: true,
          opacity: 0.42
        });
        const wMesh = new THREE.Mesh(waterGeo, waterMat);
        wMesh.position.set(wx, -0.07, wz);
        wMesh.userData = { pickType: "sea", r: sr, c: sc };
        dynamic3DGroup.add(wMesh);
      } else {
        const lr = sr - 2;
        const lc = sc - 2;
        const box = gameState.boxes[lr][lc];
        const baseColor = box.owner === -1 ? 0xd9c58a : new THREE.Color(getColorHex(box.owner)).getHex();
        const opacity = box.owner === -1 ? 0.55 : box.t === 0 ? 0.45 : 0.85;

        const landGeo = new THREE.BoxGeometry(0.94, 0.28, 0.94);
        const landMat = new THREE.MeshLambertMaterial({
          color: baseColor,
          transparent: true,
          opacity
        });
        const lMesh = new THREE.Mesh(landGeo, landMat);
        lMesh.position.set(wx, 0.14, wz);
        lMesh.userData = { pickType: "land", r: lr, c: lc };
        dynamic3DGroup.add(lMesh);

        // Capital fortress mesh
        if (box.cap) {
          const fortMat = new THREE.MeshLambertMaterial({ color: 0x3b3b44 });
          const keep = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), fortMat);
          keep.position.set(wx, 0.48, wz);
          keep.userData = { pickType: "land", r: lr, c: lc };
          dynamic3DGroup.add(keep);
        }

        // Building block
        if (box.bld) {
          const bldColors = { tank_base: 0x4b5563, bunker: 0x6b7280, airfield: 0x374151, port: 0x1d4f8a };
          const bMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.24, 0.28),
            new THREE.MeshLambertMaterial({ color: bldColors[box.bld] || 0x555555 })
          );
          bMesh.position.set(wx - 0.24, 0.38, wz - 0.24);
          bMesh.userData = { pickType: "land", r: lr, c: lc };
          dynamic3DGroup.add(bMesh);
        }

        // Tank mesh
        if (box.tk) {
          const tMat = new THREE.MeshLambertMaterial({ color: getColorHex(box.owner) });
          const hull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), tMat);
          hull.position.set(wx + 0.22, 0.36, wz + 0.22);
          hull.userData = { pickType: "land", r: lr, c: lc };
          dynamic3DGroup.add(hull);
        }

        // Soldier marker pillars
        if (box.t > 0 && !box.cap) {
          const sMat = new THREE.MeshLambertMaterial({ color: getColorHex(box.owner) });
          const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 10), sMat);
          sMesh.position.set(wx, 0.38, wz);
          sMesh.userData = { pickType: "land", r: lr, c: lc };
          dynamic3DGroup.add(sMesh);
        }
      }
    }
  }

  // Sea units (ships on surface, submarines underwater d1..d3)
  for (const u of gameState.seaUnits) {
    const wx = u.c * cellSize - half + 0.5;
    const wz = u.r * cellSize - half + 0.5;
    const wy = u.type === "ship" ? 0.14 : -u.d * yStep;
    const mat = new THREE.MeshLambertMaterial({
      color: getColorHex(u.owner),
      transparent: true,
      opacity: u.type === "sub" ? 0.85 : 0.95
    });
    const mesh =
      u.type === "ship"
        ? new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), mat)
        : new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), mat);
    if (u.type === "ship") mesh.rotation.x = Math.PI / 2;
    mesh.position.set(wx, wy, wz);
    mesh.userData = { pickType: "seaUnit", id: u.id, r: u.r, c: u.c };
    dynamic3DGroup.add(mesh);
  }

  // Aircraft (altitude z1..z7)
  for (const pl of gameState.planes) {
    const wx = pl.c * cellSize - half + 0.5;
    const wz = pl.r * cellSize - half + 0.5;
    const wy = pl.z * yStep;
    const mat = new THREE.MeshLambertMaterial({ color: getColorHex(pl.owner) });
    const planeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 4), mat);
    planeMesh.rotation.x = Math.PI / 2;
    planeMesh.position.set(wx, wy, wz);
    planeMesh.userData = { pickType: "plane", id: pl.id, r: pl.r, c: pl.c };
    dynamic3DGroup.add(planeMesh);
  }
}

function handle3DTap(event) {
  if (gameState.busy || gameState.phase !== "war") return;
  const curPlayer = gameState.players[gameState.currentPlayer];
  if (curPlayer && curPlayer.isAI) return;
  if (!threeRenderer || !threeCamera || !dynamic3DGroup) return;

  const rect = threeRenderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, threeCamera);
  const hits = raycaster.intersectObjects(dynamic3DGroup.children, false);
  if (!hits.length) return;

  const data = hits[0].object.userData || {};
  if (data.pickType === "land") {
    onBoardLandTap(data.r, data.c);
  } else if (data.pickType === "sea" || data.pickType === "seaUnit") {
    onBoardSeaTap(data.r, data.c, data.id || null);
  } else if (data.pickType === "plane") {
    onBoardPlaneTap(data.r, data.c, data.id || null);
  }
}

function animate3DLoop() {
  requestAnimationFrame(animate3DLoop);
  if (orbitControls) orbitControls.update();
  if (threeRenderer && threeScene && threeCamera) {
    threeRenderer.render(threeScene, threeCamera);
  }
       }
 
