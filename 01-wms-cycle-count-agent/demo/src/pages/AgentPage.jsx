import { useState } from 'react';
import { WAREHOUSES } from '../data';
import { EmptyState } from '../components/shared';
import { PipelineStep } from '../components/Pipeline';
import TaskDetailModal from '../components/TaskDetailModal';
import DraftRow from '../components/DraftRow';

const PIPELINE_STEPS = [
  { num: 'A', title: '候选池合并去重', desc: '各策略按配额筛选后按 SKU 去重，保留多重标签', color: 'purple' },
  { num: 'B', title: '综合打分加权', desc: '策略权重 + 周次重点加权，必盘项置顶', color: 'blue' },
  { num: 'C', title: '容量硬顶截断', desc: '单仓 5 ~ 10 SKU，必盘项不占额度', color: 'amber' },
  { num: 'D', title: '元数据标签注入', desc: '推荐理由 + 货位指引 + 批次确认标记', color: 'green' },
];

export default function AgentPage(props) {
  const {
    tasks, strategies, agentRunning, autoDispatch,
    onRunAgent, onPublish, onPublishAll, onToggleAutoDispatch, onNavigate,
  } = props;
  const [selectedTask, setSelectedTask] = useState(null);

  const draftTasks = tasks.filter(t => t.status === 'draft');
  const latest = tasks[0];
  const enabledCount = strategies.filter(s => s.enabled).length;
  const disabledCount = strategies.length - enabledCount;

  return (
    <>
      <div className="card mb-6">
        <div className="card-header">
          <span className="card-header-title">🤖 Agent 轮询控制台</span>
          {agentRunning && <span className="agent-running">⚡ 正在轮询 {WAREHOUSES.length} 个仓库…</span>}
        </div>
        <div className="card-body">
          <p className="text-sm text-secondary mb-4">
            点击运行后，Agent 按策略规则库逐仓扫描 {WAREHOUSES.length} 个仓库的多维特征数据，
            为每仓生成建议抽盘 SKU 并附带策略标签与推荐理由。当前启用策略
            {' '}<strong>{enabledCount} / {strategies.length}</strong> 条
            {disabledCount > 0 && (
              <span className="tag tag-amber ml-2">已禁用 {disabledCount} 条，将不产出候选</span>
            )}
          </p>
          <RunActions
            agentRunning={agentRunning}
            enabledCount={enabledCount}
            draftCount={draftTasks.length}
            onRunAgent={onRunAgent}
            onPublishAll={onPublishAll}
            onNavigate={onNavigate}
          />
          {enabledCount === 0 && (
            <div className="inline-alert amber mt-4">
              全部策略已禁用，Agent 无法产出任何候选 SKU。请至「策略规则配置」至少启用一条。
            </div>
          )}
        </div>
      </div>
      <AutoDispatchCard value={autoDispatch} draftCount={draftTasks.length} onChange={onToggleAutoDispatch} />
      <PipelineCard done={tasks.length > 0} latest={latest} />
      <DraftTable tasks={draftTasks} onPublish={onPublish} onSelect={setSelectedTask} />
      {selectedTask && <TaskDetailModal task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </>
  );
}

function RunActions({ agentRunning, enabledCount, draftCount, onRunAgent, onPublishAll, onNavigate }) {
  return (
    <div className="flex gap-4 items-center" style={{ flexWrap: 'wrap' }}>
      <button
        className="btn btn-primary btn-lg"
        onClick={onRunAgent}
        disabled={agentRunning || enabledCount === 0}
      >
        {agentRunning ? '⚡ 计算中…' : '🤖 运行 Agent 生成建议清单'}
      </button>
      {draftCount > 0 && (
        <button className="btn btn-success" onClick={onPublishAll}>
          📤 一键发布全部草稿 ({draftCount})
        </button>
      )}
      <button className="btn btn-text" onClick={() => onNavigate('strategy')}>⚙️ 调整策略规则</button>
    </div>
  );
}

// PRD 3.2 下发双轨制：人工确认 / 自动化托管
function AutoDispatchCard({ value, draftCount, onChange }) {
  return (
    <div className="card mb-6">
      <div className="card-header">
        <span className="card-header-title">📤 下发模式</span>
        <button
          className={`btn btn-sm ${value ? 'btn-success' : 'btn-ghost'}`}
          onClick={() => onChange(!value)}
        >
          {value ? '✅ 自动化托管已开启' : '⏸️ 当前为人工确认模式'}
        </button>
      </div>
      <div className="card-body text-sm text-secondary">
        {value ? (
          <div className="inline-alert green">
            <strong>自动化托管模式：</strong>每日 07:30 系统自动锁定 Agent 推荐清单，
            生成正式任务直推仓管 APP，无需人工值守。
            {draftCount > 0 && `当前有 ${draftCount} 条草稿将在下一轮自动发布。`}
          </div>
        ) : (
          <div className="inline-alert blue">
            <strong>人工确认模式：</strong>城市运营主管每日 08:00 前进入【抽盘任务池】查看 Agent 推荐列表，
            可增删 SKU 后点击【一键下发】。
            <span className="text-tertiary">
              （未定义兜底：若 08:00 前无人操作，草稿不自动下发，任务顺延——此规则需与运营确认）
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function PipelineCard({ done, latest }) {
  const p = latest?.pipeline;
  return (
    <div className="card mb-6">
      <div className="card-header">
        <span className="card-header-title">🔬 Agent 执行管道</span>
        {p && (
          <span className="text-sm text-tertiary">
            最近一次（{latest.warehouseName}）：感知 {p.perceived} → 命中 {p.matched} → 去重 {p.merged} → 截断至 {p.cap}
          </span>
        )}
      </div>
      <div className="card-body">
        <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
          {PIPELINE_STEPS.map((step, i) => (
            <span key={step.num} className="flex items-center gap-2">
              {i > 0 && <span className="pipeline-arrow">→</span>}
              <PipelineStep {...step} done={done} />
            </span>
          ))}
        </div>
        {p?.escalated && (
          <div className="inline-alert red mt-4">
            🚨 检测到高危仓库，已触发自动加权：配额上限提升至 {p.cap} 个 SKU，并锁定 STR-03 策略定向深挖。
          </div>
        )}
      </div>
    </div>
  );
}

function DraftTable({ tasks, onPublish, onSelect }) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-header-title">📝 Agent 生成的建议清单（草稿）</span>
        <span className="text-sm text-tertiary">{tasks.length} 条待确认</span>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {tasks.length === 0 ? (
          <EmptyState icon="📭" title="暂无草稿任务" desc="运行 Agent 后，建议清单将出现在此处供您审核确认" />
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>任务编号</th>
                  <th>仓库</th>
                  <th>类型</th>
                  <th>抽盘 SKU 数</th>
                  <th>预估工时</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(task => (
                  <DraftRow key={task.taskNo} task={task} onPublish={onPublish} onSelect={onSelect} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

