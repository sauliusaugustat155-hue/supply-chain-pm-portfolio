import { useMemo } from 'react';
import { computeWarehouseHealth } from '../data';
import { StatCard } from '../components/shared';
import HealthRow from '../components/HealthRow';

export default function MonitorPage({ tasks }) {
  const healthData = useMemo(() => computeWarehouseHealth(tasks), [tasks]);

  const avgCoverage = healthData.length
    ? healthData.reduce((s, w) => s + w.coverageRate, 0) / healthData.length
    : 0;
  const gapWarehouses = healthData.filter(w => w.coverageGap > 0);

  return (
    <>
      <div className="stats-grid stats-grid-4">
        <StatCard icon="🏢" color="blue" label="监控仓库总数" value={healthData.length} />
        <StatCard icon="🟢" color="green" label="A 级健康仓" value={healthData.filter(w => w.healthGrade === 'A').length} />
        <StatCard icon="🟡" color="amber" label="C/D 级风险仓" value={healthData.filter(w => ['C', 'D'].includes(w.healthGrade)).length} />
        <StatCard icon="📈" color="purple" label="本期平均覆盖率" value={`${(avgCoverage * 100).toFixed(0)}%`} />
      </div>
      <CoverageGapAlert gapWarehouses={gapWarehouses} />
      <Table healthData={healthData} />
    </>
  );
}

// PRD 第九章阶段二：A 类 15 天全覆盖。当前每日配额若低于所需日均量，则无法达成
function CoverageGapAlert({ gapWarehouses }) {
  if (gapWarehouses.length === 0) return null;
  return (
    <div className="card mb-6">
      <div className="card-body">
        <div className="inline-alert amber">
          <strong>⚠️ 阶段二覆盖率缺口：</strong>
          按「A 类 SKU 15 天全覆盖」测算，{gapWarehouses.length} 个仓库的每日抽盘配额不足以支撑目标覆盖。
          <div className="mt-2 flex gap-2" style={{ flexWrap: 'wrap' }}>
            {gapWarehouses.slice(0, 6).map(w => (
              <span key={w.id} className="tag tag-amber">
                {w.name}：需 {w.requiredDailyForA}/日，现上限 {w.requiredDailyForA - w.coverageGap}/日
              </span>
            ))}
            {gapWarehouses.length > 6 && <span className="tag tag-gray">等 {gapWarehouses.length} 个仓</span>}
          </div>
          <div className="text-xs text-tertiary mt-2">
            大仓 SKU 数上千，5~15 个/日的配额在数学上无法覆盖 A 类 15 天周期，需提高配额或延长周期。
          </div>
        </div>
      </div>
    </div>
  );
}

function Table({ healthData }) {
  const sorted = useMemo(
    () => [...healthData].sort((a, b) => {
      const order = { D: 0, C: 1, B: 2, A: 3 };
      return order[a.healthGrade] - order[b.healthGrade];
    }),
    [healthData],
  );

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-header-title">🏥 仓库健康度评分看板</span>
        <span className="text-sm text-tertiary">基于已生成任务的实况聚合（未生成时回落至仓库档案基线）</span>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>健康度</th>
                <th>仓库</th>
                <th>类型</th>
                <th>抽盘任务数</th>
                <th>已盘 SKU</th>
                <th>差异 SKU</th>
                <th>差异金额</th>
                <th>损耗率</th>
                <th>SKU 覆盖率</th>
                <th>驳回率</th>
                <th>高危加权</th>
                <th>近 7 日损耗趋势</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(wh => <HealthRow key={wh.id} wh={wh} />)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
