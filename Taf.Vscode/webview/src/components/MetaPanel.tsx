import type { RequirementRef, TestCaseIr } from '../models/sequence';
import type { MetaField } from '../models/sequence';

interface Props {
  doc: TestCaseIr;
  selectedField: MetaField | null;
  onSelectField: (field: MetaField) => void;
}

export function MetaPanel({ doc, selectedField, onSelectField }: Props) {
  const requirements = (doc.metadata?.requirements as RequirementRef[] | undefined) ?? [];

  return (
    <div className="meta-panel">
      <table className="meta-table">
        <thead>
          <tr>
            <th className="col-meta-field">Field</th>
            <th className="col-meta-value">Value</th>
          </tr>
        </thead>
        <tbody>
          <tr
            className={selectedField === 'documentation' ? 'selected' : ''}
            onClick={() => onSelectField('documentation')}
          >
            <td className="col-meta-field">Description</td>
            <td className="col-meta-value">{doc.documentation || '—'}</td>
          </tr>
          <tr
            className={selectedField === 'tags' ? 'selected' : ''}
            onClick={() => onSelectField('tags')}
          >
            <td className="col-meta-field">Tags</td>
            <td className="col-meta-value">
              {doc.tags?.length ? doc.tags.join(', ') : '—'}
            </td>
          </tr>
          <tr
            className={selectedField === 'requirements' ? 'selected' : ''}
            onClick={() => onSelectField('requirements')}
          >
            <td className="col-meta-field">Requirements</td>
            <td className="col-meta-value">
              {requirements.length
                ? requirements.map((r) => `${r.id}: ${r.title}`).join('; ')
                : '—'}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="meta-hint">在底部 Step Properties 面板中编辑选中字段</p>
    </div>
  );
}
