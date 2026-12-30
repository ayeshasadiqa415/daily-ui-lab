import { describe, expect, it } from 'vitest'
import { parseSchema, SAMPLE, toOutput, validate, visibleFields, type Field, type Values } from './core'

const fieldsOf = (properties: object, required: string[] = []): Field[] => {
  const { fields, error } = parseSchema(JSON.stringify({ properties, required }))
  if (!fields) throw new Error(error)
  return fields
}
const errorOf = (schema: unknown): string | null =>
  parseSchema(typeof schema === 'string' ? schema : JSON.stringify(schema)).error

const sample = parseSchema(SAMPLE).fields!
const booking: Values = { name: 'Mina Okafor', email: 'mina@example.com', ticket: 'Personal', seats: '2', terms: true }

describe('parseSchema', () => {
  it.each([
    ['{', /not valid JSON/],
    [[], /"properties" object/],
    [{ properties: {}, required: ['x'] }, /"x", which is not a field/],
    [{ properties: { a: { type: 'array' } } }, /^a: "type"/],
    [{ properties: { a: { enum: [] } } }, /^a: "enum"/],
    [{ properties: { a: { type: 'string', pattern: '(' } } }, /^a: "pattern"/],
    [{ properties: { a: { type: 'string', minLength: '3' } } }, /^a: "minLength" must be a number/],
    [{ properties: { a: { type: 'string', showWhen: { b: 1 } }, b: { type: 'number' } } }, /earlier field, and "b"/],
  ])('explains what is wrong with %j', (schema, message) => {
    expect(errorOf(schema)).toMatch(message)
  })
})

describe('conditional fields', () => {
  const names = (values: Values) => visibleFields(sample, values).map((f) => f.name)

  it('shows a field only while its condition holds', () => {
    expect(names({ ticket: 'Personal' })).not.toContain('company')
    expect(names({ ticket: 'Business' })).toContain('company')
    expect(names({ lunch: true })).toContain('diet')
  })

  it('hides fields that depend on a hidden field', () => {
    const fields = fieldsOf({
      a: { type: 'boolean' },
      b: { type: 'boolean', showWhen: { a: true } },
      c: { type: 'string', showWhen: { b: true } },
    })
    expect(visibleFields(fields, { a: false, b: true }).map((f) => f.name)).toEqual(['a'])
  })

  it('compares numbers as numbers', () => {
    const fields = fieldsOf({ n: { type: 'number' }, more: { type: 'string', showWhen: { n: 2 } } })
    expect(visibleFields(fields, { n: '2.0' })).toHaveLength(2)
  })
})

describe('validate', () => {
  it('accepts a complete booking', () => {
    expect(validate(sample, booking).size).toBe(0)
  })

  it('requires a conditional field only while it is visible', () => {
    expect([...validate(sample, { ...booking, ticket: 'Business' }).keys()]).toEqual(['company'])
  })

  it.each([
    ['seats', '0', 'Enter 1 or more.'],
    ['seats', '9', 'Enter 8 or less.'],
    ['seats', '1.5', 'Enter a whole number.'],
    ['seats', 'two', 'Enter a number, such as 12.'],
    ['name', '  ', 'Fill in this field.'],
    ['name', 'M', 'Use at least 2 characters.'],
    ['email', 'mina@', 'Enter an email address, such as name@example.com.'],
    ['ticket', 'Gold', 'Choose an option.'],
    ['terms', false, 'Tick this box to continue.'],
  ])('%s = %j', (name, value, message) => {
    expect(validate(sample, { ...booking, [name]: value }).get(name)).toBe(message)
  })

  it('leaves an empty optional field alone but checks a filled one', () => {
    const business = { ...booking, ticket: 'Business', company: 'Fern Studio' }
    expect(validate(sample, business).size).toBe(0)
    expect(validate(sample, { ...business, vat: '123' }).get('vat')).toBe('Two letters, then 8 to 12 digits.')
  })

  it('copes with field names that exist on every object', () => {
    const fields = fieldsOf({ constructor: { type: 'string' } }, ['constructor'])
    expect(validate(fields, {}).get('constructor')).toBe('Fill in this field.')
  })
})

describe('toOutput', () => {
  it('returns typed values and drops hidden and empty fields', () => {
    expect(toOutput(sample, { ...booking, company: 'Left over', diet: 'Vegan' })).toEqual({
      name: 'Mina Okafor',
      email: 'mina@example.com',
      ticket: 'Personal',
      seats: 2,
      lunch: false,
      terms: true,
    })
  })
})
