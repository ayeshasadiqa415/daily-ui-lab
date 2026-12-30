type Json = string | number | boolean
type Kind = 'text' | 'email' | 'date' | 'number' | 'checkbox' | 'select'

export interface Field {
  name: string
  label: string
  kind: Kind
  required: boolean
  options: string[]
  hint?: string
  minLength?: number
  maxLength?: number
  pattern?: RegExp
  minimum?: number
  maximum?: number
  integer: boolean
  mustBeTrue: boolean
  /** Shown only while every listed field holds the given value. */
  showWhen: [name: string, value: Json][]
}

/** What the inputs hold: text for every field except checkboxes. */
export type Values = Record<string, string | boolean>
export type Errors = Map<string, string>
export type ParseResult = { fields: Field[]; error: null } | { fields: null; error: string }

type JsonObject = Record<string, unknown>
const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

class SchemaError extends Error {}

function optional<T>(def: JsonObject, key: string, type: 'string' | 'number', where: string): T | undefined {
  const value = def[key]
  if (value === undefined) return undefined
  if (typeof value !== type) throw new SchemaError(`${where}: "${key}" must be a ${type}.`)
  return value as T
}

function kindOf(def: JsonObject, where: string): Kind {
  if (def.enum !== undefined) {
    const valid = Array.isArray(def.enum) && def.enum.length > 0 && def.enum.every((o) => typeof o === 'string')
    if (!valid) throw new SchemaError(`${where}: "enum" must be a list of strings.`)
    return 'select'
  }
  if (def.type === 'boolean') return 'checkbox'
  if (def.type === 'number' || def.type === 'integer') return 'number'
  if (def.type === 'string') return def.format === 'email' || def.format === 'date' ? def.format : 'text'
  throw new SchemaError(`${where}: "type" must be string, number, integer or boolean.`)
}

function toField(name: string, def: unknown, required: boolean, earlier: Set<string>): Field {
  if (!isObject(def)) throw new SchemaError(`${name}: must be an object.`)
  const kind = kindOf(def, name)

  const source = optional<string>(def, 'pattern', 'string', name)
  let pattern: RegExp | undefined
  try {
    if (source !== undefined) pattern = new RegExp(source, 'u')
  } catch {
    throw new SchemaError(`${name}: "pattern" is not a valid regular expression.`)
  }

  const showWhen = def.showWhen ?? {}
  if (!isObject(showWhen)) throw new SchemaError(`${name}: "showWhen" must be an object.`)
  // Looking only backwards also makes circular conditions impossible.
  const unknown = Object.keys(showWhen).find((key) => !earlier.has(key))
  if (unknown !== undefined) throw new SchemaError(`${name}: "showWhen" needs an earlier field, and "${unknown}" is not one.`)

  return {
    name,
    kind,
    required,
    pattern,
    label: optional<string>(def, 'title', 'string', name) ?? name,
    hint: optional<string>(def, 'description', 'string', name),
    minLength: optional<number>(def, 'minLength', 'number', name),
    maxLength: optional<number>(def, 'maxLength', 'number', name),
    minimum: optional<number>(def, 'minimum', 'number', name),
    maximum: optional<number>(def, 'maximum', 'number', name),
    options: kind === 'select' ? (def.enum as string[]) : [],
    integer: def.type === 'integer',
    mustBeTrue: kind === 'checkbox' && def.const === true,
    showWhen: Object.entries(showWhen) as [string, Json][],
  }
}

/** Reads a flat JSON Schema object. `showWhen` is this form's own addition to the standard. */
export function parseSchema(text: string): ParseResult {
  try {
    const schema: unknown = JSON.parse(text)
    if (!isObject(schema) || !isObject(schema.properties)) throw new SchemaError('The schema needs a "properties" object.')
    const required = schema.required ?? []
    if (!Array.isArray(required)) throw new SchemaError('"required" must be a list of field names.')
    const names = Object.keys(schema.properties)
    const missing = required.find((name) => !names.includes(name))
    if (missing !== undefined) throw new SchemaError(`"required" lists "${missing}", which is not a field.`)

    const earlier = new Set<string>()
    const fields = Object.entries(schema.properties).map(([name, def]) => {
      const field = toField(name, def, required.includes(name), earlier)
      earlier.add(name)
      return field
    })
    return { fields, error: null }
  } catch (error) {
    if (error instanceof SchemaError) return { fields: null, error: error.message }
    return { fields: null, error: `This is not valid JSON. ${(error as Error).message}` }
  }
}

