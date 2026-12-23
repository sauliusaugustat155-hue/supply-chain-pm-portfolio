import { WAREHOUSES, resolveQuotaCap, isWarehouseScope, quotaModeOf, isHighRisk, warehouseGateStrategies } from '../data';

const QUOTA_MODE_META = {
  must: { text: '必盘', color: 'red', desc: '必盘项不参与容量硬顶截断，必定出现在任务清单' },
  optional: { text: '可选 0~2', color: 'gray', desc: '优先级最低，额度不足时优先被淘汰' },
  normal: { text: '常规', color: 'blue', desc: '常规配额，参与硬顶截断' },
};

export default function StrategyPage({ strategies, onToggle }) {
  const enabled = strategies.filter(s => s.enabled);
  const minQuota = enabled.filter(s => s.id !== 'STR-05').reduce((s, x) => s + x.quota[0], 0);
  const maxQuota = enabled.filter(s => s.id !== 'STR-05').reduce((s, x) => s + x.quota[1], 0);
  const mustCount = enabled.filter(s => quotaModeOf(s) === 'must').length;
  const focusCount = enabled.filter(s => s.weekFocus).length;

  // 按真实仓库统计各类硬顶，避免用单一仓库推导全局数值
  const caps = WAREHOUSES.map(w => {
    const r = resolveQuotaCap(w, enabled);
    const kind = isHighRisk(w) ? 'highRisk' : r.focus.length + r.gates.length > 0 ? 'focus' : 'normal';
    return { warehouse: w, cap: r.cap, kind, focus: [...r.focus, ...r.gates].map(s => s.id) };
  });
  const normalCap = caps.find(c => c.kind === 'normal')?.cap ?? 8;
  const focusCap = caps.find(c => c.kind === 'focus')?.cap ?? 10;
  const highRiskCap = caps.find(c => c.kind === 'highRisk')?.cap ?? 10;

  return (
    <>
      <div className="card mb-6">
        <div className="card-header">
          <span className="card-header-title">⚙️ 动态抽盘策略规则库</span>
          <span className="text-sm text-tertiary">开关即时生效，下一次运行 Agent 时按启用状态产出候选</span>
        </div>
        <div className="card-body">
          <div className="inline-alert blue mb-4">
            当前启用 {enabled.length} / {strategies.length} 条策略（常规配额合计 {minQuota} ~ {maxQuota} SKU）。
            单仓容量硬顶（PRD 3.2）：常规仓按配额收敛至 <strong>{normalCap}</strong> 个；
            命中仓级门槛/重点推 <strong>{focusCap}</strong> 个；
            高危仓 <strong>{highRiskCap}</strong> 个，均不超过上限 10。
            其中 <strong>{mustCount}</strong> 条为必盘策略，其命中项不占用硬顶额度。
            {focusCount > 0 && <> 另有 <strong>{focusCount}</strong> 条策略带周次重点。</>}
          </div>
          <StrategyGroup title="动态抽盘策略（2026-11-23 定稿：10 条收敛为 5 条）" hint="删除高价值轮盘/缺货排查/供应不足，合并历史差异、效期、周转同类项" strategies={strategies} onToggle={onToggle} />
        </div>
      </div>
    </>
  );
}

function StrategyGroup({ title, hint, strategies, onToggle }) {
  if (strategies.length === 0) return null;
  return (
    <div className="strategy-group mb-6">
      <div className="strategy-group-header">
        <span className="font-semibold">{title}</span>
        <span className="text-xs text-tertiary">{hint}</span>
      </div>
      <div className="strategy-list">
        {strategies.map(strategy => (
          <StrategyCard key={strategy.id} strategy={strategy} onToggle={onToggle} />
        ))}
      </div>
    </div>
  );
}

function StrategyCard({ strategy }) {
  const mode = QUOTA_MODE_META[quotaModeOf(strategy)];
  const gateCount = WAREHOUSES.filter(w => warehouseGateStrategies(w, [strategy]).length > 0).length;
  return (
    <div className={`card strategy-card ${strategy.enabled ? '' : 'disabled'}`}>
      <div className="card-body">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="strategy-icon">{strategy.icon}</span>
            <div>
              <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                <span className={`tag tag-${strategy.color}`}>{strategy.id}</span>
                <span className="font-semibold">{strategy.name}</span>
                <span className={`tag tag-${mode.color}`}>{mode.text}</span>
                {isWarehouseScope(strategy) && <span className="tag tag-purple">仓级触发</span>}
                {typeof strategy.warehouseGate === 'function' && (
                  <span className="tag tag-purple">仓级门槛 ×{gateCount}</span>
                )}
                {strategy.weekFocus && (
                  <span className="tag tag-amber">第{['一', '二', '三', '四'][strategy.weekFocus - 1]}周重点</span>
                )}
              </div>
              <div className="text-sm text-secondary mt-1">{strategy.description}</div>
            </div>
          </div>
          <button
            className={`btn btn-sm ${strategy.enabled ? 'btn-success' : 'btn-ghost'}`}
            onClick={() => onToggle(strategy.id)}
          >
            {strategy.enabled ? '✅ 已启用' : '⏸️ 已禁用'}
          </button>
        </div>
        <div className="flex gap-6" style={{ flexWrap: 'wrap' }}>
          <div>
            <span className="text-xs text-tertiary">业务初衷</span>
            <div className="text-sm">{strategy.purpose}</div>
          </div>
          <div>
            <span className="text-xs text-tertiary">单仓配额</span>
            <div className="text-sm font-semibold strategy-quota">{strategy.quota[0]} ~ {strategy.quota[1]} SKU</div>
          </div>
          <div>
            <span className="text-xs text-tertiary">配额语义</span>
            <div className="text-sm">{mode.desc}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
