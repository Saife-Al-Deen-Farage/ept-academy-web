import {
  forwardRef,
  useEffect,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const controlClasses =
  'w-full rounded-xl border border-navy-100 bg-white px-3.5 py-2.5 text-sm text-navy-950 shadow-[inset_0_1px_0_rgb(8_28_74/0.03)] placeholder:text-navy-300 transition-colors focus:border-navy-400 focus:outline-none focus:ring-4 focus:ring-navy-100 disabled:bg-navy-50 disabled:text-navy-400'

interface FieldProps {
  label?: string
  hint?: string
  error?: string
  htmlFor?: string
  required?: boolean
  children: ReactNode
  className?: string
}

export function Field({ label, hint, error, htmlFor, required, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-navy-900">
          {label}
          {required && <span className="ms-0.5 text-gold-600">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : (
        hint && <p className="text-xs text-navy-400">{hint}</p>
      )}
    </div>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
}

function normalizeDigitsOnly(raw: string, allowPlus = false): string {
  const converted = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  if (!allowPlus) return converted.replace(/\D/g, '')
  const trimmed = converted.replace(/[^\d+]/g, '')
  return (trimmed.startsWith('+') ? '+' : '') + trimmed.replace(/\+/g, '')
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, hint, error, id, required, onChange, onKeyDown, ...props }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    const isDigitOnlyField =
      props.type === 'tel' || props.inputMode === 'numeric' || props.inputMode === 'tel'
    const allowPlus = Boolean(props.pattern?.includes('+'))
    const isNumberField = props.type === 'number'

    return (
      <Field label={label} hint={hint} error={error} htmlFor={inputId} required={required}>
        <input
          ref={ref}
          id={inputId}
          required={required}
          inputMode={isDigitOnlyField ? (props.inputMode ?? 'numeric') : props.inputMode}
          pattern={isDigitOnlyField ? (props.pattern ?? '[0-9]*') : props.pattern}
          className={cn(controlClasses, error && 'border-rose-400 focus:ring-rose-100', className)}
          onKeyDown={(e) => {
            if (isNumberField && ['e', 'E', '+'].includes(e.key)) {
              e.preventDefault()
            }
            if (isDigitOnlyField && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
              const allowed = allowPlus ? /[0-9٠-٩+]/ : /[0-9٠-٩]/
              if (!allowed.test(e.key)) {
                e.preventDefault()
              }
            }
            onKeyDown?.(e)
          }}
          onChange={(e) => {
            if (isDigitOnlyField) {
              e.target.value = normalizeDigitsOnly(e.target.value, allowPlus)
            }
            onChange?.(e)
          }}
          {...props}
        />
      </Field>
    )
  }
)
Input.displayName = 'Input'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, hint, error, id, required, rows = 4, ...props }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    return (
      <Field label={label} hint={hint} error={error} htmlFor={inputId} required={required}>
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          required={required}
          className={cn(controlClasses, 'leading-relaxed', className)}
          {...props}
        />
      </Field>
    )
  }
)
Textarea.displayName = 'Textarea'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
  error?: string
  options: Array<{ value: string; label: string }>
  placeholder?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, hint, error, id, required, options, placeholder, ...props }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    return (
      <Field label={label} hint={hint} error={error} htmlFor={inputId} required={required}>
        <select
          ref={ref}
          id={inputId}
          required={required}
          className={cn(controlClasses, 'appearance-none bg-no-repeat pe-3.5', className)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </Field>
    )
  }
)
Select.displayName = 'Select'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode
}

export function Checkbox({ label, className, id, ...props }: CheckboxProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <label htmlFor={inputId} className={cn('flex cursor-pointer items-start gap-2.5 text-sm text-navy-800', className)}>
      <input
        id={inputId}
        type="checkbox"
        className="mt-0.5 h-4.5 w-4.5 shrink-0 cursor-pointer rounded border-navy-200 accent-navy-700"
        {...props}
      />
      <span className="leading-relaxed">{label}</span>
    </label>
  )
}

interface FileInputProps {
  label?: string
  hint?: string
  accept?: string
  required?: boolean
  file: File | null
  onChange: (file: File | null) => void
  /** Existing image to show when no new file is chosen. */
  currentUrl?: string | null
  shape?: 'wide' | 'square' | 'circle'
}

export function FileInput({
  label,
  hint,
  accept = 'image/*',
  required,
  file,
  onChange,
  currentUrl,
  shape = 'wide',
}: FileInputProps) {
  const inputId = useId()
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const shown = preview ?? currentUrl ?? null
  const shapeClasses = {
    wide: 'aspect-[16/9] w-full rounded-xl',
    square: 'aspect-square w-32 rounded-xl',
    circle: 'aspect-square w-24 rounded-full',
  }[shape]

  return (
    <Field label={label} hint={hint} htmlFor={inputId} required={required}>
      <div className="flex items-center gap-3">
        <label
          htmlFor={inputId}
          className={cn(
            'group relative flex cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-navy-200 bg-navy-50/50 text-navy-400 transition-colors hover:border-navy-400 hover:text-navy-600',
            shapeClasses
          )}
        >
          {shown ? (
            <img
              src={shown}
              alt=""
              className={cn('h-full w-full', shape === 'circle' ? 'object-cover' : 'object-contain bg-navy-50')}
            />
          ) : file ? (
            <span className="px-3 text-center text-xs font-medium text-navy-700">{file.name}</span>
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs font-medium">
              <ImagePlus className="h-6 w-6" />
              اختر ملف
            </span>
          )}
        </label>
        {file && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-lg p-2 text-navy-400 hover:bg-navy-50 hover:text-rose-600"
            aria-label="إزالة الملف"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <input
        id={inputId}
        type="file"
        accept={accept}
        required={required && !file}
        className="sr-only"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </Field>
  )
}
