let nextUnitId = 1;
function allocUnitId(prefix) {
  return `${prefix}_${nextUnitId++}`;
}

function getColorHex(playerIdx) {
  const p = gameState.players[playerIdx];
  if (!p) return CONSTANTS.COLOR_HEX.red;
  return CONSTANTS.COLOR_HEX[p.color] || CONSTANTS.COLOR_HEX.red;
}

function getPlayerLabel(playerIdx) {
  const p = gameState.players[playerIdx];
  if (!p) return "Player";
  const colorTitle = p.color.charAt(0).toUpperCase() + p.color.slice(1);
  if (p.aiType === "easy") return `${colorTitle} (Computer)`;
  if (p.aiType === "gemini") return `${colorTitle} (Gemini)`;
  if (p.aiType === "claude") return `${colorTitle} (Claude)`;
  return `Player ${p.index + 1} · ${colorTitle}`;
}

function computeIncomePerTurn(playerIdx) {
  let activeLands = 0;
  let totalSoldiers = 0;
  let bunkers = 0;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx) {
        if (b.t >= 1) activeLands++;
        totalSoldiers += b.t;
        if (b.bld === "bunker") bunkers++;
      }
    }
  }
  return activeLands + Math.floor(totalSoldiers / 4) + bunkers * 2;
}

function computeCoinIncome(playerIdx) {
  let coins = CONSTANTS.BASE_COIN_INCOME;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx && b.bld) {
        coins += CONSTANTS.INCOME_PER_BUILDING[b.bld] || 0;
      }
    }
  }
  return coins;
}

function getAlivePlayersWithCapital() {
  const alive = [];
  for (let i = 0; i < gameState.players.length; i++) {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const b = gameState.boxes[r][c];
        if (b.owner === i && b.cap) {
          alive.push(i);
          r = 5;
          break;
        }
      }
    }
  }
  return alive;
}

function startTurn(playerIdx) {
  gameState.currentPlayer = playerIdx;
  gameState.warMode = "dep";
  gameState.attackTab = "troops";
  gameState.ui.selectedLand = null;
  gameState.ui.aimedArrow = null;
  gameState.ui.arrows = [];
  gameState.ui.selectedTank = null;
  gameState.ui.selectedSeaId = null;
  gameState.ui.selectedPlaneId = null;

  const res = gameState.resources[playerIdx];
  const income = computeIncomePerTurn(playerIdx);
  const coinGain = computeCoinIncome(playerIdx);
  res.points += income;
  res.coins += coinGain;

  const hasCap = getAlivePlayersWithCapital().includes(playerIdx);
  if (!hasCap) {
    gameState.seaUnits = gameState.seaUnits.filter((u) => u.owner !== playerIdx);
    gameState.planes = gameState.planes.filter((pl) => pl.owner !== playerIdx);
  }

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx) {
        b.mv = b.t;
        if (b.tk) {
          b.tk.m = CONSTANTS.UNITS.tank.moves;
          b.tk.a = true;
        }
      }
    }
  }

  for (const u of gameState.seaUnits) {
    if (u.owner === playerIdx) {
      u.m = CONSTANTS.UNITS[u.type].moves;
      u.a = true;
    }
  }

  for (const pl of gameState.planes) {
    if (pl.owner === playerIdx) {
      pl.m = CONSTANTS.UNITS[pl.type].moves;
      pl.a = true;
      if (pl.cd > 0) pl.cd = Math.max(0, pl.cd - 1);
    }
  }

  renderAll();
  triggerAIIfNeeded();
}

function endTurn() {
  if (gameState.phase !== "war") return;
  const alive = getAlivePlayersWithCapital();
  if (alive.length <= 1) {
    gameState.winner = alive[0] ?? -1;
    gameState.phase = "over";
    renderAll();
    return;
  }
  const curIdx = alive.indexOf(gameState.currentPlayer);
  const nextIdx = alive[(curIdx + 1) % alive.length];
  startTurn(nextIdx);
}

function isBoxCompleted(r, c) {
  return (
    gameState.hEdges[r][c] !== -1 &&
    gameState.hEdges[r + 1][c] !== -1 &&
    gameState.vEdges[r][c] !== -1 &&
    gameState.vEdges[r][c + 1] !== -1
  );
}

