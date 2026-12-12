const setupDraft = {
  mode: "friend",
  count: 4,
  colors: ["red", "yellow", "blue", "green"]
};

function getContrastTextColor(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.58 ? "#141418" : "#ffffff";
}

function renderColorChips() {
  const container = document.getElementById("color-chips");
  if (!container) return;
  container.innerHTML = "";

  const activeCount = setupDraft.mode === "friend" ? setupDraft.count : 2;
  for (let i = 0; i < activeCount; i++) {
    const colorName = setupDraft.colors[i] || CONSTANTS.COLORS[i];
    const hex = CONSTANTS.COLOR_HEX[colorName];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-chip";
    btn.style.backgroundColor = hex;
    btn.style.color = getContrastTextColor(hex);

    const label =
      i === 1 && setupDraft.mode === "easy"
        ? `Computer: ${capitalize(colorName)}`
        : `Player ${i + 1}: ${capitalize(colorName)}`;
    btn.textContent = label;

    btn.addEventListener("click", () => {
      cyclePlayerColor(i, activeCount);
      renderColorChips();
    });
    container.appendChild(btn);
  }
}

function cyclePlayerColor(playerSlot, activeCount) {
  const allColors = CONSTANTS.COLORS;
  const currentColor = setupDraft.colors[playerSlot];
  const startIdx = allColors.indexOf(currentColor);

  for (let step = 1; step <= allColors.length; step++) {
    const candidate = allColors[(startIdx + step) % allColors.length];
    const usedBySlot = setupDraft.colors
      .slice(0, activeCount)
      .findIndex((c, idx) => idx !== playerSlot && c === candidate);

    if (usedBySlot === -1) {
      setupDraft.colors[playerSlot] = candidate;
      return;
    } else {
      // Swap colours so every active player keeps a distinct colour
      const previous = setupDraft.colors[playerSlot];
      setupDraft.colors[playerSlot] = candidate;
      setupDraft.colors[usedBySlot] = previous;
      return;
    }
  }
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

function initSetupScreen() {
  const modeButtons = document.querySelectorAll(".mode-btn:not([disabled])");
  const countRow = document.getElementById("player-count-row");
  const countButtons = document.querySelectorAll(".seg-btn");
  const startBtn = document.getElementById("btn-start-game");

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      setupDraft.mode = btn.dataset.mode || "friend";
      if (countRow) countRow.hidden = setupDraft.mode !== "friend";
      renderColorChips();
    });
  });

  countButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      countButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      setupDraft.count = Number(btn.dataset.count) || 4;
      renderColorChips();
    });
  });

  if (startBtn) {
    startBtn.addEventListener("click", () => {
      if (gameState.phase === "over") {
        openSetupOverlay();
        return;
      }
      startGameFromSetup();
    });
  }

  renderColorChips();
}

function openSetupOverlay() {
  const overlay = document.getElementById("setup-overlay");
  const title = document.getElementById("setup-title");
  const rules = document.getElementById("setup-rules");
  const options = document.getElementById("setup-options");
  const startBtn = document.getElementById("btn-start-game");

  gameState.phase = "setup";
  if (title) title.textContent = "Squares";
  if (rules) {
    rules.textContent =
      "1. Connect dots, claim squares. 2. Pick a capital. 3. Deploy soldiers and conquer. Lose your capital and you're out.";
  }
  if (options) options.hidden = false;
  if (startBtn) startBtn.textContent = "Start";
  if (overlay) overlay.hidden = false;
  renderColorChips();
}

function startGameFromSetup() {
  resetStateForSetup();
  nextUnitId = 1;

  const activeCount = setupDraft.mode === "friend" ? setupDraft.count : 2;
  gameState.mode = setupDraft.mode;
  gameState.playerCount = activeCount;
  gameState.players = [];
  gameState.resources = [];

  for (let i = 0; i < activeCount; i++) {
    const isComputerSlot = setupDraft.mode === "easy" && i === 1;
    gameState.players.push({
      index: i,
      color: setupDraft.colors[i] || CONSTANTS.COLORS[i],
      isAI: isComputerSlot,
      aiType: isComputerSlot ? "easy" : null
    });
    gameState.resources.push({
      points: CONSTANTS.START_POINTS,
      coins: CONSTANTS.START_COINS
    });
  }

  gameState.currentPlayer = 0;
  gameState.phase = "draw";

  const overlay = document.getElementById("setup-overlay");
  if (overlay) overlay.hidden = true;

  renderAll();
  triggerAIIfNeeded();
}