const rawText = (field: Field, values: Values): string => {
  const raw = Object.hasOwn(values, field.name) ? values[field.name] : ''
  return typeof raw === 'string' ? raw.trim() : ''
}

/** The typed value of a field, or undefined while it is empty or unreadable. */
export function readValue(field: Field, values: Values): Json | undefined {
  if (field.kind === 'checkbox') return Object.hasOwn(values, field.name) && values[field.name] === true
  const text = rawText(field, values)
  if (text === '') return undefined
  if (field.kind === 'number') return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : undefined
  if (field.kind === 'select') return field.options.includes(text) ? text : undefined
  return text
}

/** Fields whose conditions hold. A hidden field never satisfies another field's condition. */
export function visibleFields(fields: Field[], values: Values): Field[] {
  const shown = new Map<string, Json | undefined>()
  return fields.filter((field) => {
    const visible = field.showWhen.every(([name, value]) => shown.has(name) && shown.get(name) === value)
    if (visible) shown.set(field.name, readValue(field, values))
    return visible
  })
}

function check(field: Field, values: Values): string | null {
  const value = readValue(field, values)
  if (field.kind === 'checkbox') return field.mustBeTrue && value !== true ? 'Tick this box to continue.' : null
  if (value === undefined) {
    if (field.kind === 'number' && rawText(field, values) !== '') return 'Enter a number, such as 12.'
    if (!field.required) return null
    return field.kind === 'select' ? 'Choose an option.' : 'Fill in this field.'
  }
  if (typeof value === 'number') {
    if (field.integer && !Number.isInteger(value)) return 'Enter a whole number.'
    if (field.minimum !== undefined && value < field.minimum) return `Enter ${field.minimum} or more.`
    if (field.maximum !== undefined && value > field.maximum) return `Enter ${field.maximum} or less.`
    return null
  }
  const text = String(value)
  const length = [...text].length
  if (field.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Enter an email address, such as name@example.com.'
  if (field.minLength !== undefined && length < field.minLength) return `Use at least ${field.minLength} characters.`
  if (field.maxLength !== undefined && length > field.maxLength) return `Use at most ${field.maxLength} characters.`
  if (field.pattern && !field.pattern.test(text)) return field.hint ?? 'This does not match the expected format.'
  return null
}

/** Errors for visible fields only, in form order. */
export function validate(fields: Field[], values: Values): Errors {
  const errors: Errors = new Map()
  for (const field of visibleFields(fields, values)) {
    const error = check(field, values)
    if (error) errors.set(field.name, error)
  }
  return errors
}

/** Typed output, without hidden or empty fields. */
export function toOutput(fields: Field[], values: Values): Record<string, Json> {
  return Object.fromEntries(
    visibleFields(fields, values).flatMap((field) => {
      const value = readValue(field, values)
      return value === undefined ? [] : [[field.name, value]]
    }),
  )
}

export const SAMPLE = JSON.stringify(
  {
    type: 'object',
    required: ['name', 'email', 'ticket', 'company', 'seats'],
    properties: {
      name: { type: 'string', title: 'Full name', minLength: 2 },
      email: { type: 'string', format: 'email', title: 'Email' },
      ticket: { enum: ['Personal', 'Business'], title: 'Ticket' },
      company: { type: 'string', title: 'Company', showWhen: { ticket: 'Business' } },
      vat: {
        type: 'string',
        title: 'VAT number',
        description: 'Two letters, then 8 to 12 digits.',
        pattern: '^[A-Z]{2}\\d{8,12}$',
        showWhen: { ticket: 'Business' },
      },
      seats: { type: 'integer', title: 'Seats', minimum: 1, maximum: 8 },
      lunch: { type: 'boolean', title: 'Add lunch' },
      diet: { enum: ['No preference', 'Vegetarian', 'Vegan', 'Halal'], title: 'Diet', showWhen: { lunch: true } },
      terms: { type: 'boolean', const: true, title: 'I accept the booking terms' },
    },
  },
  null,
  2,
)
