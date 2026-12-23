import { StatusTag } from './shared';

export default function DraftRow({ task, onPublish, onSelect }) {
  return (
    <tr>
      <td className="mono font-medium">{task.taskNo}</td>
      <td>
        {task.warehouseName}
        <div className="text-xs text-tertiary">{task.city} · {task.warehouseType}</div>
      </td>
      <td>
        {task.skuTotalCount}
        {task.pipeline?.escalated && <span className="tag tag-red ml-1">加权</span>}
      </td>
      <td className="text-sm text-tertiary">{task.pipeline?.estMinutes} 分钟</td>
      <td><StatusTag status={task.status} /></td>
      <td>
        <div className="flex gap-2">
          <button className="btn btn-sm btn-primary" onClick={() => onPublish(task.taskNo)}>确认发布</button>
          <button className="btn btn-sm btn-text" onClick={() => onSelect(task)}>查看明细</button>
        </div>
      </td>
    </tr>
  );
}