function renderHUD() {
  const hud = document.getElementById("hud");
  const l1 = document.getElementById("hud-line-1");
  const l2 = document.getElementById("hud-line-2");
  const l3 = document.getElementById("hud-line-3");
  if (!hud || !l1 || !l2 || !l3) return;

  if (gameState.phase === "setup") {
    hud.hidden = true;
    return;
  }
  hud.hidden = false;

  const cur = gameState.players[gameState.currentPlayer];
  const colorHex = getColorHex(gameState.currentPlayer);
  const label = getPlayerLabel(gameState.currentPlayer);

  if (gameState.phase === "draw") {
    l1.innerHTML = `<span style="color:${colorHex}">●</span> ${label} — connect two dots`;
    l3.textContent = "Claim squares on the 5×5 island. All 25 squares unlock capitals & 3D war.";
  } else if (gameState.phase === "cap") {
    l1.innerHTML = `<span style="color:${colorHex}">●</span> ${label} — tap one of your squares to make it your capital`;
    l3.textContent = "Your capital starts with extra soldiers and HP. Losing it eliminates your empire.";
  } else if (gameState.phase === "war") {
    const res = gameState.resources[gameState.currentPlayer] || { points: 0, coins: 0 };
    const inc = computeIncomePerTurn(gameState.currentPlayer);
    const coinInc = computeCoinIncome(gameState.currentPlayer);
    l1.innerHTML = `<span style="color:${colorHex}">●</span> ${label} — War Phase`;
    l2.textContent = `Points: ${res.points} (+${inc}/turn) · Coins: ${res.coins} (+${coinInc}/turn)`;
    l3.textContent = "3D Column Control: claiming a square claims its land, air column above, and water column below.";
  } else if (gameState.phase === "over") {
    l1.textContent =
      gameState.winner >= 0 ? `${getPlayerLabel(gameState.winner)} wins!` : "Game Over";
    l2.textContent = "";
    l3.textContent = "Tap Play Again to start a new match.";
  }

  // Scoreboard line across players
  const parts = gameState.players.map((p) => {
    let owned = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (gameState.boxes[r][c].owner === p.index) owned++;
      }
    }
    const hex = CONSTANTS.COLOR_HEX[p.color];
    const pName =
      p.aiType === "easy" ? `${capitalize(p.color)} (CPU)` : `${capitalize(p.color)}`;
    return `<span style="color:${hex}">●</span> ${pName} ${owned}`;
  });
  l2.innerHTML = parts.join(" · ");
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function render2DBoard() {
  const svg = document.getElementById("board-2d");
  if (!svg) return;
  svg.innerHTML = "";

  // Outer 9x9 sea backdrop
  svg.appendChild(createSvgEl("rect", { x: 0, y: 0, width: 900, height: 900, rx: 18, fill: "#cde7fa" }));

  // Subtle sea wave lines outside the 5x5 land island
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const onIsland = r >= 2 && r <= 6 && c >= 2 && c <= 6;
      if (onIsland) continue;
      const wx = 50 + c * 90 + 45;
      const wy = 50 + r * 90 + 45;
      svg.appendChild(
        createSvgEl("path", {
          d: `M ${wx - 16} ${wy} Q ${wx - 8} ${wy - 7} ${wx} ${wy} T ${wx + 16} ${wy}`,
          fill: "none",
          stroke: "#ffffff",
          "stroke-width": 2.5,
          "stroke-linecap": "round",
          opacity: 0.75
        })
      );
    }
  }

  // Central 5x5 land island (x: 200..700, y: 200..700, step = 100)
  const origin = 200;
  const step = 100;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const box = gameState.boxes[r][c];
      const x = origin + c * step;
      const y = origin + r * step;

      let fill = "#fbfbfd";
      if (box.owner !== -1) {
        fill = getColorHex(box.owner);
      }

      const cell = createSvgEl("rect", {
        x,
        y,
        width: step,
        height: step,
        fill,
        "fill-opacity": box.owner === -1 ? 0.95 : 0.28,
        stroke: "rgba(0,0,0,0.08)",
        "stroke-width": 1
      });

      if (gameState.phase === "cap" && box.owner === gameState.currentPlayer && !box.cap) {
        cell.style.cursor = "pointer";
        cell.setAttribute("stroke", getColorHex(gameState.currentPlayer));
        cell.setAttribute("stroke-width", 3);
        cell.addEventListener("click", () => {
          if (!gameState.busy) pickCapital(r, c);
        });
      }
      svg.appendChild(cell);

      // Show soldiers & HP once in capital or war phase
      if (box.owner !== -1 && (gameState.phase === "cap" || gameState.phase === "war")) {
        const badge = createSvgEl("text", {
          x: x + step / 2,
          y: y + step / 2 - 4,
          "text-anchor": "middle",
          "font-size": box.cap ? "22" : "18",
          "font-weight": "700",
          fill: "#1b1b22"
        });
        badge.textContent = box.cap ? `★ ${box.t}` : `${box.t}`;
        svg.appendChild(badge);

        const hpTxt = createSvgEl("text", {
          x: x + step / 2,
          y: y + step / 2 + 18,
          "text-anchor": "middle",
          "font-size": "13",
          "font-weight": "600",
          fill: "#4b5563"
        });
        hpTxt.textContent = `♥${box.hp}`;
        svg.appendChild(hpTxt);
      }
    }
  }

  // Draw claimed horizontal & vertical edges + tappable hit targets during draw phase
  const canTapEdges =
    gameState.phase === "draw" &&
    !gameState.busy &&
    !(gameState.players[gameState.currentPlayer] && gameState.players[gameState.currentPlayer].isAI);

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const owner = gameState.hEdges[r][c];
      const x1 = origin + c * step;
      const y1 = origin + r * step;
      const x2 = x1 + step;

      if (owner !== -1) {
        svg.appendChild(
          createSvgEl("line", {
            x1,
            y1,
            x2,
            y2: y1,
            stroke: getColorHex(owner),
            "stroke-width": 7,
            "stroke-linecap": "round"
          })
        );
      } else if (canTapEdges) {
        const hit = createSvgEl("line", {
          x1,
          y1,
          x2,
          y2: y1,
          stroke: "transparent",
          "stroke-width": 26,
          style: "cursor:pointer"
        });
        hit.addEventListener("click", () => claimEdge("h", r, c));
        svg.appendChild(hit);
      }
    }
  }

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const owner = gameState.vEdges[r][c];
      const x1 = origin + c * step;
      const y1 = origin + r * step;
      const y2 = y1 + step;

      if (owner !== -1) {
        svg.appendChild(
          createSvgEl("line", {
            x1,
            y1,
            x2: x1,
            y2,
            stroke: getColorHex(owner),
            "stroke-width": 7,
            "stroke-linecap": "round"
          })
        );
      } else if (canTapEdges) {
        const hit = createSvgEl("line", {
          x1,
          y1,
          x2: x1,
          y2,
          stroke: "transparent",
          "stroke-width": 26,
          style: "cursor:pointer"
        });
        hit.addEventListener("click", () => claimEdge("v", r, c));
        svg.appendChild(hit);
      }
    }
  }

  // Grid dots (6x6 on the 5x5 island)
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      svg.appendChild(
        createSvgEl("circle", {
          cx: origin + c * step,
          cy: origin + r * step,
          r: 7,
          fill: "#3a3a44"
        })
      );
    }
  }
}

