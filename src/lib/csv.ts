/**
 * Export rows to a CSV file that opens correctly in Microsoft Excel
 * (UTF-8 with BOM so Arabic text is displayed properly).
 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
) {
  const escape = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? '' : String(value)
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

function escapeHtml(val: string | number | null | undefined): string {
  const raw = val === null || val === undefined ? '' : String(val)
  const isFormula = /^[=@\t\r]/.test(raw) || /^[+-](?![\d\s.]*$)/.test(raw)
  const text = isFormula ? `'${raw}` : raw
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Export rows as a styled RTL Microsoft Excel (.xls) table so Arabic headers,
 * column widths, borders, and leading-zero phone numbers render cleanly without 1.55E+09.
 */
export function downloadExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  sheetTitle = 'تقرير الإيرادات',
) {
  const headerCells = headers
    .map(
      (h) =>
        `<th style="background:#0B2C71;color:#FFFFFF;font-weight:bold;padding:10px 14px;border:1px solid #cbd5e1;white-space:nowrap;">${escapeHtml(h)}</th>`,
    )
    .join('')

  const bodyRows = rows
    .map((row, rIdx) => {
      const bg = rIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'
      const cells = row
        .map((cell) => {
          const isNumericOnly = typeof cell === 'number'
          const style = isNumericOnly
            ? `padding:8px 12px;border:1px solid #e2e8f0;background:${bg};text-align:center;`
            : `padding:8px 12px;border:1px solid #e2e8f0;background:${bg};mso-number-format:'\\@';white-space:nowrap;`
          return `<td style="${style}">${escapeHtml(cell)}</td>`
        })
        .join('')
      return `<tr>${cells}</tr>`
    })
    .join('')

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" dir="rtl" lang="ar">
<head>
<meta charset="UTF-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(sheetTitle)}</x:Name><x:WorksheetOptions><x:DisplayRightToLeft/><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body style="font-family:Tahoma,Arial,sans-serif;">
  <table border="1" cellspacing="0" cellpadding="0" style="border-collapse:collapse;direction:rtl;">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
