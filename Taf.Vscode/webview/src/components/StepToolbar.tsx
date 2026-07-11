interface Props {
  selectedCount: number;
  clipboardCount: number;
  onRun: () => void;
  onDebug: () => void;
  onInsert: () => void;
  onInsertIf: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleSkip: () => void;
  onToggleBreakpoint: () => void;
  onStepOver: () => void;
  onContinue: () => void;
}

export function StepToolbar({
  selectedCount,
  clipboardCount,
  onRun,
  onDebug,
  onInsert,
  onInsertIf,
  onCopy,
  onCut,
  onPaste,
  onDelete,
  onMoveUp,
  onMoveDown,
  onToggleSkip,
  onToggleBreakpoint,
  onStepOver,
  onContinue,
}: Props) {
  const disabled = selectedCount === 0;
  return (
    <div className="toolbar">
      <button type="button" onClick={onInsert} title="插入关键字步骤">
        + Step
      </button>
      <button type="button" onClick={onInsertIf} title="插入 If 块">
        + If
      </button>
      <button type="button" disabled={disabled} onClick={onCopy} title="复制 (Ctrl+C)">
        Copy
      </button>
      <button type="button" disabled={disabled} onClick={onCut} title="剪切 (Ctrl+X)">
        Cut
      </button>
      <button type="button" disabled={clipboardCount === 0} onClick={onPaste} title="粘贴 (Ctrl+V)">
        Paste{clipboardCount > 0 ? ` (${clipboardCount})` : ''}
      </button>
      <button type="button" disabled={disabled} onClick={onDelete} title="删除 (Delete)">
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
      <button type="button" disabled={disabled} onClick={onToggleBreakpoint} title="切换断点">
        ● BP
      </button>
      <span className="toolbar-sep" />
      <button type="button" className="primary" onClick={onRun} title="运行（无断点）">
        ▶ Run
      </button>
      <button type="button" onClick={onDebug} title="调试">
        🐛 Debug
      </button>
      <button type="button" onClick={onContinue} title="继续">
        ⏵ Continue
      </button>
      <button type="button" onClick={onStepOver} title="单步跳过">
        ⏭ Step
      </button>
    </div>
  );
}