function renderWarPanelAndControls() {
  const controls = document.getElementById("controls");
  const panel = document.getElementById("panel");
  if (!controls || !panel) return;

  if (gameState.phase !== "war") {
    controls.hidden = true;
    panel.hidden = true;
    return;
  }

  controls.hidden = false;
  panel.hidden = false;

  const pIdx = gameState.currentPlayer;
  const res = gameState.resources[pIdx];
  const sel = gameState.ui.selectedLand;

  document.querySelectorAll(".ctrl-btn").forEach((b) => b.classList.remove("active"));
  if (gameState.warMode === "dep") document.getElementById("btn-mode-dep")?.classList.add("active");
  if (gameState.warMode === "mov") document.getElementById("btn-mode-mov")?.classList.add("active");
  if (gameState.warMode === "bld") document.getElementById("btn-mode-bld")?.classList.add("active");

  if (!sel || gameState.boxes[sel.r][sel.c].owner !== pIdx) {
    panel.innerHTML = `<div class="panel-title">3D War · ${getPlayerLabel(pIdx)}</div>
      <div class="panel-sub">Tap one of your coloured land squares in the 3D cube to deploy troops, move/attack, or build.</div>`;
    return;
  }

  const box = gameState.boxes[sel.r][sel.c];
  let html = `<div class="panel-title">Tile (${sel.r}, ${sel.c}) · Soldiers: ${box.t} (Movable: ${box.mv}) · HP: ${box.hp}</div>`;

  if (gameState.warMode === "dep") {
    html += `<div class="panel-row">
      <button type="button" class="btn-small btn-primary" id="act-deploy-1" ${res.points < 1 ? "disabled" : ""}>Deploy +1 Soldier (1 pt)</button>
    </div>`;
  } else if (gameState.warMode === "mov") {
    const dirs = [
      { label: "Up", dr: -1, dc: 0 },
      { label: "Down", dr: 1, dc: 0 },
      { label: "Left", dr: 0, dc: -1 },
      { label: "Right", dr: 0, dc: 1 }
    ];
    html += `<div class="panel-row">`;
    for (const d of dirs) {
      const nr = sel.r + d.dr;
      const nc = sel.c + d.dc;
      const valid = nr >= 0 && nr < 5 && nc >= 0 && nc < 5 && box.mv >= 1;
      html += `<button type="button" class="btn-small" data-move-dir="${d.dr},${d.dc}" ${valid ? "" : "disabled"}>Move ${d.label}</button>`;
    }
    html += `</div>`;
  } else if (gameState.warMode === "bld") {
    const types = ["tank_base", "bunker", "airfield", "port"];
    html += `<div class="panel-row">`;
    for (const t of types) {
      const cost = CONSTANTS.COSTS[t];
      const disabled = res.coins < cost || box.cap || Boolean(box.bld);
      html += `<button type="button" class="btn-small" data-build-type="${t}" ${disabled ? "disabled" : ""}>${t.replace("_", " ")} (${cost}c)</button>`;
    }
    if (box.bld === "tank_base" && !box.tk) {
      html += `<button type="button" class="btn-small btn-primary" id="act-spawn-tank" ${res.coins < CONSTANTS.COSTS.tank ? "disabled" : ""}>Spawn Tank (${CONSTANTS.COSTS.tank}c)</button>`;
    }
    html += `</div>`;
  }

  panel.innerHTML = html;

  document.getElementById("act-deploy-1")?.addEventListener("click", () => {
    deploySoldier(sel.r, sel.c);
  });

  panel.querySelectorAll("[data-move-dir]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [dr, dc] = btn.dataset.moveDir.split(",").map(Number);
      executeSoldierMove(sel.r, sel.c, sel.r + dr, sel.c + dc, 1);
    });
  });

  panel.querySelectorAll("[data-build-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      buildStructure(sel.r, sel.c, btn.dataset.buildType);
    });
  });

  document.getElementById("act-spawn-tank")?.addEventListener("click", () => {
    spawnUnitAtBuilding(sel.r, sel.c, "tank");
  });
}

