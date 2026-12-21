import { getStatusConfig } from '../data';

export function StatCard({ icon, color, label, value, change, changeDir }) {
  return (
    <div className="stat-card">
      <div className={`stat-card-icon ${color}`}>{icon}</div>
      <div className="stat-card-content">
        <div className="stat-card-label">{label}</div>
        <div className="stat-card-value">{value}</div>
        {change && <div className={`stat-card-change ${changeDir}`}>{change}</div>}
      </div>
    </div>
  );
}

export function StatusTag({ status }) {
  const config = getStatusConfig(status);
  return <span className={`tag tag-${config.color}`}>{config.text}</span>;
}

export function WarehouseTypeTag({ type }) {
  const color = type === '前置仓' ? 'blue' : type === '大仓' ? 'green' : 'amber';
  return <span className={`tag tag-${color}`}>{type}</span>;
}

export function MiniTrend({ data }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-center gap-1" style={{ height: 24 }}>
      {data.map((v, i) => (
        <div
          key={i}
          className="mini-trend-bar"
          style={{
            height: `${Math.max((v / max) * 20, 2)}px`,
            background: v > 2.5 ? 'var(--color-danger)' : v > 1.5 ? 'var(--color-warning)' : 'var(--color-success)',
          }}
        />
      ))}
    </div>
  );
}

export function TaskTable({ tasks, compact }) {
  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>任务编号</th>
            <th>仓库</th>
            <th>SKU 数</th>
            <th>差异</th>
            <th>状态</th>
            {!compact && <th>日期</th>}
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => (
            <tr key={task.taskNo}>
              <td className="mono">{task.taskNo}</td>
              <td className="truncate cell-warehouse">{task.warehouseName}</td>
              <td>{task.skuTotalCount}</td>
              <td><DiffCount count={task.skuDiffCount} /></td>
              <td><StatusTag status={task.status} /></td>
              {!compact && <td className="text-sm text-tertiary">{task.taskDate}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DiffCount({ count }) {
  return count > 0
    ? <span className="tag tag-red">{count}</span>
    : <span className="tag tag-green">0</span>;
}

export function EmptyState({ icon, title, desc }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon}</div>
      <div className="empty-state-title">{title}</div>
      {desc && <div className="empty-state-desc">{desc}</div>}
    </div>
  );
}
