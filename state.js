const CONSTANTS = {
  GRID_SIZE: 5,
  SEA_SIZE: 9,
  ISLAND_OFFSET: 2,
  MAX_DEPTH: 3,
  MAX_ALTITUDE: 7,

  START_COINS: 4,
  START_POINTS: 0,
  LAND_HP: 6,
  LAND_SOLDIERS: 1,
  CAP_HP: 20,
  CAP_SOLDIERS: 3,
  CAPTURED_HP: 3,
  CAPTURED_SOLDIERS: 1,

  BASE_COIN_INCOME: 2,
  AFTERBURNER_COOLDOWN: 4,

  COSTS: {
    tank_base: 8,
    bunker: 5,
    airfield: 8,
    port: 8,
    tank: 10,
    ship: 12,
    sub: 14,
    fighter: 14,
    striker: 12,
    bomber: 18
  },

  INCOME_PER_BUILDING: {
    tank_base: 1,
    airfield: 2,
    port: 2
  },

  REWARDS: {
    soldier: 1,
    tank: 5,
    navy_or_air: 6,
    capture_land: 3,
    capture_building: 5,
    capture_capital: 10
  },

  UNITS: {
    tank: { hp: 10, moves: 2, damage: 4 },
    ship: { hp: 12, moves: 3, damage: 4 },
    sub: { hp: 8, moves: 2, damage: 6 },
    fighter: { hp: 8, moves: 4, maxAlt: 5, damage: 5 },
    striker: { hp: 6, moves: 3, maxAlt: 3, damage: 4 },
    bomber: { hp: 10, moves: 2, maxAlt: 7, damage: 6 }
  },

  COLORS: ["red", "yellow", "blue", "green"],
  COLOR_HEX: {
    red: "#e5484d",
    yellow: "#f5b800",
    blue: "#2f7df6",
    green: "#2fb56a"
  }
};

function createEmptyEdges() {
  const hEdges = Array.from({ length: 6 }, () => Array(5).fill(-1));
  const vEdges = Array.from({ length: 5 }, () => Array(6).fill(-1));
  return { hEdges, vEdges };
}

function createEmptyBoxes() {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => ({
      owner: -1,
      hp: CONSTANTS.LAND_HP,
      t: 0,
      mv: 0,
      cap: false,
      bld: null,
      tk: null
    }))
  );
}

const gameState = {
  mode: "friend", // "friend" | "easy" | "gemini" | "claude"
  playerCount: 4,
  players: [], // [{ index, color, isAI, aiType }]
  currentPlayer: 0,
  phase: "setup", // "setup" | "draw" | "cap" | "war" | "over"
  warMode: "dep", // "dep" | "mov" | "bld"
  attackTab: "troops", // "troops" | "tanks" | "navy" | "air"
  winner: -1,
  busy: false,

  hEdges: [],
  vEdges: [],
  boxes: [],

  resources: [], // [{ points, coins }]
  seaUnits: [], // { id, type: "ship"|"sub", owner, r, c, hp, m, a, d }
  planes: [], // { id, type: "fighter"|"striker"|"bomber", owner, r, c, z, hp, m, a, cd }

  ui: {
    selectedLand: null, // { r, c }
    aimedArrow: null, // { fr, fc, tr, tc, count }
    sliderCount: 1,
    arrows: [], // { fr, fc, tr, tc, count, owner }
    selectedTank: null, // { r, c }
    selectedSeaId: null,
    selectedPlaneId: null,
    targetAlt: 2,
    targetDepth: 1,
    buildType: "tank_base",
    navySubTab: "ship",
    viewMode: "2d", // "2d" | "3d"
    layerLevel: 1, // positive = air alt 1..7, negative = depth -1..-3
    aiKey: "",
    manualAiJson: false
  }
};

function resetStateForSetup() {
  const { hEdges, vEdges } = createEmptyEdges();
  gameState.hEdges = hEdges;
  gameState.vEdges = vEdges;
  gameState.boxes = createEmptyBoxes();
  gameState.seaUnits = [];
  gameState.planes = [];
  gameState.winner = -1;
  gameState.busy = false;
  gameState.currentPlayer = 0;
  gameState.warMode = "dep";
  gameState.attackTab = "troops";
  gameState.ui.selectedLand = null;
  gameState.ui.aimedArrow = null;
  gameState.ui.sliderCount = 1;
  gameState.ui.arrows = [];
  gameState.ui.selectedTank = null;
  gameState.ui.selectedSeaId = null;
  gameState.ui.selectedPlaneId = null;
  gameState.ui.targetAlt = 2;
  gameState.ui.targetDepth = 1;
  gameState.ui.viewMode = "2d";
  gameState.ui.layerLevel = 1;
}