function onBoardLandTap(r, c) {
  if (gameState.phase !== "war") return;
  const pIdx = gameState.currentPlayer;
  const box = gameState.boxes[r][c];
  if (!box) return;

  if (gameState.ui.selectedTank && gameState.warMode === "mov") {
    const moved = moveOrAttackTank(gameState.ui.selectedTank.r, gameState.ui.selectedTank.c, r, c);
    if (moved) {
      gameState.ui.selectedTank = null;
      return;
    }
  }

  if (box.owner === pIdx) {
    gameState.ui.selectedLand = { r, c };
    if (box.tk && gameState.warMode === "mov") {
      gameState.ui.selectedTank = { r, c };
    }
    renderAll();
  }
}

function onBoardSeaTap(r, c, unitId) {
  if (gameState.phase !== "war") return;
  if (unitId) {
    gameState.ui.selectedSeaId = unitId;
    renderAll();
    return;
  }
  if (gameState.ui.selectedSeaId) {
    moveOrAttackSea(gameState.ui.selectedSeaId, r, c, gameState.ui.targetDepth);
  }
}

function onBoardPlaneTap(r, c, planeId) {
  if (gameState.phase !== "war") return;
  if (planeId) {
    gameState.ui.selectedPlaneId = planeId;
    renderAll();
    return;
  }
  if (gameState.ui.selectedPlaneId) {
    moveOrAttackPlane(gameState.ui.selectedPlaneId, r, c, gameState.ui.targetAlt);
  }
}

