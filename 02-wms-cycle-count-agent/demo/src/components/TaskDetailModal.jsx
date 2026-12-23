import { StatusTag, WarehouseTypeTag } from './shared';
import { STRATEGIES } from '../data';

export default function TaskDetailModal({ task, onClose }) {
  // 策略×商品对应关系：仅展示命中过本任务 SKU 的策略（含被截断淘汰的只作标签展示）
  const hitStrategyIds = new Set(task.items.flatMap(i => i.strategyIds));
  const matrixStrategies = STRATEGIES.filter(s => hitStrategyIds.has(s.id));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-header-title">任务明细 · {task.taskNo}</div>
            <div className="text-sm text-tertiary">{task.warehouseName} · {task.taskDate}</div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <TaskHeaderTags task={task} />
          <PipelineSummary pipeline={task.pipeline} />
          <StrategyMatrix strategies={matrixStrategies} items={task.items} />
          <ItemTable items={task.items} />
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}

function TaskHeaderTags({ task }) {
  return (
    <div className="flex gap-2 mb-4" style={{ flexWrap: 'wrap' }}>
      <span className="tag tag-blue">SKU 总数: {task.skuTotalCount}</span>
      <span className="tag tag-red">差异 SKU: {task.skuDiffCount}</span>
      {task.mustCount > 0 && <span className="tag tag-red">必盘: {task.mustCount}</span>}
      {task.batchCheckCount > 0 && <span className="tag tag-purple">需确认批次: {task.batchCheckCount}</span>}
      <WarehouseTypeTag type={task.warehouseType} />
      <StatusTag status={task.status} />
      {task.operatorName && <span className="tag tag-gray">盘点人: {task.operatorName}</span>}
      {task.sapDocNo && <span className="tag tag-green">SAP 凭证: {task.sapDocNo}</span>}
    </div>
  );
}

function PipelineSummary({ pipeline: p }) {
  if (!p) return null;
  return (
    <div className="pipeline-summary mb-4">
      <div className="pipeline-summary-title">🔬 Agent 仲裁管道执行记录</div>
      <div className="pipeline-summary-grid">
        <PipelineStat label="感知 SKU" value={p.perceived} />
        <PipelineStat label="策略命中" value={p.matched} />
        <PipelineStat label="去重后候选" value={p.merged} />
        <PipelineStat label="容量硬顶" value={p.cap} highlight />
        <PipelineStat label="必盘项" value={p.mustCount ?? 0} highlight />
        <PipelineStat label="超额淘汰" value={p.dropped} />
        <PipelineStat label="预估工时" value={`${p.estMinutes} 分钟`} />
      </div>
      <div className="flex gap-2 mt-3" style={{ flexWrap: 'wrap' }}>
        {p.perStrategy.map(s => (
          <span key={s.id} className="tag tag-gray">
            {s.id}: 命中 {s.matched} → 取 {s.taken}（上限 {s.quotaMax}）
            {s.gateHit ? ' · 仓级门槛' : ''}
          </span>
        ))}
        {p.weekFocus && (
          <span className="tag tag-amber">
            本月第{p.weekFocus}周 · 当周重点策略获加权
          </span>
        )}
        {p.mustCount > 0 && (
          <span className="tag tag-red">🔒 {p.mustCount} 个必盘项不占用硬顶额度</span>
        )}
        {p.escalated && (
          <span className="tag tag-red">🚨 高危仓加权：配额顶格 {p.cap}</span>
        )}
      </div>
    </div>
  );
}

function PipelineStat({ label, value, highlight }) {
  return (
    <div className="pipeline-stat">
      <div className="pipeline-stat-label">{label}</div>
      <div className="pipeline-stat-value" style={highlight ? { color: 'var(--color-primary)' } : undefined}>
        {value}
      </div>
    </div>
  );
}

