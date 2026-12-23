import { useState, useMemo } from 'react';
import { StatCard, EmptyState } from '../components/shared';
import AuditRow from '../components/AuditRow';
import AuditDetailModal from '../components/AuditDetailModal';

// 待审核 = 已提交有差异；已驳回单也留在工作台，供仓管重盘后再次流转
const AUDIT_STATUSES = ['submitted', 'rejected', 'approved'];

export default function AuditPage({ tasks, onApprove, onReject }) {
  const [selectedTask, setSelectedTask] = useState(null);

  const auditTasks = useMemo(
    () => tasks.filter(t => AUDIT_STATUSES.includes(t.status)),
    [tasks],
  );
  const pendingAudit = auditTasks.filter(t => t.status === 'submitted');

  return (
    <>
      <div className="stats-grid stats-grid-3">
        <StatCard icon="🎬" color="purple" label="待审核异常单" value={pendingAudit.length} />
        <StatCard icon="✅" color="green" label="已审核通过" value={auditTasks.filter(t => t.status === 'approved').length} />
        <StatCard icon="↩️" color="red" label="已驳回" value={auditTasks.filter(t => t.status === 'rejected').length} />
      </div>
      <Table tasks={auditTasks} onApprove={onApprove} onReject={onReject} onSelect={setSelectedTask} />
      {selectedTask && (
        <AuditDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onApprove={() => { onApprove(selectedTask.taskNo); setSelectedTask(null); }}
          onReject={() => { onReject(selectedTask.taskNo); setSelectedTask(null); }}
        />
      )}
    </>
  );
}

function Table({ tasks, onApprove, onReject, onSelect }) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-header-title">🎬 差异盘点异常审核列表</span>
        <span className="text-sm text-tertiary">视频复核 + 流水核验</span>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {tasks.length === 0 ? (
          <EmptyState icon="✅" title="暂无待审核任务"
            desc="当仓管在 APP 提交有差异的抽盘结果后，异常单将出现在此处" />
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>任务编号</th>
                  <th>仓库</th>
                  <th>差异 SKU</th>
                  <th>差异金额</th>
                  <th>盘点人</th>
                  <th>提交时间</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <AuditRow key={task.taskNo} task={task} onApprove={onApprove}
                    onReject={onReject} onSelect={onSelect} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
