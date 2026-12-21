/* =================================================================
   动态抽盘 Agent · 模拟数据层与业务逻辑
   对齐《外包仓管理_动态抽盘Agent_功能方案与PRD_v1.0》第三/四/七章
   与 .pen Board 3「策略执行节点与决策逻辑」的仲裁管道 A~D
   ================================================================= */

// ── 仓库主数据 ──
// consecutiveLossDays: 连续出现单笔金额 > ¥200 盘亏的天数，>=2 触发 Agent 自动加权（PRD 7.2）
// totalSkuCount: 仓内在库 SKU 总数，用于覆盖率测算（PRD 第九章演进路线）
// lastMonthDiffSkuCount: 上月月度盘点单差异 SKU 数（业务策略：> 50 判为差异量大仓）
// lastMonthDiffAmount: 上月盘盈/盘亏量合计（元），用于差异量大仓的排序
// monthAutoGainQty: 本月系统自动盘盈累计数量（业务策略：TOP2 且 > 50 判为可能未签收）
// autoGainRank: 本月自动盘盈量全国排名
export const WAREHOUSES = [
  { id: 'WH-BJ-QZ-001', name: '北京顺义1号前置仓', type: '前置仓', city: '北京', healthGrade: 'B', lossRate: 1.8, consecutiveLossDays: 0, totalSkuCount: 386, lastMonthDiffSkuCount: 12, lastMonthDiffAmount: 380, monthAutoGainQty: 8, autoGainRank: 6 },
  { id: 'WH-BJ-DC-002', name: '北京通州大仓', type: '大仓', city: '北京', healthGrade: 'A', lossRate: 0.4, consecutiveLossDays: 0, totalSkuCount: 1284, lastMonthDiffSkuCount: 21, lastMonthDiffAmount: 640, monthAutoGainQty: 62, autoGainRank: 2 },
  { id: 'WH-SH-WB-003', name: '上海浦东外包仓', type: '外包仓', city: '上海', healthGrade: 'C', lossRate: 3.2, consecutiveLossDays: 1, totalSkuCount: 642, lastMonthDiffSkuCount: 34, lastMonthDiffAmount: 910, monthAutoGainQty: 96, autoGainRank: 1 },
  { id: 'WH-SH-QZ-004', name: '上海静安前置仓', type: '前置仓', city: '上海', healthGrade: 'A', lossRate: 0.6, consecutiveLossDays: 0, totalSkuCount: 318, lastMonthDiffSkuCount: 8, lastMonthDiffAmount: 210, monthAutoGainQty: 5, autoGainRank: 7 },
  { id: 'WH-GZ-WB-005', name: '广州天河外包仓', type: '外包仓', city: '广州', healthGrade: 'D', lossRate: 4.5, consecutiveLossDays: 2, totalSkuCount: 715, lastMonthDiffSkuCount: 78, lastMonthDiffAmount: 1240, monthAutoGainQty: 34, autoGainRank: 3 },
  { id: 'WH-SZ-QZ-006', name: '深圳南山前置仓', type: '前置仓', city: '深圳', healthGrade: 'B', lossRate: 1.2, consecutiveLossDays: 0, totalSkuCount: 402, lastMonthDiffSkuCount: 15, lastMonthDiffAmount: 450, monthAutoGainQty: 11, autoGainRank: 5 },
  { id: 'WH-CD-DC-007', name: '成都双流大仓', type: '大仓', city: '成都', healthGrade: 'A', lossRate: 0.3, consecutiveLossDays: 0, totalSkuCount: 1160, lastMonthDiffSkuCount: 9, lastMonthDiffAmount: 260, monthAutoGainQty: 7, autoGainRank: 8 },
  { id: 'WH-HZ-WB-008', name: '杭州萧山外包仓', type: '外包仓', city: '杭州', healthGrade: 'C', lossRate: 2.8, consecutiveLossDays: 0, totalSkuCount: 588, lastMonthDiffSkuCount: 27, lastMonthDiffAmount: 720, monthAutoGainQty: 19, autoGainRank: 4 },
];

// 业务策略阈值（集中定义，便于与业务对齐后调整）
export const THRESHOLDS = {
  monthlyDiffSkuCount: 50,      // 上月月度盘点差异 SKU 数阈值 → 差异量大仓
  monthlyDiffAmount: 800,       // 上月盘盈/盘亏金额阈值（元），与差异 SKU 数任一命中即触发
  autoGainQty: 50,              // 本月自动盘盈累计数量阈值 → 可能未签收
  autoGainTopRank: 2,           // 自动盘盈量 TOP N 仓
  turnoverDays: 30,             // 周转天数阈值 → 需减少备货
  shelfLifeExpiringDays: 30,    // 剩余效期天数阈值 → 已临期
  idleDays: 15,                 // 连续无出入库流水天数阈值 → 呆滞
};

