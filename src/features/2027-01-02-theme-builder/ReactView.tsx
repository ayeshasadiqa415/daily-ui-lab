import { useId, useState, type ChangeEvent, type CSSProperties } from 'react'
import { buildTheme, cssVars, normalizeHex, RADII, toCss, type Palette } from './core'
import { readLogo, type Logo } from './logo'
import './feature.css'

const START = '#3b5bdb'

interface PreviewProps {
  label: string
  palette: Palette
  radius: number
  name: string
  logo: Logo | null
}

function Preview({ label, palette, radius, name, logo }: PreviewProps) {
  return (
    <section className="tb-preview" aria-label={label} style={cssVars(palette, radius) as CSSProperties}>
      <div className="tb-card">
        {logo ? <img src={logo.url} alt={name} /> : <strong>{name}</strong>}
        <p>Your invoice is ready. <a href="#preview" onClick={(event) => event.preventDefault()}>View details</a></p>
        <small>Due in 14 days</small>
        <button type="button">Pay now</button>
      </div>
    </section>
  )
}

export default function ReactView() {
  const id = useId()
  const [name, setName] = useState('Your brand')
  const [color, setColor] = useState(START)
  const [theme, setTheme] = useState(() => buildTheme(START)!)
  const [radius, setRadius] = useState(8)
  const [logo, setLogo] = useState<Logo | null>(null)
  const [logoError, setLogoError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')

  const hex = normalizeHex(color)
  const css = toCss(theme, radius)

  function changeColor(value: string) {
    setColor(value)
    setCopyStatus('')
    // While the value is incomplete, the last working theme stays on screen.
    const next = buildTheme(value)
    if (next) setTheme(next)
  }

  async function chooseLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setLogoError('')
    setLogo(null)
    if (!file) return
    try {
      setLogo(await readLogo(file))
    } catch (error) {
      setLogoError((error as Error).message)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(css)
      setCopyStatus('Copied.')
    } catch {
      setCopyStatus('Copying is blocked here. Select the CSS below instead.')
    }
  }

  return (
    <div className="tb">
      <div className="tb-fields">
        <label>Brand name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>
          Corners
          <select value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
            {RADII.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <div className="tb-field">
          <label htmlFor={`${id}-color`}>Brand colour</label>
          <div className="tb-color">
            <input
              type="color"
              aria-label="Pick a brand colour"
              value={hex ?? START}
              onChange={(event) => changeColor(event.target.value)}
            />
            <input
              id={`${id}-color`}
              value={color}
              spellCheck={false}
              aria-invalid={!hex}
              onChange={(event) => changeColor(event.target.value)}
            />
          </div>
          {!hex && <small className="tb-error">Use a hex colour, such as {START}.</small>}
        </div>
        <div className="tb-field">
          <label htmlFor={`${id}-logo`}>Logo (optional)</label>
          <input id={`${id}-logo`} type="file" accept="image/*" onChange={chooseLogo} />
          {logoError && <small className="tb-error" role="alert">{logoError}</small>}
          {logo?.color && logo.color !== hex && (
            <button type="button" onClick={() => changeColor(logo.color!)}>Use logo colour {logo.color}</button>
          )}
        </div>
      </div>

      <Preview label="Light preview" palette={theme.light} radius={radius} name={name} logo={logo} />
      <Preview label="Dark preview" palette={theme.dark} radius={radius} name={name} logo={logo} />
      <div aria-live="polite">{theme.notes.map((note) => <p key={note}>{note}</p>)}</div>

      <div className="tb-copy">
        <button type="button" onClick={copy}>Copy CSS</button>
        <span role="status">{copyStatus}</span>
      </div>
      <pre tabIndex={0} aria-label="Theme CSS">{css}</pre>
    </div>
  )
}
