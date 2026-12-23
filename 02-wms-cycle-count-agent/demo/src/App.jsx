import { useState, useCallback, useMemo } from 'react';
import { ALL_STRATEGIES, runDailyAgent, MAX_REJECT } from './data';
import { StatCard, TaskTable } from './components/shared';
import AgentPage from './pages/AgentPage';
import TasksPage from './pages/TasksPage';
import AuditPage from './pages/AuditPage';
import StrategyPage from './pages/StrategyPage';
import MonitorPage from './pages/MonitorPage';

const NAV_ITEMS = [
  { section: '抽盘管理', items: [
    { key: 'dashboard', icon: '📊', label: '运营概览' },
    { key: 'agent', icon: '🤖', label: 'Agent 任务生成' },
    { key: 'tasks', icon: '📋', label: '抽盘任务池' },
    { key: 'audit', icon: '🎬', label: '异常审核' },
  ]},
  { section: '策略与监控', items: [
    { key: 'strategy', icon: '⚙️', label: '策略规则配置' },
    { key: 'monitor', icon: '🏥', label: '仓库健康度' },
  ]},
];

const PAGE_TITLES = {
  dashboard: '运营概览',
  agent: 'Agent 任务生成',
  tasks: '抽盘任务池',
  audit: '异常审核工作台',
  strategy: '策略规则配置',
  monitor: '仓库健康度监控',
};

// 参与「差异金额合计」的状态：作废/驳回单不计入，避免虚增风控指标
const COUNTED_STATUSES = ['pending', 'in_progress', 'submitted', 'approved'];

