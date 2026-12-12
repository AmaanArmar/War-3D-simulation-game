// External LLM / API-key modes are intentionally parked under maintenance until ready.
const AI_MAINTENANCE_LOCKED = true;

function runEasyTurn(playerIdx) {
  const res = gameState.resources[playerIdx];

  // 1. Optional tank base on an available non-capital land
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx && !b.cap && !b.bld) {
        if (res.coins >= CONSTANTS.COSTS.tank_base + 2 && Math.random() < 0.5) {
          buildStructure(r, c, "tank_base");
          break;
        }
      }
    }
  }

  // 2. Spawn tank on any tank base without one
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx && b.bld === "tank_base" && !b.tk && res.coins >= CONSTANTS.COSTS.tank) {
        spawnUnitAtBuilding(r, c, "tank");
      }
    }
  }

  // 3. Spend all available points deploying soldiers onto own lands
  const ownLands = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (gameState.boxes[r][c].owner === playerIdx) ownLands.push([r, c]);
    }
  }
  if (ownLands.length > 0) {
    while (res.points > 0) {
      const [r, c] = ownLands[Math.floor(Math.random() * ownLands.length)];
      deploySoldier(r, c);
    }
  }

  // 4. Advance / attack with soldiers
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const box = gameState.boxes[r][c];
      if (box.owner === playerIdx && box.mv > 0) {
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
          const nb = gameState.boxes[nr][nc];
          if (nb.owner !== -1 && nb.owner !== playerIdx && box.mv >= 2) {
            executeSoldierMove(r, c, nr, nc, box.mv);
            break;
          }
        }
      }
    }
  }

  // 5. Attack with tanks when adjacent to an enemy land
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const box = gameState.boxes[r][c];
      if (box.owner === playerIdx && box.tk && box.tk.a) {
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
          const nb = gameState.boxes[nr][nc];
          if (nb.owner !== -1 && nb.owner !== playerIdx) {
            moveOrAttackTank(r, c, nr, nc);
            break;
          }
        }
      }
    }
  }
}

function triggerAIIfNeeded() {
  if (gameState.phase === "setup" || gameState.phase === "over") return;
  const p = gameState.players[gameState.currentPlayer];
  if (!p || !p.isAI) return;

  if (AI_MAINTENANCE_LOCKED && p.aiType !== "easy") {
    gameState.busy = false;
    return;
  }

  gameState.busy = true;
  if (typeof renderAll === "function") renderAll();

  setTimeout(() => {
    if (gameState.phase === "draw") {
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 5; c++) {
          if (gameState.hEdges[r][c] === -1) {
            gameState.busy = false;
            claimEdge("h", r, c);
            return;
          }
        }
      }
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          if (gameState.vEdges[r][c] === -1) {
            gameState.busy = false;
            claimEdge("v", r, c);
            return;
          }
        }
      }
    }

    if (gameState.phase === "cap") {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (gameState.boxes[r][c].owner === gameState.currentPlayer) {
            gameState.busy = false;
            pickCapital(r, c);
            return;
          }
        }
      }
    }

    if (gameState.phase === "war") {
      runEasyTurn(gameState.currentPlayer);
      gameState.busy = false;
      endTurn();
    }
  }, 600);
    }
      
