type Props = {
  value: string;
  onChange: (value: string) => void;
};

function AgentDropdown({ value, onChange }: Props) {
  return (
    <div className="agent-dropdown">
      <select
        value={value}
        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
          onChange(e.target.value)
        }
      >
        <option value="designer">Designer</option>
        <option value="deleter">Deleter</option>
        <option value="metadata">Metadata Writer</option>
        <option value="docs">Docs Manager</option>
        <option value="gitlab">Gitlab Manager</option>
        <option value="review">Reviewer</option>
        <option value="destroyer">Destroyer</option>
        <option value="context">Context</option>
        <option value="didacticsMeta">DidacticsMeta</option>
        <option value="substanceMeta">SubstanceMeta</option>
        <option value="pedagogyMeta">PedagogyMeta</option>
        <option value="didacticsDocs">DidacticsDocs</option>
        <option value="substanceDocs">SubstanceDocs</option>
        <option value="pedagogyDocs">PedagogyDocs</option>
      </select>
    </div>
  );
}

export default AgentDropdown;
