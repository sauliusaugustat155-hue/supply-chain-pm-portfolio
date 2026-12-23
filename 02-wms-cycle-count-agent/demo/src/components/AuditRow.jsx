import { MAX_REJECT } from '../data';
import { StatusTag } from './shared';

export default function AuditRow({ task, onApprove, onReject, onSelect }) {
  const totalDiffAmt = task.items.reduce((s, i) => s + Math.abs(i.diffAmount), 0).toFixed(2);
  const canReject = task.status === 'submitted' && task.rejectCount < MAX_REJECT;
  const canApprove = task.status === 'submitted';

  return (
    <tr>
      <td className="mono font-medium">{task.taskNo}</td>
      <td className="truncate cell-warehouse">{task.warehouseName}</td>
      <td><span className="tag tag-red">{task.skuDiffCount} 个</span></td>
      <td className="text-danger font-semibold">¥{totalDiffAmt}</td>
      <td>{task.operatorName || '-'}</td>
      <td className="text-xs text-tertiary">
        {task.submitTime ? new Date(task.submitTime).toLocaleString('zh-CN') : '-'}
      </td>
      <td>
        <StatusTag status={task.status} />
        {task.rejectCount > 0 && (
          <div className="text-xs text-tertiary">已驳回 {task.rejectCount}/{MAX_REJECT}</div>
        )}
      </td>
      <td>
        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-text" onClick={() => onSelect(task)}>视频复核</button>
          {canApprove && (
            <button className="btn btn-sm btn-success" onClick={() => onApprove(task.taskNo)}>通过调账</button>
          )}
          {task.status === 'submitted' && (
            <button
              className="btn btn-sm btn-warning"
              onClick={() => onReject(task.taskNo)}
              disabled={!canReject}
              title={canReject ? '' : `每单仅支持驳回 ${MAX_REJECT} 次`}
            >
              驳回{!canReject && '（已达上限）'}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