function claimEdge(kind, r, c) {
  if (gameState.phase !== "draw" || gameState.busy) return false;
  if (kind === "h") {
    if (gameState.hEdges[r][c] !== -1) return false;
    gameState.hEdges[r][c] = gameState.currentPlayer;
  } else if (kind === "v") {
    if (gameState.vEdges[r][c] !== -1) return false;
    gameState.vEdges[r][c] = gameState.currentPlayer;
  } else {
    return false;
  }

  let completedCount = 0;
  const candidates =
    kind === "h"
      ? [
          [r - 1, c],
          [r, c]
        ]
      : [
          [r, c - 1],
          [r, c]
        ];

  for (const [br, bc] of candidates) {
    if (br >= 0 && br < 5 && bc >= 0 && bc < 5 && isBoxCompleted(br, bc)) {
      const box = gameState.boxes[br][bc];
      if (box.owner === -1) {
        box.owner = gameState.currentPlayer;
        box.hp = CONSTANTS.LAND_HP;
        box.t = CONSTANTS.LAND_SOLDIERS;
        box.mv = 0;
        box.cap = false;
        completedCount++;
      }
    }
  }

  let totalClaimed = 0;
  for (let br = 0; br < 5; br++) {
    for (let bc = 0; bc < 5; bc++) {
      if (gameState.boxes[br][bc].owner !== -1) totalClaimed++;
    }
  }

  if (totalClaimed >= 25) {
    const ownersWithBoxes = [];
    for (let i = 0; i < gameState.players.length; i++) {
      let count = 0;
      for (let br = 0; br < 5; br++) {
        for (let bc = 0; bc < 5; bc++) {
          if (gameState.boxes[br][bc].owner === i) count++;
        }
      }
      if (count > 0) ownersWithBoxes.push(i);
    }

    if (ownersWithBoxes.length <= 1) {
      gameState.winner = ownersWithBoxes[0] ?? 0;
      gameState.phase = "over";
      renderAll();
      return true;
    }

    gameState.capQueue = ownersWithBoxes;
    gameState.capStep = 0;
    gameState.currentPlayer = gameState.capQueue[0];
    gameState.phase = "cap";
    renderAll();
    triggerAIIfNeeded();
    return true;
  }

  if (completedCount === 0) {
    gameState.currentPlayer = (gameState.currentPlayer + 1) % gameState.players.length;
  }

  renderAll();
  triggerAIIfNeeded();
  return true;
}

function pickCapital(r, c) {
  if (gameState.phase !== "cap" || gameState.busy) return false;
  const box = gameState.boxes[r][c];
  if (!box || box.owner !== gameState.currentPlayer || box.cap) return false;

  box.cap = true;
  box.hp = CONSTANTS.CAP_HP;
  box.t = Math.max(box.t, CONSTANTS.CAP_SOLDIERS);
  box.mv = box.t;
  box.bld = null;

  gameState.capStep++;
  if (gameState.capStep < gameState.capQueue.length) {
    gameState.currentPlayer = gameState.capQueue[gameState.capStep];
    renderAll();
    triggerAIIfNeeded();
    return true;
  }

  gameState.phase = "war";
  gameState.ui.viewMode = "3d";
  for (let i = 0; i < gameState.players.length; i++) {
    gameState.resources[i].points = CONSTANTS.START_POINTS;
    gameState.resources[i].coins = CONSTANTS.START_COINS;
  }
  startTurn(gameState.capQueue[0]);
  return true;
}

function deploySoldier(r, c) {
  if (gameState.phase !== "war") return false;
  const pIdx = gameState.currentPlayer;
  const res = gameState.resources[pIdx];
  const box = gameState.boxes[r][c];
  if (!box || box.owner !== pIdx || res.points < 1) return false;

  res.points -= 1;
  box.t += 1;
  box.mv += 1;
  renderAll();
  return true;
}

