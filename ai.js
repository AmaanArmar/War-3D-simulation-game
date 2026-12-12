function serializeBoardForAI(playerIdx) {
  const lines = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      const rel = b.owner === playerIdx ? "M" : b.owner === -1 ? "N" : "E";
      const cap = b.cap ? "K" : "";
      const tk = b.tk ? `T${b.tk.hp}` : "";
      const bld = b.bld || "";
      lines.push(`(${r},${c}):${rel}${cap} t=${b.t} m=${b.mv} h=${b.hp} ${bld} ${tk}`.trim());
    }
  }
  const res = gameState.resources[playerIdx];
  return [
    `Player ${playerIdx} (${gameState.players[playerIdx].color})`,
    `Points: ${res.points}, Coins: ${res.coins}`,
    "Lands:",
    ...lines
  ].join("\n");
}

function buildAIPrompt(playerIdx) {
  return [
    "You are playing War Simulator 3D on a 5x5 island. Reply with JSON ONLY.",
    'Schema: {"deploy":[[r,c,count]],"build":[[r,c,"tank_base"|"bunker"|"airfield"|"port"]],"spawn":[[r,c,"tank"|"ship"|"sub"|"fighter"|"striker"|"bomber"]],"tanks":[[fr,fc,tr,tc]],"moves":[[fr,fc,tr,tc,count]]}',
    serializeBoardForAI(playerIdx)
  ].join("\n\n");
}

function runEasyTurn(playerIdx) {
  const res = gameState.resources[playerIdx];

  // 1. Optional tank base / port / airfield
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

  // 2. Spawn tank if base empty
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const b = gameState.boxes[r][c];
      if (b.owner === playerIdx && b.bld === "tank_base" && !b.tk && res.coins >= CONSTANTS.COSTS.tank) {
        spawnUnitAtBuilding(r, c, "tank");
      }
    }
  }

  // 3. Deploy all available points onto own lands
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

  // 4. Advance/attack with soldiers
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

  // 5. Move/attack with tanks
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const box = gameState.boxes[r][c];
      if (box.owner === playerIdx && box.tk && (box.tk.a || box.tk.m > 0)) {
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
          const nb = gameState.boxes[nr][nc];
          if (nb.owner !== -1 && nb.owner !== playerIdx && box.tk.a) {
            moveOrAttackTank(r, c, nr, nc);
            break;
          }
        }
      }
    }
  }
}

async function callExternalLLMTurn(playerIdx, provider) {
  const apiKey = (gameState.ui.aiKey || "").trim();
  if (!apiKey) return null;

  const prompt = buildAIPrompt(playerIdx);
  try {
    if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return JSON.parse(text);
    }

    if (provider === "claude") {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 600,
          messages: [{ role: "user", content: prompt }]
        })
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const raw = data?.content?.[0]?.text || "";
      const match = raw.match(/\{[\s\S]*\}/);
      return match ? JSON.parse(match[0]) : null;
    }
  } catch (_) {
    return null;
  }
  return null;
}

function executeParsedAIPlan(playerIdx, plan) {
  if (!plan || typeof plan !== "object") return;
  if (Array.isArray(plan.deploy)) {
    for (const item of plan.deploy) {
      if (!Array.isArray(item) || item.length < 3) continue;
      const [r, c, cnt] = item;
      const steps = Math.max(0, Math.min(Number(cnt) || 0, gameState.resources[playerIdx].points));
      for (let i = 0; i < steps; i++) deploySoldier(Number(r), Number(c));
    }
  }
  if (Array.isArray(plan.build)) {
    for (const item of plan.build) {
      if (!Array.isArray(item) || item.length < 3) continue;
      buildStructure(Number(item[0]), Number(item[1]), String(item[2]));
    }
  }
  if (Array.isArray(plan.spawn)) {
    for (const item of plan.spawn) {
      if (!Array.isArray(item) || item.length < 3) continue;
      spawnUnitAtBuilding(Number(item[0]), Number(item[1]), String(item[2]));
    }
  }
  if (Array.isArray(plan.tanks)) {
    for (const item of plan.tanks) {
      if (!Array.isArray(item) || item.length < 4) continue;
      moveOrAttackTank(Number(item[0]), Number(item[1]), Number(item[2]), Number(item[3]));
    }
  }
  if (Array.isArray(plan.moves)) {
    for (const item of plan.moves) {
      if (!Array.isArray(item) || item.length < 4) continue;
      const [fr, fc, tr, tc, cnt] = item;
      const box = gameState.boxes[Number(fr)]?.[Number(fc)];
      const sendCnt = cnt != null ? Math.min(Number(cnt), box ? box.mv : 0) : box ? box.mv : 0;
      if (sendCnt > 0) executeSoldierMove(Number(fr), Number(fc), Number(tr), Number(tc), sendCnt);
    }
  }
}

function triggerAIIfNeeded() {
  if (gameState.phase === "setup" || gameState.phase === "over") return;
  const p = gameState.players[gameState.currentPlayer];
  if (!p || !p.isAI) return;

  gameState.busy = true;
  renderAll();

  setTimeout(async () => {
    if (gameState.phase === "draw") {
      // Pick first safe or available edge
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
      if (p.aiType === "easy") {
        runEasyTurn(gameState.currentPlayer);
        gameState.busy = false;
        endTurn();
        return;
      }

      if (gameState.ui.manualAiJson || !(gameState.ui.aiKey || "").trim()) {
        openManualAIModal(gameState.currentPlayer, p.aiType);
        return;
      }

      const plan = await callExternalLLMTurn(gameState.currentPlayer, p.aiType);
      if (plan) {
        executeParsedAIPlan(gameState.currentPlayer, plan);
      } else {
        runEasyTurn(gameState.currentPlayer);
      }
      gameState.busy = false;
      endTurn();
    }
  }, 600);
    }
