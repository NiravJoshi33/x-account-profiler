interface Props {
  content: string;
}

function renderTable(block: string): string {
  const rows = block
    .trim()
    .split('\n')
    .filter((r) => r.includes('|'));

  if (rows.length < 2) return block;

  const parseRow = (row: string) =>
    row
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);

  const headerCells = parseRow(rows[0]);

  // Find the separator row (contains dashes like |---|---|)
  const sepIndex = rows.findIndex((r) => /^\|?\s*[-:]+[-|\s:]*$/.test(r));
  if (sepIndex === -1) return block;

  const bodyRows = rows.slice(sepIndex + 1);

  let html = '<table class="dd-table"><thead><tr>';
  for (const cell of headerCells) {
    html += `<th>${cell}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (const row of bodyRows) {
    const cells = parseRow(row);
    html += '<tr>';
    for (const cell of cells) {
      html += `<td>${cell}</td>`;
    }
    html += '</tr>';
  }

  html += '</tbody></table>';
  return html;
}

function renderMarkdown(text: string): string {
  // Split into blocks, process tables separately
  const blocks = text.split(/\n\n+/);
  const processed = blocks.map((block) => {
    // Detect table blocks (multiple lines with pipes)
    const lines = block.trim().split('\n');
    const pipeLines = lines.filter((l) => l.includes('|'));
    if (pipeLines.length >= 2 && lines.some((l) => /^\|?\s*[-:]+[-|\s:]*$/.test(l))) {
      return renderTable(block);
    }
    return block;
  });

  return processed
    .join('\n\n')
    .replace(/^## (.+)$/gm, '<h3 class="dd-heading">$1</h3>')
    .replace(/^### (.+)$/gm, '<h4 class="dd-subheading">$1</h4>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/<\/ul>\s*<ul>/g, '')
    .replace(/\n\n/g, '<br/><br/>');
}

export default function DeepDive({ content }: Props) {
  return (
    <div className="deep-dive-section">
      <div
        className="deep-dive-content"
        dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
      />
    </div>
  );
}
