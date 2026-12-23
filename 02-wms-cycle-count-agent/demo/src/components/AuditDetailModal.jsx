import { MAX_REJECT } from '../data';
import { StatusTag } from './shared';

export default function AuditDetailModal({ task, onClose, onApprove, onReject }) {
  const diffItems = task.items.filter(i => i.diffQty !== 0);
  const totalDiffAmt = task.items.reduce((s, i) => s + Math.abs(i.diffAmount), 0).toFixed(2);
  const canReject = task.status === 'submitted' && task.rejectCount < MAX_REJECT;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-xwide" onClick={e => e.stopPropagation()}>
        <Header task={task} onClose={onClose} />
        <div className="modal-body">
          <div className="audit-split">
            <VideoPanel task={task} />
            <ReconcilePanel diffItems={diffItems} totalDiffAmt={totalDiffAmt} />
          </div>
        </div>
        <Footer task={task} canReject={canReject} onClose={onClose}
          onApprove={onApprove} onReject={onReject} />
      </div>
    </div>
  );
}

function Header({ task, onClose }) {
  return (
    <div className="modal-header">
      <div>
        <div className="flex items-center gap-3">
          <span className="modal-header-title">视频复核工作台</span>
          <StatusTag status={task.status} />
        </div>
        <div className="text-sm text-tertiary">
          {task.taskNo} · {task.warehouseName} · {task.operatorName || '-'}
        </div>
      </div>
      <button className="modal-close-btn" onClick={onClose}>✕</button>
    </div>
  );
}

function VideoPanel({ task }) {
  return (
    <div>
      <div className="video-stage">
        <div className="video-stage-icon">🎬</div>
        <div className="video-stage-hint">视频复核播放器（Demo 模拟）</div>
        <div className="flex gap-2">
          {['1.0x', '1.5x', '逐帧', '截屏'].map(label => (
            <button key={label} className="btn btn-sm btn-ghost video-btn">{label}</button>
          ))}
        </div>
        <div className="video-watermark">
          <div>{task.warehouseName}</div>
          <div>{task.operatorName || '待盘点'}</div>
          <div>{task.submitTime ? new Date(task.submitTime).toLocaleString('zh-CN') : '-'}</div>
          <div>GPS: 39.92°N, 116.46°E ✓</div>
          <div>防伪码: {task.watermarkCode}</div>
        </div>
      </div>
      <div className="mt-4">
        <div className="text-sm font-medium mb-2">水印校验</div>
        <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
          <span className="tag tag-green">✓ GPS 定位合规</span>
          <span className="tag tag-green">✓ 拍摄时间吻合</span>
          <span className="tag tag-green">✓ 视频时长 12s</span>
          <span className="tag tag-green">✓ 防伪码校验通过</span>
        </div>
      </div>
    </div>
  );
}

function ReconcilePanel({ diffItems, totalDiffAmt }) {
  return (
    <div>
      <div className="text-sm font-medium mb-2">差异 SKU 对账明细</div>
      {diffItems.length === 0 ? (
        <div className="tag tag-green reconcile-ok">全部 SKU 账实相符，无差异</div>
      ) : (
        <div className="reconcile-list">
          {diffItems.map(item => (
            <ReconcileCard key={item.skuId} item={item} />
          ))}
        </div>
      )}
      <div className="reconcile-total">
        <div className="text-xs text-tertiary mb-1">差异金额合计</div>
        <div className="reconcile-total-value">¥{totalDiffAmt}</div>
      </div>
    </div>
  );
}

function ReconcileCard({ item }) {
  return (
    <div className="reconcile-card">
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-sm">{item.skuName}</span>
        <span className={`tag tag-${item.tag.color}`}>{item.tag.text}</span>
      </div>
      <div className="reconcile-grid">
        <div>快照库存 (T₀): <strong>{item.t0SnapshotStock} {item.unit}</strong></div>
        <div>流水冲销 (Δ): <strong>{item.windowFlowDelta > 0 ? `+${item.windowFlowDelta}` : item.windowFlowDelta}</strong></div>
        <div>基准库存 (S_adj): <strong>{item.adjBaseStock} {item.unit}</strong></div>
        <div>实盘数 (Q): <strong>{item.actualTotalQty} {item.unit}</strong></div>
      </div>
      <div className="reconcile-diff">
        差异: {item.diffQty} {item.unit} (¥{item.diffAmount})
      </div>
      {item.pendingPickingQty > 0 && (
        <div className="tag tag-amber mt-1">分拣中未过账 {item.pendingPickingQty} {item.unit}，请甄别</div>
      )}
    </div>
  );
}

function Footer({ task, canReject, onClose, onApprove, onReject }) {
  return (
    <div className="modal-footer">
      {task.status === 'submitted' && (
        <>
          <button className="btn btn-warning" onClick={onReject} disabled={!canReject}>
            ↩️ 驳回并要求重新拍摄 ({canReject ? '限1次' : '已达上限'})
          </button>
          <button className="btn btn-success" onClick={onApprove}>
            ✅ 审核通过并调用 SAP 过账
          </button>
        </>
      )}
      <button className="btn btn-ghost" onClick={onClose}>关闭</button>
    </div>
  );
}
