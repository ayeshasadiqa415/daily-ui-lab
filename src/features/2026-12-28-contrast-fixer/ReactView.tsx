import { useId, useMemo, useState } from 'react'
import { contrast, fixContrast, formatRatio, parseHex, TARGETS } from './core'
import './feature.css'

interface ColorFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
}

function ColorField({ label, value, onChange }: ColorFieldProps) {
  const id = useId()
  const valid = parseHex(value) !== null
  return (
    <div className="cf-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        spellCheck={false}
        aria-invalid={!valid}
        onChange={(event) => onChange(event.target.value)}
      />
      {!valid && <small>Use a hex colour, such as #ff8a65.</small>}
    </div>
  )
}

export default function ReactView() {
  const [text, setText] = useState('#ff8a65')
  const [background, setBackground] = useState('#ffffff')
  const [target, setTarget] = useState(4.5)

  const result = useMemo(() => {
    const textRgb = parseHex(text)
    const backgroundRgb = parseHex(background)
    if (!textRgb || !backgroundRgb) return null
    return {
      ratio: contrast(textRgb, backgroundRgb),
      fix: fixContrast(textRgb, backgroundRgb, target),
      color: `rgb(${textRgb.map((c) => c * 255).join(' ')})`,
      backgroundColor: `rgb(${backgroundRgb.map((c) => c * 255).join(' ')})`,
    }
  }, [text, background, target])

  return (
    <div className="cf">
      <div className="cf-fields">
        <ColorField label="Text" value={text} onChange={setText} />
        <ColorField label="Background" value={background} onChange={setBackground} />
        <label className="cf-field">
          Target
          <select value={target} onChange={(event) => setTarget(Number(event.target.value))}>
            {TARGETS.map(({ label, value }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>

      {result && (
        <div aria-live="polite">
          <div className="cf-sample" style={{ color: result.color, background: result.backgroundColor }}>
            <strong>Before</strong> The quick brown fox
            <span>{formatRatio(result.ratio)}</span>
          </div>
          {result.fix ? (
            <>
              <div className="cf-sample" style={{ color: result.fix.color, background: result.backgroundColor }}>
                <strong>After</strong> The quick brown fox
                <span>{formatRatio(result.fix.ratio)}</span>
              </div>
              <p className="cf-verdict">
                {result.fix.changed ? <>Use <code>{result.fix.color}</code> instead.</> : 'This pair already passes.'}
              </p>
            </>
          ) : (
            <p className="cf-verdict">No text colour reaches this target here. Change the background.</p>
          )}
        </div>
      )}
    </div>
  )
}
