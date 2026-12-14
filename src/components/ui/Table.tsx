import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface TableColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  className?: string
}

interface TableProps<T> {
  columns: TableColumn<T>[]
  data: T[]
  getRowKey: (row: T) => string
  footer?: ReactNode
}

export function Table<T>({ columns, data, getRowKey, footer }: TableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-navy-100/80 bg-white shadow-soft">
      <table className="w-full text-right text-sm">
        <thead className="border-b border-navy-100 bg-navy-50/60 text-xs font-semibold text-navy-600">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn('whitespace-nowrap px-4 py-3', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">
          {data.map((row) => (
            <tr key={getRowKey(row)} className="transition-colors hover:bg-gold-50/40">
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 align-middle text-navy-900', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t border-navy-100 bg-navy-50/40">{footer}</tfoot>}
      </table>
    </div>
  )
}
