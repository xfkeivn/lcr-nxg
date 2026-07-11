import { useCallback, useEffect, useMemo, useState } from 'react';
import { onMessage, postMessage, getState, setState } from './bridge/vscode';
import type { TestCaseIr, StepStatus, StepColumnField, MetaField, StepSection } from './models/sequence';
import { flattenUnifiedIrToRows, toggleStepExpandedInIr, toggleSectionCollapsedInIr, collectAllStepIds } from './models/sequence';
import { SequenceStepTable } from './components/SequenceStepTable';
import { MetaPanel } from './components/MetaPanel';
import { StepToolbar } from './components/StepToolbar';

type ViewMode = 'sequence' | 'meta';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export default function App() {
  const [doc, setDoc] = useState<TestCaseIr | null>(null);
  const [view, setView] = useState<ViewMode>(getState()?.activeSection === 'meta' ? 'meta' : 'sequence');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    getState()?.selectedStepId ? [getState()!.selectedStepId!] : []
  );
  const [selectedField, setSelectedField] = useState<StepColumnField | null>(
    getState()?.selectedField ?? null
  );
  const [selectedMetaField, setSelectedMetaField] = useState<MetaField | null>(
    getState()?.selectedMetaField ?? null
  );
  const [selectedSection, setSelectedSection] = useState<StepSection>(
    getState()?.activeSection && getState()?.activeSection !== 'meta'
      ? (getState()!.activeSection as StepSection)
      : 'steps'
  );
  const [execStatus, setExecStatus] = useState<Record<string, StepStatus>>({});
  const [clipboardCount, setClipboardCount] = useState(0);
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);

  useEffect(() => {
    postMessage({ type: 'ready' });
    return onMessage((event) => {
      const msg = event.data;
      switch (msg.type) {
        case 'load': {
          const validIds = collectAllStepIds(msg.document);
          setDoc(msg.document);
          setSelectedIds((prev) => {
            const kept = prev.filter((id) => validIds.has(id));
            if (kept.length) {
              return kept;
            }
            const restore = msg.selectedStepId ?? getState()?.selectedStepId;
            if (restore && validIds.has(restore)) {
              return [restore];
            }
            return [];
          });
          break;
        }
        case 'stepSelected':
          if (msg.field) {
            setSelectedField(msg.field);
          }
          setSelectedMetaField(null);
          break;
        case 'execState':
          setExecStatus((prev) => ({ ...prev, [msg.stepId]: msg.status }));
          break;
        case 'execClear':
          setExecStatus({});
          break;
        case 'execHighlight':
          setSelectedIds([msg.stepId]);
          setSelectedField('name');
          break;
        case 'clipboardReady':
          setClipboardCount(msg.count ?? 0);
          break;
      }
    });
  }, []);

  const rows = useMemo(
    () => (doc ? flattenUnifiedIrToRows(doc, execStatus) : []),
    [doc, execStatus]
  );

  const primarySelectedId = selectedIds[0] ?? null;

  const persistSelection = useCallback(
    (ids: string[], field: StepColumnField | null, section: StepSection) => {
      setState({
        selectedStepId: ids[0],
        selectedField: field ?? undefined,
        activeSection: section,
        selectedMetaField: undefined,
      });
    },
    []
  );

  const handleSelect = useCallback(
    (stepId: string, field: StepColumnField, section: StepSection, additive: boolean, range: boolean) => {
      const stepRows = rows.filter((r) => !r.isSectionHeader && !r.isEndMarker);
      let nextIds: string[];

      if (range && lastClickedId) {
        const a = stepRows.findIndex((r) => r.id === lastClickedId);
        const b = stepRows.findIndex((r) => r.id === stepId);
        if (a >= 0 && b >= 0) {
          const [from, to] = a < b ? [a, b] : [b, a];
          nextIds = stepRows.slice(from, to + 1).map((r) => r.id);
        } else {
          nextIds = [stepId];
        }
      } else if (additive) {
        nextIds = selectedIds.includes(stepId)
          ? selectedIds.filter((id) => id !== stepId)
          : [...selectedIds, stepId];
      } else {
        nextIds = [stepId];
      }

      setSelectedIds(nextIds);
      setSelectedField(field);
      setSelectedSection(section);
      setSelectedMetaField(null);
      setLastClickedId(stepId);
      persistSelection(nextIds, field, section);
      postMessage({ type: 'selectStep', stepId, field, section });
    },
    [lastClickedId, persistSelection, rows, selectedIds]
  );

  const handleSelectMeta = useCallback((field: MetaField) => {
    setSelectedIds([]);
    setSelectedField(null);
    setSelectedMetaField(field);
    setView('meta');
    setState({
      selectedStepId: undefined,
      selectedField: undefined,
      selectedMetaField: field,
      activeSection: 'meta',
    });
    postMessage({ type: 'selectMeta', field, section: 'meta' });
  }, []);

  const handleToggleExpand = useCallback((stepId: string) => {
    setDoc((prev) => {
      if (!prev) {
        return prev;
      }
      const next = structuredClone(prev) as TestCaseIr;
      toggleStepExpandedInIr(next, stepId);
      return next;
    });
    postMessage({ type: 'toggleExpand', stepId, section: selectedSection });
  }, [selectedSection]);

  const handleToggleSectionCollapse = useCallback((section: 'setup' | 'teardown') => {
    setDoc((prev) => {
      if (!prev) {
        return prev;
      }
      const next = structuredClone(prev) as TestCaseIr;
      toggleSectionCollapsedInIr(next, section);
      return next;
    });
    postMessage({ type: 'toggleSectionCollapse', section });
  }, []);

  const postWithSection = useCallback(
    (payload: Record<string, unknown>) => {
      postMessage({ ...payload, section: selectedSection });
    },
    [selectedSection]
  );

  const copySteps = useCallback(() => {
    if (!selectedIds.length) {
      return;
    }
    postMessage({ type: 'copySteps', stepIds: selectedIds });
  }, [selectedIds]);

  const cutSteps = useCallback(() => {
    if (!selectedIds.length) {
      return;
    }
    postMessage({ type: 'cutSteps', stepIds: selectedIds });
    setSelectedIds([]);
  }, [selectedIds]);

  const pasteSteps = useCallback(() => {
    postMessage({
      type: 'pasteSteps',
      afterId: primarySelectedId,
      section: selectedSection,
    });
  }, [primarySelectedId, selectedSection]);

  const deleteSteps = useCallback(() => {
    if (!selectedIds.length) {
      return;
    }
    postMessage({ type: 'deleteSteps', stepIds: selectedIds });
    setSelectedIds([]);
  }, [selectedIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        postMessage({ type: 'saveDocument' });
        return;
      }
      if (view !== 'sequence') {
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySteps();
      } else if (mod && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        cutSteps();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteSteps();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        deleteSteps();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        postMessage({ type: 'saveDocument' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [copySteps, cutSteps, deleteSteps, pasteSteps, view]);

  if (!doc) {
    return <div className="loading">加载序列表…</div>;
  }

  const isMeta = view === 'meta';
  const stepRowCount = rows.filter((r) => !r.isSectionHeader && !r.isEndMarker).length;

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>{doc.name}</h1>
          <span className="subtitle">{doc.id} · IR {doc.irVersion}</span>
        </div>
        {!isMeta && (
          <StepToolbar
            selectedCount={selectedIds.length}
            clipboardCount={clipboardCount}
            onRun={() => postMessage({ type: 'runTestCase' })}
            onDebug={() => postMessage({ type: 'debugTestCase' })}
            onInsert={() =>
              postMessage({
                type: 'insertStep',
                afterId: primarySelectedId,
                nodeType: 'Keyword',
                section: selectedSection,
              })
            }
            onInsertIf={() =>
              postMessage({
                type: 'insertStep',
                afterId: primarySelectedId,
                nodeType: 'If',
                section: selectedSection,
              })
            }
            onCopy={copySteps}
            onCut={cutSteps}
            onPaste={pasteSteps}
            onDelete={deleteSteps}
            onMoveUp={() =>
              primarySelectedId &&
              postWithSection({ type: 'moveStep', stepId: primarySelectedId, direction: 'up' })
            }
            onMoveDown={() =>
              primarySelectedId &&
              postWithSection({ type: 'moveStep', stepId: primarySelectedId, direction: 'down' })
            }
            onToggleSkip={() =>
              primarySelectedId && postWithSection({ type: 'toggleSkip', stepId: primarySelectedId })
            }
            onToggleBreakpoint={() =>
              primarySelectedId && postWithSection({ type: 'toggleBreakpoint', stepId: primarySelectedId })
            }
            onContinue={() => postMessage({ type: 'debugContinue' })}
            onStepOver={() => postMessage({ type: 'debugStepOver' })}
          />
        )}
      </header>
      <nav className="section-tabs">
        <button
          type="button"
          className={view === 'sequence' ? 'active' : ''}
          onClick={() => {
            setView('sequence');
            setState({ activeSection: selectedSection });
          }}
        >
          Sequence
          <span className="tab-count">{stepRowCount}</span>
        </button>
        <button
          type="button"
          className={view === 'meta' ? 'active' : ''}
          onClick={() => {
            setView('meta');
            setSelectedMetaField('documentation');
            handleSelectMeta('documentation');
          }}
        >
          Meta
        </button>
      </nav>
      {isMeta ? (
        <MetaPanel doc={doc} selectedField={selectedMetaField} onSelectField={handleSelectMeta} />
      ) : (
        <SequenceStepTable
          rows={rows}
          selectedIds={selectedIds}
          selectedField={selectedField}
          onSelect={handleSelect}
          onToggleExpand={handleToggleExpand}
          onToggleSectionCollapse={handleToggleSectionCollapse}
          onReorder={(stepId, targetStepId, position) =>
            postMessage({ type: 'reorderStep', stepId, targetStepId, position })
          }
          onToggleBreakpoint={(stepId) =>
            postMessage({ type: 'toggleBreakpoint', stepId, section: selectedSection })
          }
        />
      )}
      <footer className="footer">
        {isMeta
          ? 'Meta · 用例元数据'
          : `Sequence · ${stepRowCount} 步 · 选中 ${selectedIds.length || '—'}${
              selectedField ? ` · ${selectedField}` : ''
            }${clipboardCount ? ` · 剪贴板 ${clipboardCount}` : ''}`}
      </footer>
    </div>
  );
}
