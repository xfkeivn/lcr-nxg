import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { SequenceStepRow } from '../models/sequence';
import { iconForStep } from '../models/sequence';

interface Props {
  rows: SequenceStepRow[];
  selectedId: string | null;
  onSelect: (stepId: string) => void;
  onToggleExpand: (stepId: string) => void;
  onReorder: (stepId: string, targetStepId: string) => void;
}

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

function SortableRow({
  row,
  selectedId,
  onSelect,
  onToggleExpand,
}: {
  row: SequenceStepRow;
  selectedId: string | null;
  onSelect: (stepId: string) => void;
  onToggleExpand: (stepId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={[
        selectedId === row.id ? 'selected' : '',
        statusClass(row.status),
        row.isBlock ? 'block-row' : '',
        isDragging ? 'dragging' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={() => onSelect(row.id)}
    >
      <td className="col-num">{row.stepNumber}</td>
      <td className="col-icon">
        <span className="drag-handle" {...attributes} {...listeners} title="拖拽排序">
          ⠿
        </span>
        {row.hasChildren ? (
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
          <span className="step-icon">{iconForStep(row.nodeType, row.library)}</span>
        )}
      </td>
      <td className="col-desc" style={{ paddingLeft: `${8 + row.indentLevel * 20}px` }}>
        {row.description}
      </td>
      <td className="col-lib">{row.library}</td>
      <td className="col-status">{row.status}</td>
    </tr>
  );
}

export function SequenceStepTable({ rows, selectedId, onSelect, onToggleExpand, onReorder }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const from = rows.find((r) => r.id === active.id);
    const to = rows.find((r) => r.id === over.id);
    if (!from || !to || from.parentId !== to.parentId) {
      return;
    }
    onReorder(String(active.id), String(over.id));
  };

  return (
    <div className="table-wrap">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <table className="step-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th className="col-icon"> </th>
              <th className="col-desc">Description</th>
              <th className="col-lib">Module</th>
              <th className="col-status">Status</th>
            </tr>
          </thead>
          <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <tbody>
              {rows.map((row) => (
                <SortableRow
                  key={row.id}
                  row={row}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  onToggleExpand={onToggleExpand}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    </div>
  );
}