function applyDamageToLand(attackerIdx, targetBox, rawDamage, allowCapture = true, capturedSoldiers = 1) {
  let dmg = rawDamage;
  const res = gameState.resources[attackerIdx];
  const isBunker = targetBox.bld === "bunker";
  const defenderOwner = targetBox.owner;

  if (defenderOwner !== -1 && defenderOwner !== attackerIdx && targetBox.t > 0) {
    const maxAbsorb = isBunker ? targetBox.t * 2 : targetBox.t;
    const absorbed = Math.min(dmg, maxAbsorb);
    dmg -= absorbed;
    const killed = isBunker ? Math.ceil(absorbed / 2) : absorbed;
    targetBox.t = Math.max(0, targetBox.t - killed);
    targetBox.mv = Math.min(targetBox.mv, targetBox.t);
    res.coins += killed * CONSTANTS.REWARDS.soldier;
  }

  if (dmg > 0 && targetBox.tk) {
    if (dmg >= targetBox.tk.hp) {
      dmg -= targetBox.tk.hp;
      targetBox.tk = null;
      res.coins += CONSTANTS.REWARDS.tank;
    } else {
      targetBox.tk.hp -= dmg;
      dmg = 0;
    }
  }

  if (
    defenderOwner !== -1 &&
    defenderOwner !== attackerIdx &&
    dmg === 0 &&
    targetBox.t === 0 &&
    !targetBox.tk &&
    !targetBox.cap
  ) {
    targetBox.owner = -1;
    targetBox.bld = null;
    targetBox.hp = CONSTANTS.LAND_HP;
    targetBox.mv = 0;
    return { captured: false, wipedNeutral: true };
  }

  if (dmg > 0 && defenderOwner !== -1 && defenderOwner !== attackerIdx) {
    if (!allowCapture) {
      targetBox.hp = Math.max(1, targetBox.hp - dmg);
      return { captured: false };
    }

    targetBox.hp -= dmg;
    if (targetBox.hp <= 0) {
      const hadBuilding = Boolean(targetBox.bld);
      const wasCapital = Boolean(targetBox.cap);

      targetBox.owner = attackerIdx;
      targetBox.hp = CONSTANTS.CAPTURED_HP;
      targetBox.t = capturedSoldiers;
      targetBox.mv = 0;
      targetBox.bld = null;
      targetBox.tk = null;
      targetBox.cap = false;

      res.coins += CONSTANTS.REWARDS.capture_land;
      if (hadBuilding) res.coins += CONSTANTS.REWARDS.capture_building;
      if (wasCapital) {
        res.coins += CONSTANTS.REWARDS.capture_capital;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 5; c++) {
            const b = gameState.boxes[r][c];
            if (b.owner === defenderOwner) {
              b.owner = attackerIdx;
              b.t = 0;
              b.mv = 0;
              b.cap = false;
              b.tk = null;
            }
          }
        }
        const alive = getAlivePlayersWithCapital();
        if (alive.length <= 1) {
          gameState.winner = alive[0] ?? attackerIdx;
          gameState.phase = "over";
        }
      }
      return { captured: true, wasCapital };
    }
  }

  return { captured: false };
}

function executeSoldierMove(fr, fc, tr, tc, count) {
  if (gameState.phase !== "war") return false;
  const pIdx = gameState.currentPlayer;
  const src = gameState.boxes[fr][fc];
  const dst = gameState.boxes[tr][tc];
  const manhattan = Math.abs(fr - tr) + Math.abs(fc - tc);
  if (manhattan !== 1) return false;
  if (!src || src.owner !== pIdx || src.mv < count || count <= 0) return false;

  src.t -= count;
  src.mv -= count;

  if (dst.owner === pIdx) {
    dst.t += count;
  } else if (dst.owner === -1) {
    dst.owner = pIdx;
    dst.t = count;
    dst.mv = 0;
  } else {
    applyDamageToLand(pIdx, dst, count, true, CONSTANTS.CAPTURED_SOLDIERS);
  }

  gameState.ui.arrows.push({ fr, fc, tr, tc, count, owner: pIdx });
  gameState.ui.aimedArrow = null;
  if (src.mv <= 0) {
    gameState.ui.selectedLand = null;
  }
  renderAll();
  return true;
}

function buildStructure(r, c, bldType) {
  if (gameState.phase !== "war") return false;
  const pIdx = gameState.currentPlayer;
  const res = gameState.resources[pIdx];
  const box = gameState.boxes[r][c];
  const cost = CONSTANTS.COSTS[bldType];
  if (!cost || res.coins < cost) return false;
  if (!box || box.owner !== pIdx || box.cap || box.bld) return false;
  if (bldType === "port" && r !== 0 && r !== 4 && c !== 0 && c !== 4) return false;

  res.coins -= cost;
  box.bld = bldType;
  if (bldType === "bunker") {
    box.hp += 8;
  }
  renderAll();
  return true;
}

