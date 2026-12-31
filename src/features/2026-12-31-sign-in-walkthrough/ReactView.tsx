import { useEffect, useId, useState } from 'react'
import { runFlow, SCENARIOS, type Flow, type Scenario } from './core'
import './feature.css'

export default function ReactView() {
  const id = useId()
  const [scenario, setScenario] = useState<Scenario>('normal')
  const [run, setRun] = useState(0)
  const [flow, setFlow] = useState<Flow | null>(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let current = true
    void runFlow(scenario).then((next) => {
      if (!current) return
      setFlow(next)
      setIndex(0)
    })
    return () => {
      current = false
    }
  }, [scenario, run])

  const step = flow?.steps[index]
  const isLast = flow !== null && index === flow.steps.length - 1

  return (
    <div className="siw">
      <div className="siw-bar">
        <label htmlFor={id}>What happens</label>
        <select id={id} value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>
          {SCENARIOS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" onClick={() => setRun(run + 1)}>New values</button>
      </div>

      {flow && step && (
        <>
          <ol className="siw-steps">
            {flow.steps.map(({ title }, i) => (
              <li key={title}>
                <button type="button" aria-current={i === index ? 'step' : undefined} onClick={() => setIndex(i)}>
                  {title}
                </button>
              </li>
            ))}
          </ol>

          <div aria-live="polite">
            <h3>{index + 1}. {step.title}</h3>
            <p>{step.why}</p>
            <pre>{step.detail}</pre>
            {step.checks.length > 0 && (
              <ul className="siw-checks">
                {step.checks.map(({ label, ok }) => (
                  <li key={label} className={ok ? 'siw-ok' : 'siw-bad'}>
                    <strong>{ok ? 'Pass' : 'Fail'}</strong> {label}
                  </li>
                ))}
              </ul>
            )}
            {isLast && (
              <p className={`siw-outcome ${flow.signedIn ? 'siw-ok' : 'siw-bad'}`}>
                <strong>{flow.signedIn ? 'Signed in' : 'Sign-in stopped'}</strong> {flow.outcome}
              </p>
            )}
          </div>

          <div className="siw-nav">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</button>
            <button type="button" disabled={isLast} onClick={() => setIndex(index + 1)}>Next</button>
          </div>
        </>
      )}
    </div>
  )
}
