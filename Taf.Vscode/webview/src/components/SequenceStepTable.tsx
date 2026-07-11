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
import type { SequenceStepRow, StepColumnField, StepSection } from '../models/sequence';
import { iconForStep } from '../models/sequence';

interface Props {
  rows: SequenceStepRow[];
  selectedIds: string[];
  selectedField: StepColumnField | null;
  onSelect: (
    stepId: string,
    field: StepColumnField,
    section: StepSection,
    additive: boolean,
    range: boolean
  ) => void;
  onToggleExpand: (stepId: string) => void;
  onToggleSectionCollapse: (section: 'setup' | 'teardown') => void;
  onReorder: (stepId: string, targetStepId: string, position: 'before' | 'after') => void;
  onToggleBreakpoint: (stepId: string) => void;
}

type DropIndicator = { rowId: string; position: 'before' | 'after'; label: string } | null;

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

function dropLabel(position: 'before' | 'after', row: SequenceStepRow): string {
  if (row.isSectionHeader) {
    return position === 'after' ? `插入到「${row.name}」之后` : `插入到「${row.name}」之前`;
  }
  return position === 'before' ? `插入到第 ${row.stepNumber} 步之前` : `插入到第 ${row.stepNumber} 步之后`;
}

function DropSlot({ label }: { label: string }) {
  return (
    <tr className="drop-slot-row" aria-hidden>
      <td colSpan={6}>
        <div className="drop-slot" role="presentation">
          <div className="drop-slot-marker" aria-hidden />
          <span className="drop-slot-label">{label}</span>
        </div>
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

function fieldFromTarget(target: EventTarget | null): StepColumnField {
  if (!(target instanceof HTMLElement)) {
    return 'name';
  }
  const cell = target.closest('td');
  if (cell?.classList.contains('col-settings')) {
    return 'settings';
  }
  if (cell?.classList.contains('col-description')) {
    return 'description';
  }
  return 'name';
}

function cellClass(
  row: SequenceStepRow,
  field: StepColumnField,
  selectedIds: string[],
  selectedField: StepColumnField | null,
  isPrimary: boolean
): string {
  const base = `col-${field}`;
  const selected = selectedIds.includes(row.id);
  if (!selected) {
    return base;
  }
  if (isPrimary && selectedField === field) {
    return `${base} cell-selected cell-focus`;
  }
  return `${base} cell-in-selection`;
}

function SectionHeaderRow({
  row,
  dropIndicator,
  onToggleSectionCollapse,
}: {
  row: SequenceStepRow;
  dropIndicator: DropIndicator;
  onToggleSectionCollapse: (section: 'setup' | 'teardown') => void;
}) {
  const { setNodeRef } = useDroppable({ id: row.id });
  const canCollapse = row.isCollapsible && (row.section === 'setup' || row.section === 'teardown');

  return (
    <>
      {dropIndicator?.rowId === row.id && dropIndicator.position === 'before' && (
        <DropSlot label={dropIndicator.label} />
      )}
      <tr ref={setNodeRef} data-row-id={row.id} className={`section-header-row section-${row.section}`}>
        <td colSpan={6}>
          <div className="section-header-inner">
            {canCollapse ? (
              <button
                type="button"
                className="section-expand-btn"
                title={row.expanded ? '折叠' : '展开'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSectionCollapse(row.section as 'setup' | 'teardown');
                }}
              >
                {row.expanded ? '▼' : '▶'}
              </button>
            ) : (
              <span className="section-expand-placeholder" />
            )}
            <span className="section-header-title">{row.name}</span>
            {row.descriptionText && (
              <span className="section-header-hint">{row.descriptionText}</span>
            )}
          </div>
        </td>
      </tr>
      {dropIndicator?.rowId === row.id && dropIndicator.position === 'after' && (
        <DropSlot label={dropIndicator.label} />
      )}
    </>
  );
}

function SequenceRow({
  row,
  selectedIds,
  selectedField,
  primarySelectedId,
  onSelect,
  onToggleExpand,
  isDragging,
  onToggleBreakpoint,
}: {
  row: SequenceStepRow;
  selectedIds: string[];
  selectedField: StepColumnField | null;
  primarySelectedId: string | null;
  onSelect: Props['onSelect'];
  onToggleExpand: (stepId: string) => void;
  isDragging?: boolean;
  onToggleBreakpoint: (stepId: string) => void;
}) {
  const { setNodeRef: setDropRef } = useDroppable({
    id: row.id,
    disabled: row.isEndMarker || isDragging,
  });
  const draggable = useDraggable({
    id: row.id,
    disabled: row.isEndMarker || row.isSectionHeader,
  });

  const setRef = (el: HTMLTableRowElement | null) => {
    setDropRef(el);
    draggable.setNodeRef(el);
  };

  const style = draggable.transform
    ? { transform: `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)` }
    : undefined;

  const rowSelected = selectedIds.includes(row.id);
  const isPrimary = primarySelectedId === row.id;

  const handleRowClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
    if (row.isEndMarker) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('button')) {
      return;
    }
    const field = fieldFromTarget(e.target);
    onSelect(row.id, field, row.section, e.ctrlKey || e.metaKey, e.shiftKey);
  };

  return (
    <tr
      ref={setRef}
      style={style}
      data-row-id={row.id}
      data-selected={rowSelected ? 'true' : 'false'}
      data-primary={isPrimary ? 'true' : 'false'}
      onClick={handleRowClick}
      className={[
        row.isEndMarker ? 'end-marker-row' : 'step-row',
        rowSelected ? 'row-active' : '',
        isPrimary ? 'row-primary' : rowSelected ? 'row-secondary' : '',
        statusClass(row.status),
        row.isBlock ? 'block-row' : '',
        isDragging || draggable.isDragging ? 'dragging' : '',
        `section-${row.section}`,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <td className="col-bp">
        {!row.isEndMarker && (
          <button
            type="button"
            className={`bp-btn${row.hasBreakpoint ? ' active' : ''}`}
            title="断点"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBreakpoint(row.id);
            }}
          >
            {row.hasBreakpoint ? '●' : '○'}
          </button>
        )}
      </td>
      <td className={['col-num', rowSelected ? 'num-selected' : ''].filter(Boolean).join(' ')}>
        {row.isEndMarker ? '' : row.stepNumber}
      </td>
      <td className="col-icon">
        {!row.isEndMarker && (
          <span
            className="drag-handle"
            {...draggable.listeners}
            {...draggable.attributes}
            title="拖拽排序"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(row.id, 'name', row.section, e.ctrlKey || e.metaKey, e.shiftKey);
            }}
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
        className={cellClass(row, 'name', selectedIds, selectedField, isPrimary)}
        style={{ paddingLeft: `${indentPx(row.indentLevel)}px` }}
      >
        {row.name}
      </td>
      <td className={cellClass(row, 'settings', selectedIds, selectedField, isPrimary)}>
        {row.settings || '—'}
      </td>
      <td className={cellClass(row, 'description', selectedIds, selectedField, isPrimary)}>
        {row.descriptionText || '—'}
      </td>
    </tr>
  );
}