function spawnUnitAtBuilding(r, c, unitType) {
  if (gameState.phase !== "war") return false;
  const pIdx = gameState.currentPlayer;
  const res = gameState.resources[pIdx];
  const box = gameState.boxes[r][c];
  const cost = CONSTANTS.COSTS[unitType];
  if (!cost || res.coins < cost || !box || box.owner !== pIdx) return false;

  if (unitType === "tank") {
    if (box.bld !== "tank_base" || box.tk) return false;
    res.coins -= cost;
    box.tk = { hp: CONSTANTS.UNITS.tank.hp, m: 0, a: false };
    renderAll();
    return true;
  }

  if (unitType === "ship" || unitType === "sub") {
    if (box.bld !== "port") return false;
    const sr = r + CONSTANTS.ISLAND_OFFSET;
    const sc = c + CONSTANTS.ISLAND_OFFSET;
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];
    for (const [dr, dc] of dirs) {
      const nr = sr + dr;
      const nc = sc + dc;
      if (nr < 0 || nr >= 9 || nc < 0 || nc >= 9) continue;
      const onIsland = nr >= 2 && nr <= 6 && nc >= 2 && nc <= 6;
      if (unitType === "ship" && onIsland) continue;
      const occupied = gameState.seaUnits.some((u) => {
        if (u.r !== nr || u.c !== nc) return false;
        if (unitType === "ship") return u.type === "ship";
        return u.type === "sub" && u.d === 1;
      });
      if (!occupied) {
        res.coins -= cost;
        gameState.seaUnits.push({
          id: allocUnitId(unitType),
          type: unitType,
          owner: pIdx,
          r: nr,
          c: nc,
          hp: CONSTANTS.UNITS[unitType].hp,
          m: 0,
          a: false,
          d: unitType === "sub" ? 1 : undefined
        });
        renderAll();
        return true;
      }
    }
    return false;
  }

  if (["fighter", "striker", "bomber"].includes(unitType)) {
    if (box.bld !== "airfield") return false;
    const sr = r + CONSTANTS.ISLAND_OFFSET;
    const sc = c + CONSTANTS.ISLAND_OFFSET;
    const maxAlt = CONSTANTS.UNITS[unitType].maxAlt;
    for (let z = 1; z <= maxAlt; z++) {
      const taken = gameState.planes.some((pl) => pl.r === sr && pl.c === sc && pl.z === z);
      if (!taken) {
        res.coins -= cost;
        gameState.planes.push({
          id: allocUnitId(unitType),
          type: unitType,
          owner: pIdx,
          r: sr,
          c: sc,
          z,
          hp: CONSTANTS.UNITS[unitType].hp,
          m: 0,
          a: false,
          cd: 0
        });
        renderAll();
        return true;
      }
    }
    return false;
  }

  return false;
}

function moveOrAttackTank(fr, fc, tr, tc) {
  const pIdx = gameState.currentPlayer;
  const src = gameState.boxes[fr][fc];
  const dst = gameState.boxes[tr][tc];
  if (!src || !src.tk || src.owner !== pIdx || !dst) return false;

  const dist = Math.abs(fr - tr) + Math.abs(fc - tc);

  if (dst.owner !== -1 && dst.owner !== pIdx && dist === 1 && src.tk.a) {
    src.tk.a = false;
    applyDamageToLand(pIdx, dst, CONSTANTS.UNITS.tank.damage, true, 0);
    renderAll();
    return true;
  }

  if ((dst.owner === pIdx || dst.owner === -1) && !dst.tk && dist >= 1 && dist <= src.tk.m) {
    src.tk.m -= dist;
    dst.tk = src.tk;
    src.tk = null;
    if (dst.owner === -1) {
      dst.owner = pIdx;
      dst.t = 0;
      dst.mv = 0;
    }
    gameState.ui.selectedTank = { r: tr, c: tc };
    renderAll();
    return true;
  }

  return false;
}

