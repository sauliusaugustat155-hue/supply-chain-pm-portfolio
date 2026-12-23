import { StatusTag, DiffCount } from './shared';

// 状态机操作按钮：draft/pending 可作废，pending/rejected 可领取，in_progress 可提交
export default function TaskRow({ task, onClaim, onSubmitCount, onVoid, onSelect }) {
  const claimable = task.status === 'pending' || task.status === 'rejected';

  return (
    <tr>
      <td className="mono font-medium">{task.taskNo}</td>
      <td className="truncate cell-warehouse">{task.warehouseName}</td>
      <td className="text-sm text-tertiary">{task.taskDate}</td>
      <td>{task.skuTotalCount}</td>
      <td><DiffCount count={task.skuDiffCount} /></td>
      <td>
        <StatusTag status={task.status} />
        {task.rejectCount > 0 && (
          <div className="text-xs text-tertiary">已驳回 {task.rejectCount} 次</div>
        )}
      </td>
      <td>{task.operatorName || '-'}</td>
      <td>
        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-text" onClick={() => onSelect(task)}>详情</button>
          {claimable && (
            <button className="btn btn-sm btn-primary" onClick={() => onClaim(task.taskNo)}>
              {task.status === 'rejected' ? '重盘' : '领取任务'}
            </button>
          )}
          {task.status === 'in_progress' && (
            <button className="btn btn-sm btn-success" onClick={() => onSubmitCount(task.taskNo)}>
              模拟盘点提交
            </button>
          )}
          {['draft', 'pending'].includes(task.status) && (
            <button className="btn btn-sm btn-ghost" onClick={() => onVoid(task.taskNo)}>作废</button>
          )}
        </div>
      </td>
    </tr>
  );
}
