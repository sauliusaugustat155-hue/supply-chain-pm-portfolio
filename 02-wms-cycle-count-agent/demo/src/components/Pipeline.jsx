export function PipelineStep({ num, title, desc, color, done }) {
  return (
    <div
      className={`pipeline-step ${color} ${done ? 'done' : ''}`}
      style={done ? { background: `var(--color-bg-tag-${color})` } : undefined}
    >
      <div
        className="pipeline-step-num"
        style={{ color: done ? `var(--color-text-tag-${color})` : undefined }}
      >
        Step {num}
      </div>
      <div className="font-medium text-sm">{title}</div>
      <div className="text-xs text-tertiary">{desc}</div>
    </div>
  );
}
