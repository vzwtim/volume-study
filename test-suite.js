// テストスイート: 規制エンジンの数値検証
// auditor-haiku が使用。以下を実行:
// node test-suite.js

const src = require("fs").readFileSync("./index.html", "utf8");
const m = src.match(/<script>\n(.*?)<\/script>\s*<\/body>/s);
if (!m) throw "Script tag not found in index.html";

// Node.js 用 DOM スタブ
const noop = () => ({});
const el = () => ({
  addEventListener: noop,
  parentElement: { getBoundingClientRect: () => ({ width: 800, height: 600, left: 0, top: 0 }) },
  onclick: null,
  oninput: null,
  onchange: null,
  classList: { add: noop, remove: noop, toggle: noop },
  style: {},
  appendChild: noop,
  getBoundingClientRect: () => ({ width: 800, height: 600, left: 0, top: 0 }),
  getContext: () => ({
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    fill: noop,
    stroke: noop,
    arc: noop,
    fillText: noop,
    setLineDash: noop,
    get font() {
      return "";
    },
    set font(v) {},
    get strokeStyle() {
      return "";
    },
    set strokeStyle(v) {},
    get fillStyle() {
      return "";
    },
    set fillStyle(v) {},
    get lineWidth() {
      return 1;
    },
    set lineWidth(v) {},
    get textAlign() {
      return "";
    },
    set textAlign(v) {},
  }),
  setPointerCapture: noop,
  value: "",
  textContent: "",
  innerHTML: "",
  width: 800,
  height: 600,
});
global.document = {
  getElementById: () => el(),
  createElement: () => el(),
  querySelector: () => el(),
  documentElement: { style: { setProperty: noop } },
};
global.window = { addEventListener: noop, devicePixelRatio: 1 };
global.ResizeObserver = class {
  observe() {}
};
global.THREE = {
  Scene: class {
    add() {}
    remove() {}
    traverse() {}
  },
  PerspectiveCamera: class {
    constructor(){ this.position={set:noop}; this.aspect=1; }
    updateProjectionMatrix() {}
    lookAt(){}
  },
  WebGLRenderer: class {
    setPixelRatio() {}
    setSize() {}
    render() {}
    get domElement() {
      return el();
    }
  },
  AmbientLight: class {},
  DirectionalLight: class {
    constructor() {
      this.position = { set: noop };
    }
  },
  GridHelper: class {},
  Group: class {
    add() {}
    traverse() {}
  },
  Color: class {},
  Fog: class {},
  BufferGeometry: class {
    setFromPoints() {
      return this;
    }
    dispose() {}
  },
  LineBasicMaterial: class {},
  LineLoop: class {},
  ExtrudeGeometry: class {
    dispose() {}
  },
  MeshLambertMaterial: class {},
  Mesh: class {
    constructor() {
      this.rotation = { x: 0 };
      this.position = { set: noop };
    }
  },
  ConeGeometry: class {},
  Shape: class {
    moveTo() {}
    lineTo() {}
    closePath() {}
  },
  Vector3: class {
    constructor(x, y, z) {}
  },
};
global.requestAnimationFrame = () => {};

// const/let はeval内でスコープが閉じるため、Functionファクトリ経由でバインディングを取得
const _factory = new Function(
  'window','document','THREE','ResizeObserver','requestAnimationFrame',
  m[1] + `\nreturn {
    get S(){return S}, get R(){return R},
    V,sub,add,mul,dot,len,norm,area,signedArea,ensureCCW,
    outwardNormal,clipHalf,northVec,ptInPoly,edgeInset,floorPoly,
    polyCentroid,scaleAbout,compute,ZONES,CAT,applyDist
  };`
);
const _g = _factory(
  global.window, global.document, global.THREE,
  global.ResizeObserver, global.requestAnimationFrame
);
const S=_g.S, V=_g.V, sub=_g.sub, add=_g.add, mul=_g.mul, dot=_g.dot,
      len=_g.len, norm=_g.norm, area=_g.area, signedArea=_g.signedArea,
      ensureCCW=_g.ensureCCW, outwardNormal=_g.outwardNormal,
      clipHalf=_g.clipHalf, northVec=_g.northVec, ptInPoly=_g.ptInPoly,
      edgeInset=_g.edgeInset, floorPoly=_g.floorPoly,
      polyCentroid=_g.polyCentroid, scaleAbout=_g.scaleAbout,
      compute=_g.compute, ZONES=_g.ZONES, CAT=_g.CAT, applyDist=_g.applyDist;
