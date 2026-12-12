function rebuild3DEntities() {
  if (!dynamic3DGroup || typeof THREE === "undefined") return;
  clearGroup(dynamic3DGroup);

  const cellSize = 1.0;
  const yStep = 0.65;
  const half = 4.5;
  const isDark =
    document.documentElement.getAttribute("data-theme") === "dark" ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);

  // Subtle translucent water sheet at depth -1 representing lower water zone
  const deepWaterGeo = new THREE.BoxGeometry(8.8, 0.08, 8.8);
  const deepWaterMat = new THREE.MeshLambertMaterial({
    color: isDark ? 0x102a43 : 0x60a5fa,
    transparent: true,
    opacity: 0.16
  });
  const deepWaterMesh = new THREE.Mesh(deepWaterGeo, deepWaterMat);
  deepWaterMesh.position.set(0, -1.5 * yStep, 0);
  dynamic3DGroup.add(deepWaterMesh);

  for (let sr = 0; sr < 9; sr++) {
    for (let sc = 0; sc < 9; sc++) {
      const wx = sc * cellSize - half + 0.5;
      const wz = sr * cellSize - half + 0.5;
      const isLand = sr >= 2 && sr <= 6 && sc >= 2 && sc <= 6;

      if (!isLand) {
        // Sea tile (unclaimable neutral water)
        const waterGeo = new THREE.BoxGeometry(0.96, 0.14, 0.96);
        const waterMat = new THREE.MeshLambertMaterial({
          color: isDark ? 0x173a5c : 0x5bb8f5,
          transparent: true,
          opacity: 0.45
        });
        const wMesh = new THREE.Mesh(waterGeo, waterMat);
        wMesh.position.set(wx, -0.07, wz);
        wMesh.userData = { pickType: "sea", r: sr, c: sc };
        dynamic3DGroup.add(wMesh);
      } else {
        const lr = sr - 2;
        const lc = sc - 2;
        const box = gameState.boxes[lr][lc];

        // Land surface: earthy brown/green when unclaimed, owner's colour when claimed
        const baseColor =
          box.owner === -1 ? 0x8b6f47 : new THREE.Color(getColorHex(box.owner)).getHex();
        const opacity = box.owner === -1 ? 0.72 : box.t === 0 ? 0.55 : 0.88;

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

        // Claimed territory vertical column (air above + water below)
        if (box.owner !== -1) {
          const ownerHex = new THREE.Color(getColorHex(box.owner)).getHex();
          const colHeight = 7 * yStep;
          const colGeo = new THREE.BoxGeometry(0.86, colHeight, 0.86);
          const colEdges = new THREE.EdgesGeometry(colGeo);
          const colLine = new THREE.LineSegments(
            colEdges,
            new THREE.LineBasicMaterial({ color: ownerHex, transparent: true, opacity: 0.35 })
          );
          colLine.position.set(wx, 0.28 + colHeight / 2, wz);
          dynamic3DGroup.add(colLine);

          const airTint = new THREE.Mesh(
            new THREE.BoxGeometry(0.84, colHeight, 0.84),
            new THREE.MeshBasicMaterial({
              color: isDark ? 0xe2e8f0 : 0xffffff,
              transparent: true,
              opacity: 0.04,
              depthWrite: false
            })
          );
          airTint.position.set(wx, 0.28 + colHeight / 2, wz);
          dynamic3DGroup.add(airTint);
        }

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
            
