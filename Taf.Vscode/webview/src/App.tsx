import { useCallback, useEffect, useMemo, useState } from 'react';
import { onMessage, postMessage, getState, setState } from './bridge/vscode';
import type { TestCaseIr, StepStatus } from './models/sequence';
import { flattenToRows, toggleStepExpandedInIr, type StepSection } from './models/sequence';
import { SequenceStepTable } from './components/SequenceStepTable';
import { StepToolbar } from './components/StepToolbar';

const SECTIONS: { id: StepSection; label: string }[] = [
  { id: 'setup', label: 'Setup' },
  { id: 'steps', label: 'Steps' },
  { id: 'teardown', label: 'Teardown' },
];

export default function App() {
  const [doc, setDoc] = useState<TestCaseIr | null>(null);
  const [section, setSection] = useState<StepSection>(getState()?.activeSection ?? 'steps');
  const [selectedId, setSelectedId] = useState<string | null>(getState()?.selectedStepId ?? null);
  const [execStatus, setExecStatus] = useState<Record<string, StepStatus>>({});

  useEffect(() => {
    postMessage({ type: 'ready' });
    return onMessage((event) => {
      const msg = event.data;
      switch (msg.type) {
        case 'load':
          setDoc(msg.document);
          break;
        case 'stepSelected':
          setSelectedId(msg.stepId);
          setState({ selectedStepId: msg.stepId, activeSection: section });
          break;
        case 'execState':
          setExecStatus((prev) => ({ ...prev, [msg.stepId]: msg.status }));
          break;
        case 'execClear':
          setExecStatus({});
          break;
      }
    });
  }, [section]);

  const sectionSteps = useMemo(() => {
    if (!doc) {
      return [];
    }
    switch (section) {
      case 'setup':
        return doc.setup ?? [];
      case 'teardown':
        return doc.teardown ?? [];
      default:
        return doc.steps;
    }
  }, [doc, section]);

  const rows = useMemo(() => flattenToRows(sectionSteps, execStatus), [sectionSteps, execStatus]);

  const handleSelect = useCallback((stepId: string) => {
    setSelectedId(stepId);
    setState({ selectedStepId: stepId, activeSection: section });
    postMessage({ type: 'selectStep', stepId });
  }, [section]);

  const handleToggleExpand = useCallback(
    (stepId: string) => {
      setDoc((prev) => {
        if (!prev) {
          return prev;
        }
        const next = structuredClone(prev) as TestCaseIr;
        toggleStepExpandedInIr(next, stepId, section);
        return next;
      });
      postMessage({ type: 'toggleExpand', stepId, section });
    },
    [section]
  );

  const withSection = useCallback(
    <T extends object>(payload: T): T & { section: StepSection } => ({ ...payload, section }),
    [section]
  );

  if (!doc) {
    return <div className="loading">加载序列表…</div>;
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>{doc.name}</h1>
          <span className="subtitle">{doc.id} · IR {doc.irVersion}</span>
        </div>
        <StepToolbar
          selectedId={selectedId}
          onSimulateRun={() => postMessage({ type: 'simulateRun' })}
          onInsert={() =>
            postMessage(withSection({ type: 'insertStep', afterId: selectedId, nodeType: 'Keyword' }))
          }
          onInsertIf={() =>
            postMessage(withSection({ type: 'insertStep', afterId: selectedId, nodeType: 'If' }))
          }
          onDelete={() => selectedId && postMessage(withSection({ type: 'deleteStep', stepId: selectedId }))}
          onMoveUp={() =>
            selectedId && postMessage(withSection({ type: 'moveStep', stepId: selectedId, direction: 'up' }))
          }
          onMoveDown={() =>
            selectedId && postMessage(withSection({ type: 'moveStep', stepId: selectedId, direction: 'down' }))
          }
          onToggleSkip={() => selectedId && postMessage(withSection({ type: 'toggleSkip', stepId: selectedId }))}
        />
      </header>
      <nav className="section-tabs">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={section === s.id ? 'active' : ''}
            onClick={() => {
              setSection(s.id);
              setSelectedId(null);
              setState({ activeSection: s.id, selectedStepId: undefined });
            }}
          >
            {s.label}
            <span className="tab-count">
              {s.id === 'setup'
                ? (doc.setup?.length ?? 0)
                : s.id === 'teardown'
                  ? (doc.teardown?.length ?? 0)
                  : doc.steps.length}
            </span>
          </button>
        ))}
      </nav>
      <SequenceStepTable
        rows={rows}
        selectedId={selectedId}
        onSelect={handleSelect}
        onToggleExpand={handleToggleExpand}
        onReorder={(stepId, targetStepId, position) =>
          postMessage(withSection({ type: 'reorderStep', stepId, targetStepId, position }))
        }
      />
      <footer className="footer">
        {SECTIONS.find((s) => s.id === section)?.label} · {rows.length} 步 · 选中 {selectedId ?? '—'}
      </footer>
    </div>
  );
}
