import { useId, useMemo, useState, type FormEvent } from 'react'
import { parseSchema, SAMPLE, toOutput, validate, visibleFields, type Field, type Values } from './core'
import './feature.css'

interface FieldInputProps {
  field: Field
  id: string
  value: string | boolean | undefined
  error?: string
  onChange: (value: string | boolean) => void
  onBlur: () => void
}

function FieldInput({ field, id, value, error, onChange, onBlur }: FieldInputProps) {
  const text = typeof value === 'string' ? value : ''
  const shared = {
    id,
    onBlur,
    'aria-invalid': Boolean(error),
    'aria-required': field.required || field.mustBeTrue,
    'aria-describedby': `${id}-note`,
  }
  return (
    <div className={`sf-field ${field.kind === 'checkbox' ? 'sf-check' : ''}`}>
      <label htmlFor={id}>
        {field.label}
        {!field.required && field.kind !== 'checkbox' && <span> (optional)</span>}
      </label>
      {field.kind === 'select' ? (
        <select {...shared} value={text} onChange={(event) => onChange(event.target.value)}>
          <option value="">Choose…</option>
          {field.options.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : field.kind === 'checkbox' ? (
        <input {...shared} type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
      ) : (
        <input
          {...shared}
          type={field.kind === 'number' ? 'text' : field.kind}
          inputMode={field.kind === 'number' ? 'decimal' : undefined}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      <small id={`${id}-note`} className={error ? 'sf-error' : ''}>{error ?? field.hint}</small>
    </div>
  )
}

export default function ReactView() {
  const id = useId()
  const [schema, setSchema] = useState(SAMPLE)
  const [schemaError, setSchemaError] = useState<string | null>(null)
  const [fields, setFields] = useState(() => parseSchema(SAMPLE).fields ?? [])
  const [values, setValues] = useState<Values>({})
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set())
  const [output, setOutput] = useState<string | null>(null)

  const errors = useMemo(() => validate(fields, values), [fields, values])

  function editSchema(text: string) {
    const result = parseSchema(text)
    setSchema(text)
    setSchemaError(result.error)
    // While the schema is broken, the last working form stays on screen.
    if (result.fields) {
      setFields(result.fields)
      setOutput(null)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setTouched(new Set(fields.map((f) => f.name)))
    setOutput(errors.size === 0 ? JSON.stringify(toOutput(fields, values), null, 2) : null)
    const [firstInvalid] = errors.keys()
    if (firstInvalid !== undefined) document.getElementById(`${id}-${firstInvalid}`)?.focus()
  }

  return (
    <div className="sf">
      <div className="sf-field">
        <label htmlFor={`${id}schema`}>JSON schema</label>
        <textarea
          id={`${id}schema`}
          rows={10}
          spellCheck={false}
          value={schema}
          aria-invalid={schemaError !== null}
          aria-describedby={`${id}schema-note`}
          onChange={(event) => editSchema(event.target.value)}
        />
        <small id={`${id}schema-note`} className={schemaError ? 'sf-error' : ''} aria-live="polite">
          {schemaError ?? 'Edit it and the form below follows.'}
        </small>
      </div>

      <form noValidate onSubmit={submit}>
        {visibleFields(fields, values).map((field) => (
          <FieldInput
            key={field.name}
            field={field}
            id={`${id}-${field.name}`}
            value={values[field.name]}
            error={touched.has(field.name) ? errors.get(field.name) : undefined}
            onChange={(value) => {
              setValues({ ...values, [field.name]: value })
              setOutput(null)
            }}
            onBlur={() => setTouched(new Set(touched).add(field.name))}
          />
        ))}
        <button type="submit" className="sf-submit">Submit</button>
      </form>

      <div aria-live="polite">
        {output !== null && (
          <>
            <h3>Output</h3>
            <pre>{output}</pre>
          </>
        )}
      </div>
    </div>
  )
}