// ── 商品主数据 ──
// valueRank 为货值分位（0=最高），是商品固有属性，不随仓库变化
export const PRODUCTS = [
  { skuId: 'SKU-150789', name: '好丽友巧克力派 34g*6', price: 12.0, category: 'A', boxSpec: 8, unit: '盒', valueRank: 0.00 },
  { skuId: 'SKU-110567', name: '雀巢咖啡 丝滑拿铁 268ml', price: 7.5, category: 'A', boxSpec: 15, unit: '瓶', valueRank: 0.07 },
  { skuId: 'SKU-400892', name: '乐事薯片 原味 75g', price: 6.8, category: 'B', boxSpec: 12, unit: '袋', valueRank: 0.14 },
  { skuId: 'SKU-500213', name: '红牛功能饮料 250ml', price: 6.0, category: 'A', boxSpec: 24, unit: '罐', valueRank: 0.21 },
  { skuId: 'SKU-100821', name: '元气森林气泡水 白桃味 480ml', price: 5.5, category: 'A', boxSpec: 15, unit: '瓶', valueRank: 0.28 },
  { skuId: 'SKU-900654', name: '三得利乌龙茶 500ml', price: 5.0, category: 'A', boxSpec: 15, unit: '瓶', valueRank: 0.35 },
  { skuId: 'SKU-800321', name: '旺仔牛奶 245ml', price: 4.5, category: 'A', boxSpec: 12, unit: '罐', valueRank: 0.42 },
  { skuId: 'SKU-101234', name: '脉动维生素饮料 600ml', price: 4.0, category: 'B', boxSpec: 15, unit: '瓶', valueRank: 0.50 },
  { skuId: 'SKU-600745', name: '统一冰红茶 500ml', price: 3.5, category: 'B', boxSpec: 15, unit: '瓶', valueRank: 0.57 },
  { skuId: 'SKU-120890', name: '康师傅冰糖雪梨 500ml', price: 3.5, category: 'C', boxSpec: 15, unit: '瓶', valueRank: 0.64 },
  { skuId: 'SKU-130123', name: '东鹏特饮 250ml', price: 3.5, category: 'B', boxSpec: 24, unit: '瓶', valueRank: 0.71 },
  { skuId: 'SKU-200134', name: '可口可乐 330ml 罐装', price: 3.0, category: 'A', boxSpec: 24, unit: '罐', valueRank: 0.78 },
  { skuId: 'SKU-700198', name: '百事可乐 330ml 瓶装', price: 3.0, category: 'B', boxSpec: 24, unit: '瓶', valueRank: 0.85 },
  { skuId: 'SKU-300567', name: '农夫山泉 550ml', price: 2.0, category: 'B', boxSpec: 24, unit: '瓶', valueRank: 0.92 },
  { skuId: 'SKU-140456', name: '怡宝纯净水 555ml', price: 1.5, category: 'C', boxSpec: 24, unit: '瓶', valueRank: 1.00 },
];

