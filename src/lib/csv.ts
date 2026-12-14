/**
 * Export rows to a CSV file that opens correctly in Microsoft Excel
 * (UTF-8 with BOM so Arabic text is displayed properly).
 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) {
  const escape = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? '' : String(value)
    // Prevent spreadsheet formula injection.
    // Plain numbers like "+201..." or "-50" are left as they are.
    const isFormula = /^[=@\t\r]/.test(text) || /^[+-](?![\d\s.]*$)/.test(text)
    const safe = isFormula ? `'${text}` : text
    return `"${safe.replace(/"/g, '""')}"`
  }

  const lines = [headers, ...rows].map((row) => row.map(escape).join(','))
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
