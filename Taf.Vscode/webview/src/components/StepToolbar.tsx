interface Props {
  selectedId: string | null;
  onSimulateRun: () => void;
  onInsert: () => void;
  onInsertIf: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleSkip: () => void;
}

export function StepToolbar({
  selectedId,
  onSimulateRun,
  onInsert,
  onInsertIf,
  onDelete,
  onMoveUp,
  onMoveDown,
  onToggleSkip,
}: Props) {
  const disabled = !selectedId;
  return (
    <div className="toolbar">
      <button type="button" onClick={onInsert} title="插入关键字步骤">
        + Step
      </button>
      <button type="button" onClick={onInsertIf} title="插入 If 块">
        + If
      </button>
      <button type="button" disabled={disabled} onClick={onDelete}>
        Delete
      </button>
      <button type="button" disabled={disabled} onClick={onMoveUp}>
        ↑
      </button>
      <button type="button" disabled={disabled} onClick={onMoveDown}>
        ↓
      </button>
      <button type="button" disabled={disabled} onClick={onToggleSkip}>
        Skip
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="primary" onClick={onSimulateRun}>
        ▶ Simulate Run
      </button>
    </div>
  );
}