// R はcompute()が再代入するのでgetterで追跡
Object.defineProperty(global,'R',{get(){return _g.R},configurable:true});

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// ============ 基本テスト ============

test("敷地面積計算", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  ensureCCW();
  const a = area(S.pts);
  const expected = 720;
  if (Math.abs(a - expected) > 0.1) throw `Expected ${expected}, got ${a}`;
});

test("一種住居 FAR300 道路8m → 基準容積300%", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  S.fh = 3.0;
  compute();
  if (Math.abs(R.baseFAR - 300) > 0.1) throw `Expected 300%, got ${R.baseFAR}%`;
});

test("道路幅員低減: 4m → 160%", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 4 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  compute();
  if (Math.abs(R.baseFAR - 160) > 0.1) throw `Expected 160%, got ${R.baseFAR}%`;
});

test("商業地 FAR600 道路8m → 480% (0.6倍)", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "zsho";
  S.far = 600;
  S.bcr = 80;
  compute();
  if (Math.abs(R.baseFAR - 480) > 0.5) throw `Expected 480%, got ${R.baseFAR}%`;
});

test("一低層 絶対高さ10m → 3階以下", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1tei";
  S.far = 100;
  S.bcr = 50;
  S.absH = 10;
  S.fh = 3.0;
  compute();
  if (R.floors.length > 3) throw `Expected ≤3 floors, got ${R.floors.length}`;
});

test("建蔽率上限遵守: 1階面積 ≤ 敷地面積×建蔽率%", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  S.fh = 3.0;
  compute();
  const floor1 = R.floors[0];
  if (!floor1) throw "No floor 1";
  const maxBC = R.siteA * (R.bcrLim / 100);
  if (floor1.a > maxBC + 0.1)
    throw `Floor 1 area ${floor1.a.toFixed(1)} > max ${maxBC.toFixed(1)}`;
});

test("容積率上限遵守: 計画GFA ≤ 敷地面積×基準容積%", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  S.fh = 3.0;
  compute();
  if (R.planGFA > R.maxGFA + 0.1)
    throw `planGFA ${R.planGFA.toFixed(0)} > maxGFA ${R.maxGFA.toFixed(0)}`;
});

test("容積消化率: 100% に近い (99%以上)", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  S.fh = 3.0;
  compute();
  const consume = R.planGFA / R.maxGFA;
  if (consume < 0.99) throw `Consumption ${(consume * 100).toFixed(1)}% < 99%`;
});

test("北側斜線: 方位で敏感に応答", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1chu"; // 一中高: 北側10m+1.25斜線
  S.far = 300;
  S.bcr = 60;
  S.fh = 3.0;
  // 斜線エンベロープを固定高さで直接評価(計画階の積層は建蔽率消化に依存するため代理指標にしない)
  const cat = CAT["resMid"];
  S.northDeg = 0;
  compute();
  const area0 = area(floorPoly(18, cat, R.L, 0));
  S.northDeg = 180; // 北をY軸の反対に回転
  compute();
  const area180 = area(floorPoly(18, cat, R.L, 0));
  const ratio = area180 / (area0 || 1);
  if (ratio < 1.1)
    throw `North slant insensitive: area ratio ${ratio.toFixed(2)} (expected >1.1)`;
});