// ── 策略规则库（2026-11-23 定稿：10 条收敛为 5 条）──
// 删除：原高价值轮盘、缺货排查、供应不足（业务方 2026-11-23 决定）
// 合并：历史差异+月度差异溯源 → STR-01；临期+效期风险 → STR-02；呆滞+周转超期 → STR-03
// match(f) 判定该 SKU 在此仓是否命中；reason(f) 用真实特征值生成推荐理由
// warehouseGate(wh)：仓级门槛。命中 → 该策略命中项升级为必盘 + 周次加权
export const STRATEGIES = [
  {
    id: 'STR-01',
    name: '历史差异监控（含仓级重点推）',
    description: '近 30 天内有盘亏/盘盈或报损/退货记录的 SKU；仓上月盘点差异 SKU>50 或金额>¥800 时升级为必盘',
    purpose: '验证整改成效，防范惯性损耗与串码复发；高差异仓溯源月度盘点暴露的账目问题',
    quota: [2, 4],
    weight: 1.1,
    color: 'amber',
    icon: '🔍',
    tag: { text: '历史差异', color: 'amber' },
    enabled: true,
    weekFocus: 1,
    warehouseGate: wh =>
      wh.lastMonthDiffSkuCount > THRESHOLDS.monthlyDiffSkuCount ||
      wh.lastMonthDiffAmount > THRESHOLDS.monthlyDiffAmount,
    match: f => f.lastDiffDays !== null || f.hasDamageReturn,
    reason: f => f.lastDiffDays !== null
      ? `${f.lastDiffDays} 天前发生${f.lastDiffQty < 0 ? '盘亏' : '盘盈'} ${Math.abs(f.lastDiffQty)} ${f.unit}，需跟踪验证整改效果`
      : '近期存在报损/退货记录，防范惯性损耗与串码复发',
    gateReason: wh => `上月盘点差异 ${wh.lastMonthDiffSkuCount} 个 SKU、盘盈盘亏合计 ¥${wh.lastMonthDiffAmount}，差异量居前，升级为必盘`,
  },
  {
    id: 'STR-02',
    name: '效期风险（含批次确认）',
    description: '剩余效期 ≤ 30 天、有临期/过期风险、或已过期未提报的 SKU',
    purpose: '拦截临期过期未报损的库存，效期问题项需全盘并确认批次',
    quota: [0, 2],
    weight: 1,
    color: 'purple',
    icon: '⏰',
    tag: { text: '效期风险', color: 'purple' },
    enabled: true,
    weekFocus: 2,
    // 效期问题一律必盘（不依赖仓级门槛）
    match: f => f.shelfLifeState !== 'normal',
    isMust: f => f.shelfLifeState !== 'normal',
    requiresBatchCheck: f => f.shelfLifeState !== 'normal',
    reason: f => f.shelfLifeState === 'expired'
      ? `已过期 ${Math.abs(f.shelfLifeDays)} 天未提报，需全盘确认批次`
      : `剩余效期 ${f.shelfLifeDays} 天（≤ 30 天阈值），有临期风险，需确认批次`,
  },
  {
    id: 'STR-03',
    name: '周转超期与呆滞',
    description: '周转天数 > 30 天；或连续 15 天以上无出入库流水（呆滞，周转超期的极端情况）',
    purpose: '识别积压占位库存，为补货侧减少备货提供依据，避免资金占用',
    quota: [0, 2],
    quotaMode: 'optional',
    weight: 1,
    color: 'gray',
    icon: '🐌',
    tag: { text: '周转超期', color: 'gray' },
    enabled: true,
    match: f => f.turnoverDays > THRESHOLDS.turnoverDays || f.idleDays >= THRESHOLDS.idleDays,
    reason: f => f.idleDays >= THRESHOLDS.idleDays
      ? `已连续 ${f.idleDays} 天无出入库流水（呆滞），日均销售 ${f.dailySales} ${f.unit}，排查破损弃置未报损`
      : `周转 ${f.turnoverDays} 天（阈值 ${THRESHOLDS.turnoverDays} 天），日均销售 ${f.dailySales} ${f.unit}，需减少备货`,
  },
  {
    id: 'STR-04',
    name: '自动盘盈异常（疑似未签收）',
    description: '仓级：本月单 SKU 系统自动盘盈量全国 TOP2 且累计 > 50 个；SKU 级：近 30 天有盘盈方向记录',
    purpose: '排查采购签收未完成却已产生盘盈的虚假入库，定位漏签/错签',
    quota: [2, 3],
    quotaMode: 'must',
    scope: 'warehouse',
    weight: 1,
    color: 'amber',
    icon: '📥',
    tag: { text: '疑似未签收', color: 'amber' },
    enabled: true,
    weekFocus: 3,
    // 仓级触发：TOP2 且累计盘盈 > 50；不命中时本策略不产出候选
    matchWarehouse: wh =>
      wh.autoGainRank <= THRESHOLDS.autoGainTopRank && wh.monthAutoGainQty > THRESHOLDS.autoGainQty,
    // 只看盘盈方向（虚假入库信号），盘亏记录不进入本策略
    match: f => f.lastDiffDays !== null && f.lastDiffDays <= 30 && f.lastDiffQty > 0,
    reason: f => `该 SKU ${f.lastDiffDays} 天前有盘盈 ${f.lastDiffQty} ${f.unit} 记录，疑因采购单未签收产生虚假入库，需核实实际到货`,
    warehouseReason: wh => `本月自动盘盈 ${wh.monthAutoGainQty} 个，全国第 ${wh.autoGainRank} 位，疑似采购未签收`,
  },
  {
    id: 'STR-05',
    name: '布朗随机抽样（防作弊）',
    description: '在未被 STR-01~04 命中的有效库存 SKU 中真随机抽取',
    purpose: '消除规律性，使仓管无法预测盘点目标',
    quota: [1, 2],
    weight: 1,
    color: 'gray',
    icon: '🎲',
    tag: { text: '随机抽查', color: 'gray' },
    enabled: true,
    // STR-05 的候选池由仲裁管道动态计算（前四条策略的补集），不在此判定
    match: () => false,
    reason: () => '布朗随机抽样命中，消除策略规律性盲区，仓管无法预测盘点目标',
  },
];

export const ALL_STRATEGIES = STRATEGIES;