export function SequenceStepTable({
  rows,
  selectedIds,
  selectedField,
  onSelect,
  onToggleExpand,
  onToggleSectionCollapse,
  onReorder,
  onToggleBreakpoint,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator>(null);
  const dropIndicatorRef = useRef<DropIndicator>(null);
  const primarySelectedId = selectedIds[0] ?? null;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const activeRow = rows.find((r) => r.id === activeId) ?? null;

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  }, []);

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { over } = event;
      if (!over || over.id === event.active.id) {
        setDropIndicator(null);
        dropIndicatorRef.current = null;
        return;
      }
      const overRow = rows.find((r) => r.id === String(over.id));
      if (!overRow) {
        return;
      }
      const position = computeDropPosition(event);
      const indicator = {
        rowId: String(over.id),
        position,
        label: dropLabel(position, overRow),
      };
      dropIndicatorRef.current = indicator;
      setDropIndicator(indicator);
    },
    [rows]
  );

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
    <div className={`table-wrap${activeId ? ' is-dragging' : ''}`}>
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
              <th className="col-bp">BP</th>
              <th className="col-num">#</th>
              <th className="col-icon"> </th>
              <th className="col-name">Name</th>
              <th className="col-settings">Settings</th>
              <th className="col-description">Description</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) =>
              row.isSectionHeader ? (
                <SectionHeaderRow
                  key={row.rowKey}
                  row={row}
                  dropIndicator={dropIndicator}
                  onToggleSectionCollapse={onToggleSectionCollapse}
                />
              ) : (
                <Fragment key={row.rowKey}>
                  {dropIndicator?.rowId === row.id && dropIndicator.position === 'before' && (
                    <DropSlot label={dropIndicator.label} />
                  )}
                  <SequenceRow
                    row={row}
                    selectedIds={selectedIds}
                    selectedField={selectedField}
                    primarySelectedId={primarySelectedId}
                    onSelect={onSelect}
                    onToggleExpand={onToggleExpand}
                    isDragging={activeId === row.id}
                    onToggleBreakpoint={onToggleBreakpoint}
                  />
                  {dropIndicator?.rowId === row.id && dropIndicator.position === 'after' && (
                    <DropSlot label={dropIndicator.label} />
                  )}
                </Fragment>
              )
            )}
          </tbody>
        </table>
        <DragOverlay dropAnimation={null}>
          {activeRow && !activeRow.isEndMarker && !activeRow.isSectionHeader ? (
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