test("道路斜線: h=3m で inset=0, h=15m で inset≈4m", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu";
  S.far = 300;
  S.bcr = 60;
  compute();
  const cat = CAT["res"];
  const ins3 = edgeInset(0, 3.0, cat, R.L).inset;
  const ins15 = edgeInset(0, 15, cat, R.L).inset;
  if (ins3 !== 0) throw `At h=3m, expected inset=0, got ${ins3}`;
  if (Math.abs(ins15 - 4) > 1e-6)
    throw `At h=15m, expected inset≈4, got ${ins15}`;
});

// ============ L字(凹形地)回帰テスト ============

function setupL() {
  // 30×30 から右上 15×15 を欠いたL字 (面積675)
  S.pts = [[-15,-15],[15,-15],[15,0],[0,0],[0,15],[-15,15]].map(p=>V(p[0],p[1]));
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  S.edges[5] = { type: "road", width: 5 };
  ensureCCW();
  S.zone = "z1jyu"; S.far = 300; S.bcr = 60; S.fh = 3.0; S.northDeg = 0;
  compute();
}

test("L字: 1階建築面積が建蔽率限度の9割以上を使う(翼が消えない)", () => {
  setupL();
  const f1 = R.floors[0];
  if (!f1) throw "No floor 1";
  // 旧バグでは225㎡(限度405の56%)に潰れていた
  if (f1.a < R.maxFoot * 0.9)
    throw `Floor 1 ${f1.a.toFixed(1)}㎡ < 90% of maxFoot ${R.maxFoot.toFixed(1)}㎡`;
});

test("L字: 1階建築面積 ≤ 建蔽率限度", () => {
  setupL();
  if (R.floors[0].a > R.maxFoot + 0.5)
    throw `Floor 1 ${R.floors[0].a.toFixed(1)} > maxFoot ${R.maxFoot.toFixed(1)}`;
});

test("L字: 容積消化率 ≥ 85% (旧バグでは46%に潰れていた)", () => {
  setupL();
  const consume = R.planGFA / R.maxGFA;
  if (consume < 0.85) throw `Consumption ${(consume * 100).toFixed(1)}% < 85%`;
});

test("L字: 上階が下階を上回らない(オーバーハングなし)", () => {
  setupL();
  for (let i = 1; i < R.floors.length; i++) {
    if (R.floors[i].a > R.floors[i-1].a + 0.5)
      throw `Floor ${i+1} (${R.floors[i].a.toFixed(1)}) > Floor ${i} (${R.floors[i-1].a.toFixed(1)})`;
  }
});

test("相似縮小: 重心方向に面積が係数²で縮む", () => {
  const sq = [V(-10,-10),V(10,-10),V(10,10),V(-10,10)]; // 400㎡
  const c = polyCentroid(sq);
  const half = scaleAbout(sq, c, Math.sqrt(0.5));
  const a = area(half);
  if (Math.abs(a - 200) > 0.5) throw `Expected 200, got ${a.toFixed(1)}`;
});

// ============ 事業収支テスト ============

function setupFin(overrides = {}) {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = true;
  S.edges = S.pts.map(() => ({ type: "neighbor", width: 6 }));
  S.edges[0] = { type: "road", width: 8 };
  ensureCCW();
  S.zone = "z1jyu"; S.far = 300; S.bcr = 60; S.fh = 3.0; S.northDeg = 0;
  S.use = "res";
  S.eff = 75;
  S.tsuboPrice = 300;
  // 事業収支フィールドの既定値
  S.rentTsubo = 9000; S.vacancy = 5; S.opexRatio = 20;
  S.buildUnit = 110; S.softCostRatio = 20;
  S.capRate = 5.0; S.saleCostRatio = 4;
  Object.assign(S, overrides);
  compute();
}

test("事業収支: NOI整合 (noi ≈ egi − opex、egi ≈ gpi×(1−vacancy))", () => {
  setupFin();
  if (!R.fin) throw "R.fin is null";
  const egiExpect = R.fin.gpi * (1 - S.vacancy / 100);
  if (Math.abs(R.fin.egi - egiExpect) > 0.1) throw `egi mismatch: ${R.fin.egi} vs ${egiExpect}`;
  const noiExpect = R.fin.egi - R.fin.opex;
  if (Math.abs(R.fin.noi - noiExpect) > 0.1) throw `noi mismatch: ${R.fin.noi} vs ${noiExpect}`;
});

