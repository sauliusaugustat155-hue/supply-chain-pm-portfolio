import { WarehouseTypeTag, MiniTrend } from './shared';

export default function HealthRow({ wh }) {
  return (
    <tr>
      <td><span className={`health-score grade-${wh.healthGrade.toLowerCase()}`}>{wh.healthGrade}</span></td>
      <td>
        <div className="font-medium">{wh.name}</div>
        <div className="text-xs text-tertiary">{wh.id}</div>
      </td>
      <td><WarehouseTypeTag type={wh.type} /></td>
      <td>{wh.totalCycleCountsThisMonth}</td>
      <td>{wh.totalSkuCounted}</td>
      <td>{wh.diffSkuCount > 0 ? <span className="text-danger font-semibold">{wh.diffSkuCount}</span> : '0'}</td>
      <td className="font-medium" style={{ color: wh.totalDiffAmount > 200 ? 'var(--color-danger)' : undefined }}>
        ¥{wh.totalDiffAmount}
      </td>
      <td>
        <span className={`tag ${wh.lossRate > 3 ? 'tag-red' : wh.lossRate > 1.5 ? 'tag-amber' : 'tag-green'}`}>
          {wh.lossRate}%
        </span>
      </td>
      <td>
        <div className="flex items-center gap-2">
          <div className="progress-bar coverage-bar">
            <div
              className={`progress-bar-fill ${wh.coverageRate > 0.7 ? 'green' : wh.coverageRate > 0.4 ? 'amber' : 'red'}`}
              style={{ width: `${Math.min(wh.coverageRate * 100, 100)}%` }}
            />
          </div>
          <span className="text-xs">{(wh.coverageRate * 100).toFixed(0)}%</span>
        </div>
      </td>
      <td>
        <span className={`tag ${wh.rejectRate > 0.2 ? 'tag-red' : 'tag-green'}`}>
          {(wh.rejectRate * 100).toFixed(0)}%
        </span>
      </td>
      <td>
        {wh.escalated
          ? <span className="tag tag-red">🚨 已加权</span>
          : <span className="text-tertiary">-</span>}
      </td>
      <td>
        <MiniTrend data={wh.last7DaysTrend} />
      </td>
    </tr>
  );
}
