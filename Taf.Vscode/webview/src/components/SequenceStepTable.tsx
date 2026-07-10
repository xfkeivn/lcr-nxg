import { Fragment, useCallback, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { SequenceStepRow, StepColumnField } from '../models/sequence';
import { iconForStep } from '../models/sequence';

interface Props {
  rows: SequenceStepRow[];
  selectedId: string | null;
  selectedField: StepColumnField | null;
  onSelect: (stepId: string, field: StepColumnField) => void;
  onToggleExpand: (stepId: string) => void;
  onReorder: (stepId: string, targetStepId: string, position: 'before' | 'after') => void;
}

type DropIndicator = { rowId: string; position: 'before' | 'after' } | null;

function statusClass(status: SequenceStepRow['status']): string {
  switch (status) {
    case 'Skip':
      return 'status-skip';
    case 'Pass':
      return 'status-pass';
    case 'Fail':
      return 'status-fail';
    case 'Running':
      return 'status-running';
    default:
      return '';
  }
}

function indentPx(level: number): number {
  return 12 + level * 24;
}

function DropLine() {
  return (
    <tr className="drop-indicator-row" aria-hidden>
      <td colSpan={6}>
        <div className="drop-line" />
      </td>
    </tr>
  );
}

function computeDropPosition(event: DragOverEvent): 'before' | 'after' {
  const { over, active } = event;
  if (!over || !active.rect.current.translated) {
    return 'after';
  }
  const overMid = over.rect.top + over.rect.height / 2;
  const activeMid = active.rect.current.translated.top + active.rect.current.translated.height / 2;
  return activeMid < overMid ? 'before' : 'after';
}

function cellClass(
  row: SequenceStepRow,
  field: StepColumnField,
  selectedId: string | null,
  selectedField: StepColumnField | null
): string {
  const base = `col-${field}`;
  if (selectedId === row.id && selectedField === field) {
    return `${base} cell-selected`;
  }
  return base;
}

function SequenceRow({
  row,
  selectedId,
  selectedField,
  onSelect,
  onToggleExpand,
  isDragging,
}: {
  row: SequenceStepRow;
  selectedId: string | null;
  selectedField: StepColumnField | null;
  onSelect: (stepId: string, field: StepColumnField) => void;
  onToggleExpand: (stepId: string) => void;
  isDragging?: boolean;
}) {
  const { setNodeRef: setDropRef } = useDroppable({
    id: row.id,
    disabled: row.isEndMarker || isDragging,
  });
  const draggable = useDraggable({
    id: row.id,
    disabled: row.isEndMarker,
  });

  const setRef = (el: HTMLTableRowElement | null) => {
    setDropRef(el);
    draggable.setNodeRef(el);
  };

  const style = draggable.transform
    ? { transform: `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)` }
    : undefined;

  const rowSelected = selectedId === row.id;

  return (
    <tr
      ref={setRef}
      style={style}
      data-row-id={row.id}
      className={[
        row.isEndMarker ? 'end-marker-row' : '',
        rowSelected ? 'row-active' : '',
        statusClass(row.status),
        row.isBlock ? 'block-row' : '',
        isDragging || draggable.isDragging ? 'dragging' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <td className="col-num">{row.isEndMarker ? '' : row.stepNumber}</td>
      <td className="col-icon">
        {!row.isEndMarker && (
          <span
            className="drag-handle"
            {...draggable.listeners}
            {...draggable.attributes}
            title="拖拽排序"
          >
            ⠿
          </span>
        )}
        {row.isCollapsible ? (
          <button
            type="button"
            className="expand-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(row.id);
            }}
          >
            {row.expanded ? '▼' : '▶'}
          </button>
        ) : (
          <span className={['step-icon', row.isEndMarker ? 'end-icon' : ''].filter(Boolean).join(' ')}>
            {iconForStep(row.nodeType, row.library, row.isEndMarker)}
          </span>
        )}
      </td>
      <td
        className={cellClass(row, 'name', selectedId, selectedField)}
        style={{ paddingLeft: `${indentPx(row.indentLevel)}px` }}
        onClick={() => !row.isEndMarker && onSelect(row.id, 'name')}
      >
        {row.name}
      </td>
      <td
        className={cellClass(row, 'settings', selectedId, selectedField)}
        onClick={() => !row.isEndMarker && onSelect(row.id, 'settings')}
      >
        {row.settings || '—'}
      </td>
      <td
        className={cellClass(row, 'description', selectedId, selectedField)}
        onClick={() => !row.isEndMarker && onSelect(row.id, 'description')}
      >
        {row.descriptionText || '—'}
      </td>
    </tr>
  );
}

export function SequenceStepTable({
  rows,
  selectedId,
  selectedField,
  onSelect,
  onToggleExpand,
  onReorder,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator>(null);
  const dropIndicatorRef = useRef<DropIndicator>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const activeRow = rows.find((r) => r.id === activeId) ?? null;

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { over } = event;
    if (!over || over.id === event.active.id) {
      setDropIndicator(null);
      dropIndicatorRef.current = null;
      return;
    }
    const indicator = {
      rowId: String(over.id),
      position: computeDropPosition(event),
    };
    dropIndicatorRef.current = indicator;
    setDropIndicator(indicator);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      const indicator = dropIndicatorRef.current;
      setActiveId(null);
      setDropIndicator(null);
      dropIndicatorRef.current = null;
      if (!over || active.id === over.id) {
        return;
      }
      const position = indicator?.rowId === String(over.id) ? indicator.position : 'after';
      onReorder(String(active.id), String(over.id), position);
    },
    [onReorder]
  );

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
    setDropIndicator(null);
    dropIndicatorRef.current = null;
  }, []);

  return (
    <div className="table-wrap">
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <table className="step-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th className="col-icon"> </th>
              <th className="col-name">Name</th>
              <th className="col-settings">Settings</th>
              <th className="col-description">Description</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Fragment key={row.rowKey}>
                {dropIndicator?.rowId === row.id && dropIndicator.position === 'before' && <DropLine />}
                <SequenceRow
                  row={row}
                  selectedId={selectedId}
                  selectedField={selectedField}
                  onSelect={onSelect}
                  onToggleExpand={onToggleExpand}
                  isDragging={activeId === row.id}
                />
                {dropIndicator?.rowId === row.id && dropIndicator.position === 'after' && <DropLine />}
              </Fragment>
            ))}
          </tbody>
        </table>
        <DragOverlay dropAnimation={null}>
          {activeRow && !activeRow.isEndMarker ? (
            <table className="step-table drag-overlay-table">
              <tbody>
                <tr className="drag-overlay-row">
                  <td className="col-num">{activeRow.stepNumber}</td>
                  <td className="col-icon">
                    <span className="step-icon">{iconForStep(activeRow.nodeType, activeRow.library)}</span>
                  </td>
                  <td className="col-name">{activeRow.name}</td>
                  <td className="col-settings">{activeRow.settings}</td>
                  <td className="col-description">{activeRow.descriptionText}</td>
                </tr>
              </tbody>
            </table>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
