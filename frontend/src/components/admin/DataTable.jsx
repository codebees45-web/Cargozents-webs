/**
 * Admin list: a table from 768px up, cards below it. The column marked
 * `primary` is the card title and, when `onRowClick` is set, a button that
 * opens the row, so every row works with a keyboard.
 *
 * columns: [{ key, label, render(row), primary?, hideOnCard?, className? }]
 */
export default function DataTable({ columns, rows, onRowClick, caption, rowKey = (r) => r._id }) {
  const primary = columns.find((c) => c.primary) || columns[0];
  const rest = columns.filter((c) => c !== primary);

  const openFromRow = (e, row) => {
    if (!onRowClick || e.target.closest('button, a, input, select, textarea, label')) return;
    onRowClick(row);
  };

  const title = (row) =>
    onRowClick ? (
      <button
        type="button"
        onClick={() => onRowClick(row)}
        className="min-h-[44px] text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {primary.render ? primary.render(row) : row[primary.key]}
      </button>
    ) : (
      <span className="font-semibold text-primary">{primary.render ? primary.render(row) : row[primary.key]}</span>
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-primary/10 bg-background">
      <ul className="divide-y divide-primary/10 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="p-4" onClick={(e) => openFromRow(e, row)}>
            {title(row)}
            <dl className="mt-2 space-y-2">
              {rest
                .filter((c) => !c.hideOnCard)
                .map((c) => (
                  <div key={c.key} className="flex items-start justify-between gap-3">
                    {c.label ? <dt className="shrink-0 text-sm text-muted">{c.label}</dt> : <dt className="sr-only">{c.key}</dt>}
                    <dd className={`min-w-0 text-sm text-primary ${c.label ? 'text-right' : 'w-full'}`}>{c.render ? c.render(row) : row[c.key]}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b border-primary/10 bg-secondary">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={`px-4 py-3 text-sm font-semibold text-primary ${c.className || ''}`}>
                  {c.label ? c.label : <span className="sr-only">{c.key}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-primary/10">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={(e) => openFromRow(e, row)}
                className={onRowClick ? 'cursor-pointer transition hover:bg-secondary' : ''}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 align-top text-sm text-primary ${c.className || ''}`}>
                    {c === primary ? title(row) : c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
