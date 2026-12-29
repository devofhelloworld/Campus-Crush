interface Props {
  viewOnce: boolean;
  onChange: (value: boolean) => void;
}

export function MessageLifetime({ viewOnce, onChange }: Props) {
  return (
    <select
      aria-label="Message lifetime"
      className="shrink-0 rounded-md border border-line bg-white px-1.5 py-1 text-base text-ink md:text-xs"
      value={viewOnce ? 'once' : 'day'}
      onChange={(event) => onChange(event.target.value === 'once')}
    >
      <option value="day">24h</option>
      <option value="once">Once</option>
    </select>
  );
}