// 策略×商品命中矩阵：每行一个 SKU，每列一条策略，✓ = 该策略命中该 SKU
// 必盘标记来自策略 quotaMode / isMust / 仓级门槛，与 data.js 仲裁管道口径一致
function StrategyMatrix({ strategies, items }) {
  if (strategies.length === 0) return null;
  return (
    <div className="pipeline-summary mb-4">
      <div className="pipeline-summary-title">🧩 盘点商品 × 策略 命中对应关系</div>
      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>SKU / 商品</th>
              {strategies.map(s => (
                <th key={s.id} className="text-center">
                  <div>{s.id}</div>
                  <div className="text-xs text-tertiary font-normal">{s.tag.text}</div>
                </th>
              ))}
              <th className="text-center">综合分</th>
              <th className="text-center">标记</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item.skuId}>
                <td>
                  <span className="mono text-xs">{item.skuId}</span>
                  <div className="text-xs text-tertiary truncate" style={{ maxWidth: 160 }}>{item.skuName}</div>
                </td>
                {strategies.map(s => (
                  <td key={s.id} className="text-center">
                    {item.strategyIds.includes(s.id)
                      ? <span className="tag tag-green">✓</span>
                      : <span className="text-tertiary">·</span>}
                  </td>
                ))}
                <td className="text-center mono">{item.score}</td>
                <td>
                  <div className="flex gap-1" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                    {item.mustCount && <span className="tag tag-red">必盘</span>}
                    {item.requiresBatchCheck && <span className="tag tag-purple">批次</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ItemTable({ items }) {
  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>SKU</th>
            <th>商品名称</th>
            <th>货位</th>
            <th>策略标签</th>
            <th>推荐理由</th>
            <th>周转/效期</th>
            <th>T₀ 快照</th>
            <th>流水 Δ</th>
            <th>基准 S_adj</th>
            <th>实盘数</th>
            <th>差异</th>
            <th>差异金额</th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr key={item.skuId}>
              <td className="mono">{item.skuId}</td>
              <td>
                {item.skuName}
                <div className="text-xs text-tertiary">箱规 {item.boxSpec} {item.unit}/箱</div>
                <div className="flex gap-1 mt-1" style={{ flexWrap: 'wrap' }}>
                  {item.mustCount && <span className="tag tag-red">必盘</span>}
                  {item.requiresBatchCheck && <span className="tag tag-purple">需确认批次</span>}
                </div>
              </td>
              <td className="mono">{item.shelfLocation}</td>
              <td>
                <span className={`tag tag-${item.tag.color}`}>{item.tag.text}</span>
                {item.strategyIds.length > 1 && (
                  <div className="text-xs text-tertiary">多策略命中 ×{item.strategyIds.length}</div>
                )}
              </td>
              <td className="text-xs text-secondary cell-reason">{item.recommendReason}</td>
              <td className="text-xs">
                <div>周转 {item.turnoverDays} 天</div>
                {item.shelfLifeState === 'expired' && (
                  <div className="text-danger">已过期 {-item.shelfLifeDays} 天</div>
                )}
                {item.shelfLifeState === 'expiring' && (
                  <div className="text-danger">剩余效期 {item.shelfLifeDays} 天</div>
                )}
              </td>
              <td>{item.t0SnapshotStock} {item.unit}</td>
              <td className={item.windowFlowDelta < 0 ? 'text-danger' : undefined}>
                {item.windowFlowDelta > 0 ? `+${item.windowFlowDelta}` : item.windowFlowDelta}
              </td>
              <td>{item.adjBaseStock} {item.unit}</td>
              <td>
                {item.actualTotalQty} {item.unit}
                <div className="text-xs text-tertiary">
                  {item.actualCases} 箱 + {item.actualUnits} 散件
                </div>
              </td>
              <td>
                {item.diffQty !== 0
                  ? <span className="text-danger font-semibold">{item.diffQty}</span>
                  : <span className="text-success">✓</span>}
                {item.pendingPickingQty > 0 && (
                  <div className="tag tag-amber mt-1">分拣中 {item.pendingPickingQty}</div>
                )}
              </td>
              <td className={item.diffAmount !== 0 ? 'text-danger' : undefined}>
                {item.diffAmount !== 0 ? `¥${item.diffAmount}` : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