test("事業収支: 総事業費整合 (totalCost ≈ landCost + buildCost + softCost)", () => {
  setupFin();
  if (!R.fin) throw "R.fin is null";
  const expected = R.fin.landCost + R.fin.buildCost + R.fin.softCost;
  if (Math.abs(R.fin.totalCost - expected) > 0.1) throw `totalCost mismatch: ${R.fin.totalCost} vs ${expected}`;
});

test("事業収支: 利回り定義 (grossYield≈gpi/totalCost, noiYield≈noi/totalCost, noiYield<grossYield)", () => {
  setupFin();
  if (!R.fin) throw "R.fin is null";
  const gross = R.fin.gpi / R.fin.totalCost;
  if (Math.abs(R.fin.grossYield - gross) > 1e-6) throw `grossYield mismatch: ${R.fin.grossYield} vs ${gross}`;
  const noi = R.fin.noi / R.fin.totalCost;
  if (Math.abs(R.fin.noiYield - noi) > 1e-6) throw `noiYield mismatch: ${R.fin.noiYield} vs ${noi}`;
  if (R.fin.noiYield >= R.fin.grossYield) throw `noiYield(${R.fin.noiYield}) should be < grossYield(${R.fin.grossYield})`;
});

test("事業収支: Cap感応 (capRateを下げるとsalePriceが上がる)", () => {
  setupFin({ capRate: 5.0 });
  const sale5 = R.fin.salePrice;
  setupFin({ capRate: 4.0 });
  const sale4 = R.fin.salePrice;
  if (sale4 <= sale5) throw `salePrice should rise when capRate falls: sale@4%=${sale4} vs sale@5%=${sale5}`;
});

test("事業収支: 開発利益符号 (高Cap×低賃料<0、低Cap×高賃料>0)", () => {
  setupFin({ capRate: 10.0, rentTsubo: 5000 });
  if (!R.fin) throw "R.fin is null (high cap)";
  if (R.fin.devProfit >= 0) throw `devProfit should be negative for high cap+low rent: ${R.fin.devProfit}`;
  setupFin({ capRate: 3.0, rentTsubo: 20000 });
  if (!R.fin) throw "R.fin is null (low cap)";
  if (R.fin.devProfit <= 0) throw `devProfit should be positive for low cap+high rent: ${R.fin.devProfit}`;
});

test("事業収支: planGFA=0のとき R.fin===null", () => {
  S.pts = [V(-12, -15), V(12, -15), V(12, 15), V(-12, 15)];
  S.closed = false; // 未閉合 → compute()がnullを返す
  S.rentTsubo = 9000; S.vacancy = 5; S.opexRatio = 20;
  S.buildUnit = 110; S.softCostRatio = 20; S.capRate = 5.0; S.saleCostRatio = 4;
  compute();
  if (R !== null) throw `Expected R=null for unclosed site, got ${JSON.stringify(R)}`;
});

// ============ 実行 ============

let passed = 0;
let failed = 0;
const failures = [];

for (const t of tests) {
  try {
    t.fn();
    console.log(`✓ ${t.name}`);
    passed++;
  } catch (e) {
    console.log(`✗ ${t.name}: ${e}`);
    failed++;
    failures.push({ test: t.name, error: String(e) });
  }
}

console.log(`\n========================================`);
console.log(`PASS: ${passed} / TOTAL: ${tests.length}`);
if (failed > 0) {
  console.log(`FAIL: ${failed}`);
  console.log(`\nFailures:`);
  failures.forEach((f) => {
    console.log(`  - ${f.test}: ${f.error}`);
  });
  process.exit(1);
} else {
  console.log(`\n✓ All tests passed!`);
  process.exit(0);
}