const TODAY_LABEL = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
});

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [tasks, setTasks] = useState([]);
  const [agentRunning, setAgentRunning] = useState(false);
  const [strategies, setStrategies] = useState(ALL_STRATEGIES);
  const [autoDispatch, setAutoDispatch] = useState(false);

  // 策略开关直接参与 Agent 计算：禁用的策略不再产出候选
  const handleRunAgent = useCallback(() => {
    setAgentRunning(true);
    setTimeout(() => {
      setTasks(prev => [...runDailyAgent(strategies), ...prev]);
      setAgentRunning(false);
    }, 1200);
  }, [strategies]);

  const patchTask = useCallback((taskNo, patch) => {
    setTasks(prev => prev.map(t => (t.taskNo === taskNo ? { ...t, ...patch } : t)));
  }, []);

  const handlePublish = useCallback(taskNo => patchTask(taskNo, { status: 'pending' }), [patchTask]);

  const handlePublishAll = useCallback(() => {
    setTasks(prev => prev.map(t => (t.status === 'draft' ? { ...t, status: 'pending' } : t)));
  }, []);

  // 仓管在 APP 领取任务 → 盘点中
  const handleClaim = useCallback(taskNo => patchTask(taskNo, {
    status: 'in_progress',
    operatorName: '张三 (OP-001)',
    startTime: new Date().toISOString(),
  }), [patchTask]);

  // 提交盘点：零差异自动结单，有差异转中台待审核（PRD 4.1 / 6.3）
  const handleSubmitCount = useCallback((taskNo) => {
    setTasks(prev => prev.map(t => {
      if (t.taskNo !== taskNo) return t;
      const zeroDiff = t.skuDiffCount === 0;
      return {
        ...t,
        status: zeroDiff ? 'approved' : 'submitted',
        submitTime: new Date().toISOString(),
        operatorName: t.operatorName ?? '张三 (OP-001)',
        auditTime: zeroDiff ? new Date().toISOString() : null,
        auditorName: zeroDiff ? '系统自动结单' : null,
      };
    }));
  }, []);

  const handleApprove = useCallback(taskNo => setTasks(prev => prev.map(t => {
    if (t.taskNo !== taskNo) return t;
    return {
      ...t,
      status: 'approved',
      auditorName: '李管理 (MGR001)',
      auditTime: new Date().toISOString(),
      sapDocNo: `SAP-${Math.floor(Math.random() * 9e7 + 1e7)}`,
      items: t.items.map(i => (i.diffQty !== 0 ? { ...i, sapPostStatus: 1 } : i)),
    };
  })), []);

  // 驳回限一次；驳回后回到「已驳回·待重盘」，仓管可再次提交
  const handleReject = useCallback((taskNo) => {
    setTasks(prev => prev.map(t => {
      if (t.taskNo !== taskNo || t.rejectCount >= MAX_REJECT) return t;
      return {
        ...t,
        status: 'rejected',
        rejectCount: t.rejectCount + 1,
        auditorName: '李管理 (MGR001)',
        auditTime: new Date().toISOString(),
      };
    }));
  }, []);

  const handleVoid = useCallback(taskNo => patchTask(taskNo, { status: 'void' }), [patchTask]);

  const handleToggleStrategy = useCallback(strategyId => {
    setStrategies(prev => prev.map(s => (s.id === strategyId ? { ...s, enabled: !s.enabled } : s)));
  }, []);

  const stats = useMemo(() => {
    const counted = tasks.filter(t => COUNTED_STATUSES.includes(t.status));
    const byStatus = s => tasks.filter(t => t.status === s).length;
    return {
      drafts: byStatus('draft'),
      pending: byStatus('pending'),
      inProgress: byStatus('in_progress'),
      submitted: byStatus('submitted'),
      rejected: byStatus('rejected'),
      approved: byStatus('approved'),
      totalTasks: tasks.length,
      autoClosed: tasks.filter(t => t.status === 'approved' && t.auditorName === '系统自动结单').length,
      totalDiff: counted.reduce((s, t) => s + t.skuDiffCount, 0),
      totalDiffAmount: counted.reduce((s, t) => s + t.items.reduce((a, i) => a + Math.abs(i.diffAmount), 0), 0).toFixed(2),
    };
  }, [tasks]);

  const navBadges = useMemo(() => ({
    agent: stats.drafts || null,
    tasks: stats.pending + stats.inProgress + stats.rejected || null,
    audit: stats.submitted || null,
  }), [stats]);

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">🎯</div>
          <div>
            <div className="sidebar-logo-text">动态抽盘 Agent</div>
          </div>
          <span className="sidebar-logo-badge">Demo</span>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(section => (
            <div key={section.section}>
              <div className="sidebar-section-title">{section.section}</div>
              {section.items.map(item => (
                <button
                  key={item.key}
                  className={`sidebar-item ${activePage === item.key ? 'active' : ''}`}
                  onClick={() => setActivePage(item.key)}
                >
                  <span className="sidebar-item-icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {navBadges[item.key] && (
                    <span className="sidebar-item-badge">{navBadges[item.key]}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-footer-line">SupplyChain · 智慧仓储演示</div>
          <div className="sidebar-footer-line dim">v1.0 初版演示</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="header">
          <div className="header-breadcrumb">
            <span>动态抽盘</span>
            <span className="header-breadcrumb-sep">/</span>
            <span className="header-breadcrumb-current">{PAGE_TITLES[activePage]}</span>
          </div>
          <div className="header-actions">
            {agentRunning && <span className="agent-running">⚡ Agent 计算中…</span>}
            <span className="header-date">{TODAY_LABEL}</span>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'dashboard' && (
            <DashboardPage stats={stats} tasks={tasks} onRunAgent={handleRunAgent} agentRunning={agentRunning} onNavigate={setActivePage} />
          )}
          {activePage === 'agent' && (
            <AgentPage tasks={tasks} strategies={strategies} agentRunning={agentRunning} autoDispatch={autoDispatch}
              onRunAgent={handleRunAgent} onPublish={handlePublish} onPublishAll={handlePublishAll}
              onToggleAutoDispatch={setAutoDispatch} onNavigate={setActivePage} />
          )}
          {activePage === 'tasks' && (
            <TasksPage tasks={tasks} onClaim={handleClaim} onSubmitCount={handleSubmitCount} onVoid={handleVoid} />
          )}
          {activePage === 'audit' && (
            <AuditPage tasks={tasks} onApprove={handleApprove} onReject={handleReject} />
          )}
          {activePage === 'strategy' && (
            <StrategyPage strategies={strategies} onToggle={handleToggleStrategy} />
          )}
          {activePage === 'monitor' && (
            <MonitorPage tasks={tasks} strategies={strategies} />
          )}
        </div>
      </main>
    </div>
  );
}

// ═══════════════════════════════════════════════
//  运营概览
// ═══════════════════════════════════════════════
function DashboardPage({ stats, tasks, onRunAgent, agentRunning, onNavigate }) {
  return (
    <>
      <div className="stats-grid">
        <StatCard icon="📦" color="blue" label="今日任务总数" value={stats.totalTasks} />
        <StatCard icon="📝" color="amber" label="待审核异常单" value={stats.submitted}
          change={stats.submitted > 0 ? `${stats.submitted} 条待处理` : null} changeDir="up" />
        <StatCard icon="✅" color="green" label="已完成结单" value={stats.approved}
          change={stats.autoClosed > 0 ? `含 ${stats.autoClosed} 条零差异自动结单` : null} />
        <StatCard icon="⚠️" color="red" label="发现差异 SKU" value={stats.totalDiff} />
        <StatCard icon="💰" color="purple" label="差异金额合计 (¥)" value={stats.totalDiffAmount} />
      </div>

      <div className="card mb-6">
        <div className="card-header">
          <span className="card-header-title">🚀 快捷操作</span>
        </div>
        <div className="card-body flex gap-4" style={{ flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-lg" onClick={onRunAgent} disabled={agentRunning}>
            {agentRunning ? '⚡ Agent 计算中…' : '🤖 运行 Agent 生成今日任务'}
          </button>
          <button className="btn btn-ghost btn-lg" onClick={() => onNavigate('tasks')}>📋 查看任务池</button>
          <button className="btn btn-ghost btn-lg" onClick={() => onNavigate('audit')}>🎬 进入审核工作台</button>
          <button className="btn btn-ghost btn-lg" onClick={() => onNavigate('monitor')}>🏥 查看仓库健康度</button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-header-title">📋 最近生成的任务</span>
          <span className="text-sm text-tertiary">共 {tasks.length} 条</span>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {tasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🤖</div>
              <div className="empty-state-title">暂无任务数据</div>
              <div className="empty-state-desc">点击上方「运行 Agent」按钮，系统将自动轮询全量仓库并生成今日抽盘建议清单</div>
            </div>
          ) : (
            <TaskTable tasks={tasks.slice(0, 10)} compact />
          )}
        </div>
      </div>
    </>
  );
}

/* __PAGES__ */
