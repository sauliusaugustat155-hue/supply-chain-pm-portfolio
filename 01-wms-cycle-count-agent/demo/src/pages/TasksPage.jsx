import { useState, useMemo } from 'react';
import { EmptyState } from '../components/shared';
import TaskDetailModal from '../components/TaskDetailModal';
import TaskRow from '../components/TaskRow';

const TABS = [
  { key: 'all', label: '全部' },
  { key: 'draft', label: '草稿' },
  { key: 'pending', label: '待盘点' },
  { key: 'in_progress', label: '盘点中' },
  { key: 'rejected', label: '待重盘' },
  { key: 'submitted', label: '待审核' },
  { key: 'approved', label: '已完成' },
];

export default function TasksPage({ tasks, onClaim, onSubmitCount, onVoid }) {
  const [tab, setTab] = useState('all');
  const [selectedTask, setSelectedTask] = useState(null);

  const filtered = useMemo(
    () => (tab === 'all' ? tasks : tasks.filter(t => t.status === tab)),
    [tasks, tab],
  );

  const tabCounts = useMemo(() => {
    const counts = { all: tasks.length };
    for (const t of TABS) {
      if (t.key !== 'all') counts[t.key] = tasks.filter(x => x.status === t.key).length;
    }
    return counts;
  }, [tasks]);

  return (
    <>
      <Tabs tab={tab} setTab={setTab} tabCounts={tabCounts} />
      <Table tasks={filtered} onClaim={onClaim} onSubmitCount={onSubmitCount}
        onVoid={onVoid} onSelect={setSelectedTask} />
      {selectedTask && <TaskDetailModal task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </>
  );
}

function Tabs({ tab, setTab, tabCounts }) {
  return (
    <div className="tabs">
      {TABS.map(t => (
        <button
          key={t.key}
          className={`tab ${tab === t.key ? 'active' : ''}`}
          onClick={() => setTab(t.key)}
        >
          {t.label}
          {tabCounts[t.key] > 0 && <span className="tab-badge">{tabCounts[t.key]}</span>}
        </button>
      ))}
    </div>
  );
}

function Table({ tasks, onClaim, onSubmitCount, onVoid, onSelect }) {
  return (
    <div className="card">
      <div className="card-body" style={{ padding: 0 }}>
        {tasks.length === 0 ? (
          <EmptyState icon="📭" title="暂无此状态的任务" />
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>任务编号</th>
                  <th>仓库</th>
                  <th>日期</th>
                  <th>SKU 数</th>
                  <th>差异数</th>
                  <th>状态</th>
                  <th>盘点人</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <TaskRow key={task.taskNo} task={task} onClaim={onClaim}
                    onSubmitCount={onSubmitCount} onVoid={onVoid} onSelect={onSelect} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