function moveOrAttackSea(unitId, tr, tc, desiredDepth) {
  const u = gameState.seaUnits.find((x) => x.id === unitId);
  if (!u || u.owner !== gameState.currentPlayer) return false;

  if (u.type === "ship" && u.a) {
    const manhattan = Math.abs(u.r - tr) + Math.abs(u.c - tc);
    const chebyshev = Math.max(Math.abs(u.r - tr), Math.abs(u.c - tc));

    const targetShip = gameState.seaUnits.find(
      (o) => o.type === "ship" && o.owner !== u.owner && o.r === tr && o.c === tc
    );
    if (targetShip && manhattan <= 2) {
      u.a = false;
      targetShip.hp -= CONSTANTS.UNITS.ship.damage;
      if (targetShip.hp <= 0) {
        gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== targetShip.id);
        gameState.resources[u.owner].coins += CONSTANTS.REWARDS.navy_or_air;
      }
      renderAll();
      return true;
    }

    const targetSub = gameState.seaUnits.find(
      (o) => o.type === "sub" && o.d === 1 && o.owner !== u.owner && o.r === tr && o.c === tc
    );
    if (targetSub && chebyshev <= 1) {
      u.a = false;
      targetSub.hp -= CONSTANTS.UNITS.ship.damage;
      if (targetSub.hp <= 0) {
        gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== targetSub.id);
        gameState.resources[u.owner].coins += CONSTANTS.REWARDS.navy_or_air;
      }
      renderAll();
      return true;
    }

    const lr = tr - CONSTANTS.ISLAND_OFFSET;
    const lc = tc - CONSTANTS.ISLAND_OFFSET;
    if (lr >= 0 && lr < 5 && lc >= 0 && lc < 5 && manhattan <= 2) {
      const land = gameState.boxes[lr][lc];
      if (land.owner !== -1 && land.owner !== u.owner) {
        u.a = false;
        applyDamageToLand(u.owner, land, CONSTANTS.UNITS.ship.damage, false);
        renderAll();
        return true;
      }
    }
  }

  if (u.type === "sub" && u.a) {
    const dist3d = Math.max(Math.abs(u.r - tr), Math.abs(u.c - tc), Math.abs(u.d - 1));
    const targetShip =
      u.d === 1
        ? gameState.seaUnits.find(
            (o) =>
              o.type === "ship" &&
              o.owner !== u.owner &&
              o.r === tr &&
              o.c === tc &&
              Math.abs(u.r - tr) + Math.abs(u.c - tc) <= 2
          )
        : null;
    const targetSub = gameState.seaUnits.find(
      (o) =>
        o.type === "sub" &&
        o.owner !== u.owner &&
        o.r === tr &&
        o.c === tc &&
        Math.max(Math.abs(u.r - o.r), Math.abs(u.c - o.c), Math.abs(u.d - o.d)) <= 2
    );

    if (targetShip) {
      u.a = false;
      targetShip.hp -= CONSTANTS.UNITS.sub.damage;
      if (targetShip.hp <= 0) {
        gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== targetShip.id);
        gameState.resources[u.owner].coins += CONSTANTS.REWARDS.navy_or_air;
      }
      renderAll();
      return true;
    }
    if (targetSub && dist3d <= 2) {
      u.a = false;
      targetSub.hp -= CONSTANTS.UNITS.sub.damage;
      if (targetSub.hp <= 0) {
        gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== targetSub.id);
        gameState.resources[u.owner].coins += CONSTANTS.REWARDS.navy_or_air;
      }
      renderAll();
      return true;
    }
  }

  if (u.type === "ship") {
    const onIsland = tr >= 2 && tr <= 6 && tc >= 2 && tc <= 6;
    const step = Math.abs(u.r - tr) + Math.abs(u.c - tc);
    const blocked = gameState.seaUnits.some((o) => o.id !== u.id && o.type === "ship" && o.r === tr && o.c === tc);
    if (!onIsland && step >= 1 && step <= u.m && !blocked) {
      u.m -= step;
      u.r = tr;
      u.c = tc;
      renderAll();
      return true;
    }
  }

  if (u.type === "sub") {
    const nd = Math.min(CONSTANTS.MAX_DEPTH, Math.max(1, desiredDepth || u.d));
    const cost = Math.max(Math.abs(u.r - tr), Math.abs(u.c - tc), Math.abs(u.d - nd));
    const taken = gameState.seaUnits.some(
      (o) => o.id !== u.id && o.type === "sub" && o.r === tr && o.c === tc && o.d === nd
    );
    if (cost >= 1 && cost <= u.m && !taken) {
      u.m -= cost;
      u.r = tr;
      u.c = tc;
      u.d = nd;
      renderAll();
      return true;
    }
  }

  return false;
}