const STRATEGY_MAP = Object.fromEntries(ALL_STRATEGIES.map(s => [s.id, s]));

export function getStrategyTag(strategyId) {
  return STRATEGY_MAP[strategyId]?.tag ?? { text: '未知', color: 'gray' };
}

// 策略作用域：仓级（整仓重点推）vs SKU 级（按条件筛 SKU）
export const isWarehouseScope = s => s.scope === 'warehouse';
// 配额语义：must=必盘（不参与硬顶截断）| optional=可选 0~2 | normal=常规
export const quotaModeOf = s => s.quotaMode ?? 'normal';

// ── 确定性伪随机 ──
// 同一 (仓库, SKU) 组合的特征值稳定，保证演示可复现
function seedOf(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (min, max, rnd = Math.random) => Math.floor(rnd() * (max - min + 1)) + min;
const pct = v => `${Math.max(1, Math.round(v * 100))}%`;

// ── 多维特征感知（PRD Board 1 · Layer 2 节点 1）──
// 模拟从 WMS/SAP 聚合的单仓单 SKU 特征，同一商品在不同仓库表现不同
export function buildFeatures(warehouse, product, daySeed = 0) {
  const rnd = mulberry32(seedOf(`${warehouse.id}|${product.skuId}|${daySeed}`));

  // 效期状态：按剩余保质期天数分三档
  //   expired  已过期但未提报（最严重，必盘 + 全盘确认批次）
  //   expiring 已临期 / 有临期过期风险（必盘 + 全盘确认批次）
  //   normal   正常
  const shelfLifeDays = randInt(-20, 180, rnd);
  const shelfLifeState = shelfLifeDays < 0 ? 'expired'
    : shelfLifeDays <= THRESHOLDS.shelfLifeExpiringDays ? 'expiring'
    : 'normal';

  // 销售速度：日均出库件数
  const dailySales = randInt(0, 12, rnd);
  const stock = randInt(10, 200, rnd);
  // 库存可消耗天数 = 现存库存 / 日均销售速度（销售速度为 0 时视为无限，标记为呆滞）
  const consumableDays = dailySales > 0 ? Math.round(stock / dailySales) : 999;
  // 周转天数：参照库存看板口径，等价于可消耗天数（业务侧阈值 30 天）
  const turnoverDays = consumableDays;

  // 历史差异方向：正数 = 盘盈（疑似虚假入库信号），负数 = 盘亏
  const lastDiffQty = rnd() < 0.5 ? -randInt(1, 4, rnd) : randInt(1, 4, rnd);

  return {
    ...product,
    lastDiffDays: rnd() < 0.35 ? randInt(1, 30, rnd) : null,
    lastDiffQty,
    hasDamageReturn: rnd() < 0.2,
    shelfLifeDays,
    shelfLifeState,
    expiredNotReported: shelfLifeState === 'expired',
    idleDays: rnd() < 0.3 ? randInt(15, 48, rnd) : randInt(0, 14, rnd),
    bookStock: stock,
    pendingPickingQty: rnd() < 0.35 ? randInt(1, 6, rnd) : 0,
    dailySales,
    consumableDays,
    turnoverDays,
  };
}

// ── 高危仓判定与配额仲裁（PRD 7.2 高危仓自动加权）──
export function isHighRisk(warehouse) {
  return warehouse.consecutiveLossDays >= 2 || warehouse.healthGrade === 'D';
}

// 仓级重点推策略（scope='warehouse'）命中的仓库 → 该策略整仓触发
export function warehouseFocusStrategies(warehouse, strategies) {
  return strategies.filter(s => s.enabled && isWarehouseScope(s) && s.matchWarehouse?.(warehouse));
}

// 仓级门槛策略（warehouseGate）命中的仓库 → 该策略命中项升级为必盘
export function warehouseGateStrategies(warehouse, strategies) {
  return strategies.filter(s => s.enabled && typeof s.warehouseGate === 'function' && s.warehouseGate(warehouse));
}

// 单仓容量硬顶（PRD 3.2：每日 5 ~ 10 个抽盘目标 SKU）：
// 常规仓按启用 SKU 级策略配额之和夹到 [5,10]；仓级门槛命中或高危仓 → 顶格 10
// （必盘项在截断时另行放行，不占此处额度）
export function resolveQuotaCap(warehouse, strategies) {
  const gates = warehouseGateStrategies(warehouse, strategies);
  const focus = warehouseFocusStrategies(warehouse, strategies);
  if (isHighRisk(warehouse)) return { cap: 10, escalated: true, focus, gates };
  if (gates.length > 0 || focus.length > 0) return { cap: 10, escalated: false, focus, gates };
  const sum = strategies.filter(s => s.enabled && !isWarehouseScope(s) && s.id !== 'STR-05').reduce((s, st) => s + st.quota[1], 0);
  return { cap: Math.min(10, Math.max(5, sum)), escalated: false, focus, gates };
}

// 当前日期在当月第几周（1~4），用于「周次重点」调度
export function weekOfMonth(date = new Date()) {
  const day = date.getDate();
  return Math.min(4, Math.ceil(day / 7));
}

let taskCounter = 1000;

// ── Agent 核心：仲裁管道 A→D（PRD Board 3 · Section 2）──
export function runAgentForWarehouse(warehouse, strategies = ALL_STRATEGIES, date = new Date()) {
  const enabled = strategies.filter(s => s.enabled);
  const randomStrategy = enabled.find(s => s.id === 'STR-05');
  // SKU 级策略（不含仓级与 STR-05）
  const skuPool = enabled.filter(s => !isWarehouseScope(s) && s.id !== 'STR-05');
  // 仓级重点推策略
  const whPool = enabled.filter(isWarehouseScope);
  const { cap, escalated, focus, gates } = resolveQuotaCap(warehouse, enabled);
  const currentWeek = weekOfMonth(date);

  // 感知全仓特征
  const features = PRODUCTS.map(p => buildFeatures(warehouse, p));

  // Step A：各策略按配额筛选 → 合并 → 按 skuId 去重（保留多重标签）
  const candidates = new Map();
  const perStrategyStats = [];

  // 仓级门槛（warehouseGate）命中集合：命中 → 该策略命中项升级为必盘
  const gateHitIds = new Set(gates.map(s => s.id));

  // addCandidate 里的必盘判定：策略 isMust / quotaMode must / 仓级门槛命中
  const addCandidate = (f, strategyId, reason, score) => {
    const entry = candidates.get(f.skuId) ?? { f, hits: [], score: 0, must: false, batchCheck: false };
    entry.hits.push({ strategyId, reason });
    entry.score += score;
    const st = STRATEGY_MAP[strategyId];
    if (st?.isMust?.(f) || quotaModeOf(st) === 'must' || gateHitIds.has(strategyId)) entry.must = true;
    if (st?.requiresBatchCheck?.(f)) entry.batchCheck = true;
    candidates.set(f.skuId, entry);
  };

  // 周次重点策略在当周获得加权（唯一的置顶依据）
  const weekBoost = s => (s.weekFocus === currentWeek ? 0.8 : 0);

  for (const strategy of skuPool) {
    const quotaMax = escalated && strategy.id === 'STR-01' ? strategy.quota[1] * 2 : strategy.quota[1];
    const matched = features.filter(f => strategy.match(f));
    const hits = matched
      .map(f => ({ f, score: (strategy.weight ?? 1) + weekBoost(strategy) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, quotaMax);

    perStrategyStats.push({
      id: strategy.id, matched: matched.length, taken: hits.length, quotaMax,
      gateHit: gateHitIds.has(strategy.id), gateReason: gateHitIds.has(strategy.id) ? strategy.gateReason?.(warehouse) : undefined,
    });

    for (const { f, score } of hits) {
      const reason = gateHitIds.has(strategy.id)
        ? `${strategy.gateReason?.(warehouse) ?? ''}；${strategy.reason(f)}`
        : strategy.reason(f);
      addCandidate(f, strategy.id, reason, score);
    }
  }

  // 仓级重点推策略：命中条件时，整仓进入该策略视野
  for (const strategy of whPool) {
    const whHit = strategy.matchWarehouse?.(warehouse) ?? false;
    if (!whHit) {
      perStrategyStats.push({ id: strategy.id, matched: 0, taken: 0, quotaMax: strategy.quota[1], whHit: false });
      continue;
    }
    const matched = features.filter(f => strategy.match(f));
    // 仓级策略配额可放宽（整仓重点推），但仍受自身上限约束
    const quotaMax = strategy.quota[1] + (strategy.weekFocus === currentWeek ? 1 : 0);
    const hits = matched
      .map(f => ({ f, score: strategy.weight + weekBoost(strategy) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, quotaMax);

    perStrategyStats.push({
      id: strategy.id, matched: matched.length, taken: hits.length, quotaMax,
      whHit: true, whReason: strategy.warehouseReason?.(warehouse),
    });

    for (const { f, score } of hits) {
      const reason = `${strategy.warehouseReason?.(warehouse) ?? ''}；${strategy.reason(f)}`;
      addCandidate(f, strategy.id, reason, score);
    }
  }

  // STR-05 从其他策略的补集中真随机抽取
  let randomTaken = 0;
  if (randomStrategy) {
    const rest = features.filter(f => !candidates.has(f.skuId));
    const shuffled = [...rest].sort(() => Math.random() - 0.5);
    const take = shuffled.slice(0, randInt(randomStrategy.quota[0], randomStrategy.quota[1]));
    randomTaken = take.length;
    for (const f of take) {
      candidates.set(f.skuId, {
        f,
        hits: [{ strategyId: 'STR-05', reason: randomStrategy.reason(f) }],
        score: randomStrategy.weight,
        must: false,
        batchCheck: false,
      });
    }
    perStrategyStats.push({ id: 'STR-05', matched: rest.length, taken: randomTaken, quotaMax: randomStrategy.quota[1] });
  }

  // Step B：综合打分排序。必盘项置顶，其余按综合分
  const ranked = [...candidates.values()].sort((a, b) => {
    if (a.must !== b.must) return a.must ? -1 : 1;
    return b.score - a.score;
  });

  // Step C：容量硬顶截断。必盘项全部保留并追加在额度之外；
  // 可选项（quotaMode=optional，0~2）优先级最低，优先被淘汰
  const mustItems = ranked.filter(c => c.must);
  const optionalIds = new Set(enabled.filter(s => quotaModeOf(s) === 'optional').map(s => s.id));
  const isOptional = c => c.hits.every(h => optionalIds.has(h.strategyId));
  const normalItems = ranked.filter(c => !c.must && !isOptional(c));
  const optionalItems = ranked.filter(c => !c.must && isOptional(c));

  const normalQuota = Math.max(0, cap - mustItems.length);
  const selectedNormal = normalItems.slice(0, normalQuota);
  const selectedOptional = optionalItems.slice(0, Math.max(0, normalQuota - selectedNormal.length));
  const selected = [...mustItems, ...selectedNormal, ...selectedOptional];
  const dropped = [...normalItems.slice(normalQuota), ...optionalItems.slice(normalQuota - selectedNormal.length)];

  // 不足单仓下限时，用随机抽样补足。仅在 STR-05 启用时生效——
  // 否则会在「策略已全部禁用」时凭空造出任务，使开关失去意义
  if (randomStrategy) {
    const minCap = Math.min(5, cap);
    while (selected.length < minCap) {
      const extra = features.find(f => !selected.some(s => s.f.skuId === f.skuId));
      if (!extra) break;
      selected.push({
        f: extra,
        hits: [{ strategyId: 'STR-05', reason: '候选不足，随机补足至单仓作业下限' }],
        score: randomStrategy.weight,
        must: false,
        batchCheck: false,
      });
    }
  }

  // Step D：注入元数据 + 模拟盘点执行结果
  const items = selected.map(({ f, hits, score, must, batchCheck }) =>
    buildCountItem(f, hits, score, { must, batchCheck }));

  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  taskCounter++;

  return {
    taskId: taskCounter,
    taskNo: `CC${dateStr}${String(taskCounter).padStart(4, '0')}`,
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    warehouseType: warehouse.type,
    city: warehouse.city,
    taskDate: date.toISOString().slice(0, 10),
    status: 'draft',
    skuTotalCount: items.length,
    skuDiffCount: items.filter(i => i.diffQty !== 0).length,
    diffAmount: +items.reduce((s, i) => s + i.diffAmount, 0).toFixed(2),
    mustCount: items.filter(i => i.mustCount).length,
    batchCheckCount: items.filter(i => i.requiresBatchCheck).length,
    weekFocus: currentWeek,
    focusStrategies: [...focus, ...gates].map(s => s.id),
    items,
    pipeline: {
      perceived: features.length,
      matched: perStrategyStats.reduce((s, p) => s + p.matched, 0),
      merged: candidates.size,
      cap,
      escalated,
      dropped: dropped.length,
      mustCount: mustItems.length,
      weekFocus: currentWeek,
      perStrategy: perStrategyStats,
      estMinutes: Math.round(items.length * 1.3),
    },
    watermarkCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    createdAt: new Date().toISOString(),
    operatorName: null,
    startTime: null,
    submitTime: null,
    auditorName: null,
    auditTime: null,
    rejectCount: 0,
    sapDocNo: null,
  };
}

// 按 PRD 4.1 冲销公式生成 T0/Δ/S_adj/Q 与差异
function buildCountItem(f, hits, score, flags = {}) {
  const t0 = f.bookStock;
  const flowIn = Math.random() < 0.4 ? randInt(0, 5) : 0;
  const flowOut = Math.random() < 0.6 ? randInt(0, 8) : 0;
  const delta = flowIn - flowOut;
  const adjBase = t0 + delta;
  // 25% 概率产生真实差异；分拣中未过账量单列，不计入 Δ（PRD 4.2 防呆预警）
  const diff = Math.random() > 0.75 ? -randInt(1, 5) : 0;
  const actual = Math.max(0, adjBase + diff);

  return {
    skuId: f.skuId,
    skuName: f.name,
    category: f.category,
    boxSpec: f.boxSpec,
    unit: f.unit,
    unitPrice: f.price,
    strategyIds: hits.map(h => h.strategyId),
    tag: getStrategyTag(hits[0].strategyId),
    recommendReason: hits.map(h => h.reason).join('；'),
    score: +score.toFixed(2),
    t0SnapshotStock: t0,
    windowFlowIn: flowIn,
    windowFlowOut: flowOut,
    windowFlowDelta: delta,
    adjBaseStock: adjBase,
    actualCases: Math.floor(actual / f.boxSpec),
    actualUnits: actual % f.boxSpec,
    actualTotalQty: actual,
    diffQty: diff,
    diffAmount: +(diff * f.price).toFixed(2),
    pendingPickingQty: f.pendingPickingQty,
    shelfLocation: `${String.fromCharCode(65 + (f.skuId.charCodeAt(4) % 6))}-${randInt(1, 12)}-${randInt(1, 5)}`,
    // 必盘标记：不参与容量硬顶截断，必须出现在任务清单中
    mustCount: flags.must ?? false,
    // 需全盘确认批次（效期问题）
    requiresBatchCheck: flags.batchCheck ?? false,
    shelfLifeState: f.shelfLifeState,
    shelfLifeDays: f.shelfLifeDays,
    turnoverDays: f.turnoverDays,
    consumableDays: f.consumableDays,
    dailySales: f.dailySales,
    sapPostStatus: 0,
  };
}

export function runDailyAgent(strategies = ALL_STRATEGIES, date = new Date()) {
  return WAREHOUSES.map(wh => runAgentForWarehouse(wh, strategies, date));
}

// ── 仓库健康度（PRD 7.1）──
// 基础档案来自仓库主数据，当日实绩从已生成任务聚合
export function computeWarehouseHealth(tasks) {
  const ABC_SPLIT = { A: 0.2, B: 0.3, C: 0.5 };
  const COVER_CYCLE = { A: 15, B: 30, C: 60 };

  return WAREHOUSES.map(wh => {
    const whTasks = tasks.filter(t => t.warehouseId === wh.id && t.status !== 'void');
    const items = whTasks.flatMap(t => t.items);
    const countedSku = new Set(items.map(i => i.skuId)).size;
    const diffItems = items.filter(i => i.diffQty !== 0);
    const totalDiffAmount = +Math.abs(diffItems.reduce((s, i) => s + i.diffAmount, 0)).toFixed(2);
    const lossRate = items.length ? +((diffItems.length / items.length) * 100).toFixed(1) : wh.lossRate;
    const rejected = whTasks.filter(t => t.rejectCount > 0).length;
    const aClassCount = Math.round(wh.totalSkuCount * ABC_SPLIT.A);
    // 阶段二 A 类 15 天全覆盖所需的日均抽盘量
    const requiredDailyForA = Math.ceil(aClassCount / COVER_CYCLE.A);

    return {
      ...wh,
      totalCycleCountsThisMonth: whTasks.length,
      totalSkuCounted: countedSku,
      diffSkuCount: diffItems.length,
      totalDiffAmount,
      lossRate,
      rejectRate: whTasks.length ? +(rejected / whTasks.length).toFixed(2) : 0,
      coverageRate: +(countedSku / wh.totalSkuCount).toFixed(4),
      requiredDailyForA,
      coverageGap: requiredDailyForA - resolveQuotaCap(wh, ALL_STRATEGIES).cap,
      escalated: isHighRisk(wh),
      last7DaysTrend: Array.from({ length: 7 }, (_, i) =>
        +(wh.lossRate * (0.6 + mulberry32(seedOf(`${wh.id}|${i}`))() * 0.9)).toFixed(1)),
    };
  });
}

// ── 状态机 ──
export const STATUS_CONFIG = {
  draft: { text: '草稿', color: 'gray' },
  pending: { text: '待盘点', color: 'blue' },
  in_progress: { text: '盘点中', color: 'amber' },
  submitted: { text: '待审核', color: 'purple' },
  approved: { text: '已完成', color: 'green' },
  rejected: { text: '已驳回·待重盘', color: 'red' },
  void: { text: '已作废', color: 'gray' },
};

export function getStatusConfig(status) {
  return STATUS_CONFIG[status] ?? { text: '未知', color: 'gray' };
}

export const MAX_REJECT = 1;

// ══════════════════════════════════════════════════════════════
//  自检：业务规则断言。可用 `npm run check` 独立运行，
//  用于回归验证 Agent 仲裁管道与新策略的行为是否仍符合预期。
// ══════════════════════════════════════════════════════════════
export function selfCheck() {
  const results = [];
  const assert = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail });

  const all = ALL_STRATEGIES;
  const s01 = all.find(s => s.id === 'STR-01');
  const s04 = all.find(s => s.id === 'STR-04');
  const heavy = WAREHOUSES.find(w => w.name.includes('广州'));   // 差异 SKU 78 / ¥1240 → 门槛命中
  const top2 = WAREHOUSES.find(w => w.name.includes('浦东'));   // 自动盘盈 96 / 全国第 1 → STR-04 触发
  const calm = WAREHOUSES.find(w => w.name.includes('静安'));   // 各项指标均低 → 无任何仓级触发

  assert('策略总数为 5（2026-11-23 收敛定稿）', all.length === 5, `实际 ${all.length}`);
  assert('STR-01 仓级门槛：差异量大仓命中、平静仓不命中',
    s01.warehouseGate(heavy) && !s01.warehouseGate(calm));
  assert('STR-04 仅对自动盘盈 TOP2 且 >50 的仓触发',
    s04.matchWarehouse(top2) && !s04.matchWarehouse(calm));
  assert('周次计算正确', weekOfMonth(new Date('2026-11-03')) === 1
    && weekOfMonth(new Date('2026-11-10')) === 2
    && weekOfMonth(new Date('2026-11-17')) === 3);
  assert('周次重点映射（STR-01 一周 / STR-02 二周 / STR-04 三周）',
    s01.weekFocus === 1 && all.find(s => s.id === 'STR-02').weekFocus === 2 && s04.weekFocus === 3);

  const tasks = runDailyAgent(all, new Date('2026-11-03'));
  const items = tasks.flatMap(t => t.items);

  assert('必盘项全部保留在任务清单中',
    tasks.every(t => t.items.filter(i => i.mustCount).length === t.mustCount));
  assert('任务 SKU 数处于 [5, 硬顶] 区间',
    tasks.every(t => t.skuTotalCount >= 5 && t.skuTotalCount <= t.pipeline.cap));
  assert('必盘项排在清单前部',
    tasks.every(t => {
      const i = t.items.findIndex(x => !x.mustCount);
      return i < 0 || !t.items.slice(i).some(x => x.mustCount);
    }));
  assert('硬顶统一为 5 ~ 10：常规仓按配额收敛，门槛/高危仓顶格 10',
    tasks.every(t => t.pipeline.cap >= 5 && t.pipeline.cap <= 10)
    && tasks.find(t => t.warehouseName.includes('广州'))?.pipeline.cap === 10
    && tasks.find(t => t.warehouseName.includes('静安'))?.pipeline.cap < 10);

  const batchItems = items.filter(i => i.requiresBatchCheck);
  assert('需确认批次的项均为效期问题', batchItems.every(i => i.shelfLifeState !== 'normal'));
  assert('覆盖已过期未提报场景', batchItems.some(i => i.shelfLifeState === 'expired'));

  // 特征层断言：不依赖某次运行的抽样结果
  const featSamples = WAREHOUSES.slice(0, 3).flatMap(wh => PRODUCTS.map(p => buildFeatures(wh, p)));
  const s04Matched = featSamples.filter(f => s04.match(f));
  assert('STR-04 命中特征均为近 30 天盘盈方向', s04Matched.length > 0
    && s04Matched.every(f => f.lastDiffQty > 0 && f.lastDiffDays <= 30));
  assert('STR-03 命中特征均为周转 > 30 天或呆滞',
    featSamples.filter(f => all.find(s => s.id === 'STR-03').match(f))
      .every(f => f.turnoverDays > 30 || f.idleDays >= 15));

  assert('冲销公式 S_adj = T₀ + Δ 成立',
    items.every(i => i.t0SnapshotStock + i.windowFlowDelta === i.adjBaseStock));
  assert('差异公式 Diff = Q - S_adj 成立',
    items.every(i => i.actualTotalQty - i.adjBaseStock === i.diffQty));
  assert('箱规折算一致', items.every(i => i.actualCases * i.boxSpec + i.actualUnits === i.actualTotalQty));

  const onlyS01 = all.map(s => ({ ...s, enabled: s.id === 'STR-01' }));
  const onlyTags = new Set(runDailyAgent(onlyS01).flatMap(t => t.items.flatMap(i => i.strategyIds)));
  assert('策略开关生效：仅启用 STR-01 只产出 STR-01',
    onlyTags.size === 1 && onlyTags.has('STR-01'), `实际 ${[...onlyTags].join(',')}`);
  assert('策略开关生效：全部禁用时不产出任何 SKU',
    runDailyAgent(all.map(s => ({ ...s, enabled: false }))).every(t => t.skuTotalCount === 0));

  return results;
}