function renderAll() {
  renderHUD();

  const overlay = document.getElementById("setup-overlay");
  const svg = document.getElementById("board-2d");
  const board3d = document.getElementById("board-3d");
  const layerBar = document.getElementById("layer-bar");

  if (gameState.phase === "over") {
    const title = document.getElementById("setup-title");
    const rules = document.getElementById("setup-rules");
    const options = document.getElementById("setup-options");
    const startBtn = document.getElementById("btn-start-game");
    if (overlay) overlay.hidden = false;
    if (title) title.textContent = "Game Over";
    if (rules) {
      rules.textContent =
        gameState.winner >= 0
          ? `${getPlayerLabel(gameState.winner)} captured the island!`
          : "Match ended.";
    }
    if (options) options.hidden = true;
    if (startBtn) startBtn.textContent = "Play Again";
    return;
  }

  if (gameState.phase === "setup") {
    if (overlay) overlay.hidden = false;
    return;
  }

  if (overlay) overlay.hidden = true;

  const use3D = gameState.phase === "war" && gameState.ui.viewMode === "3d";
  if (svg) svg.hidden = use3D;
  if (board3d) board3d.hidden = !use3D;
  if (layerBar) layerBar.hidden = !use3D;

  if (!use3D) {
    render2DBoard();
  } else {
    init3DScene();
    resize3DScene();
    rebuild3DEntities();
    const readout = document.getElementById("layer-readout");
    if (readout) {
      const lvl = gameState.ui.layerLevel;
      readout.textContent = lvl >= 0 ? `Air Alt ${Math.max(1, lvl)}` : `Sea Depth ${Math.abs(lvl)}`;
    }
  }

  renderWarPanelAndControls();
}

function bindWarButtons() {
  document.getElementById("btn-mode-dep")?.addEventListener("click", () => {
    gameState.warMode = "dep";
    gameState.ui.selectedTank = null;
    renderAll();
  });

  document.getElementById("btn-mode-mov")?.addEventListener("click", () => {
    gameState.warMode = "mov";
    renderAll();
  });

  document.getElementById("btn-mode-bld")?.addEventListener("click", () => {
    gameState.warMode = "bld";
    gameState.ui.selectedTank = null;
    renderAll();
  });

  document.getElementById("btn-end-turn")?.addEventListener("click", () => {
    if (!gameState.busy) endTurn();
  });

  document.getElementById("btn-layer-up")?.addEventListener("click", () => {
    gameState.ui.layerLevel = Math.min(CONSTANTS.MAX_ALTITUDE, gameState.ui.layerLevel + 1);
    if (gameState.ui.layerLevel > 0) gameState.ui.targetAlt = gameState.ui.layerLevel;
    renderAll();
  });

  document.getElementById("btn-layer-down")?.addEventListener("click", () => {
    gameState.ui.layerLevel = Math.max(-CONSTANTS.MAX_DEPTH, gameState.ui.layerLevel - 1);
    if (gameState.ui.layerLevel < 0) gameState.ui.targetDepth = Math.abs(gameState.ui.layerLevel);
    renderAll();
  });

  document.getElementById("btn-camera-reset")?.addEventListener("click", () => {
    reset3DCamera();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSetupScreen();
  bindWarButtons();
  renderAll();
});