function moveOrAttackPlane(planeId, tr, tc, desiredAlt) {
  const pl = gameState.planes.find((x) => x.id === planeId);
  if (!pl || pl.owner !== gameState.currentPlayer) return false;
  const maxAlt = CONSTANTS.UNITS[pl.type].maxAlt;
  const nz = Math.min(maxAlt, Math.max(1, desiredAlt || pl.z));

  if (pl.a) {
    if (pl.type === "fighter") {
      const enemyPlane = gameState.planes.find(
        (o) =>
          o.owner !== pl.owner &&
          o.r === tr &&
          o.c === tc &&
          Math.max(Math.abs(pl.r - o.r), Math.abs(pl.c - o.c), Math.abs(pl.z - o.z)) <= 2
      );
      if (enemyPlane) {
        pl.a = false;
        enemyPlane.hp -= CONSTANTS.UNITS.fighter.damage;
        if (enemyPlane.hp <= 0) {
          gameState.planes = gameState.planes.filter((x) => x.id !== enemyPlane.id);
          gameState.resources[pl.owner].coins += CONSTANTS.REWARDS.navy_or_air;
        }
        renderAll();
        return true;
      }
    } else if (pl.type === "striker") {
      const horizDist = Math.max(Math.abs(pl.r - tr), Math.abs(pl.c - tc));
      if (horizDist <= 1) {
        const enemyPlane = gameState.planes.find(
          (o) =>
            o.owner !== pl.owner &&
            o.r === tr &&
            o.c === tc &&
            Math.max(Math.abs(pl.r - o.r) Math.abs(pl.c - o.c), Math.abs(pl.z - o.z)) <= 1
        );
        if (enemyPlane) {
          pl.a = false;
          enemyPlane.hp -= 2;
          if (enemyPlane.hp <= 0) {
            gameState.planes = gameState.planes.filter((x) => x.id !== enemyPlane.id);
            gameState.resources[pl.owner].coins += CONSTANTS.REWARDS.navy_or_air;
          }
          renderAll();
          return true;
        }

        const enemyShip = gameState.seaUnits.find(
          (o) => o.type === "ship" && o.owner !== pl.owner && o.r === tr && o.c === tc
        );
        if (enemyShip) {
          pl.a = false;
          enemyShip.hp -= CONSTANTS.UNITS.striker.damage;
          if (enemyShip.hp <= 0) {
            gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== enemyShip.id);
            gameState.resources[pl.owner].coins += CONSTANTS.REWARDS.navy_or_air;
          }
          renderAll();
          return true;
        }

        const lr = tr - CONSTANTS.ISLAND_OFFSET;
        const lc = tc - CONSTANTS.ISLAND_OFFSET;
        if (lr >= 0 && lr < 5 && lc >= 0 && lc < 5) {
          const land = gameState.boxes[lr][lc];
          if (land.owner !== -1 && land.owner !== pl.owner) {
            pl.a = false;
            applyDamageToLand(pl.owner, land, CONSTANTS.UNITS.striker.damage, false);
            renderAll();
            return true;
          }
        }
      }
    } else if (pl.type === "bomber") {
      if (tr === pl.r && tc === pl.c) {
        const lr = tr - CONSTANTS.ISLAND_OFFSET;
        const lc = tc - CONSTANTS.ISLAND_OFFSET;
        if (lr >= 0 && lr < 5 && lc >= 0 && lc < 5) {
          const land = gameState.boxes[lr][lc];
          if (land.owner !== -1 && land.owner !== pl.owner) {
            pl.a = false;
            applyDamageToLand(pl.owner, land, CONSTANTS.UNITS.bomber.damage, true, 0);
            renderAll();
            return true;
          }
        }
        const enemyShip = gameState.seaUnits.find(
          (o) => o.type === "ship" && o.owner !== pl.owner && o.r === tr && o.c === tc
        );
        if (enemyShip) {
          pl.a = false;
          enemyShip.hp -= CONSTANTS.UNITS.bomber.damage;
          if (enemyShip.hp <= 0) {
            gameState.seaUnits = gameState.seaUnits.filter((x) => x.id !== enemyShip.id);
            gameState.resources[pl.owner].coins += CONSTANTS.REWARDS.navy_or_air;
          }
          renderAll();
          return true;
        }
      }
    }
  }

  const cost = Math.max(Math.abs(pl.r - tr), Math.abs(pl.c - tc), Math.abs(pl.z - nz));
  const taken = gameState.planes.some((o) => o.id !== pl.id && o.r === tr && o.c === tc && o.z === nz);
  if (cost >= 1 && cost <= pl.m && !taken) {
    pl.m -= cost;
    pl.r = tr;
    pl.c = tc;
    pl.z = nz;
    renderAll();
    return true;
  }
  return false;
}

function activateAfterburner(planeId) {
  const pl = gameState.planes.find((x) => x.id === planeId);
  if (!pl || pl.owner !== gameState.currentPlayer || pl.cd > 0) return false;
  pl.m += CONSTANTS.UNITS[pl.type].moves;
  pl.cd = CONSTANTS.AFTERBURNER_COOLDOWN;
  renderAll();
  return true;
              }
