'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { VILLA } from '@/lib/content'

const ease = [0.23, 1, 0.32, 1]

export default function Visit() {
  const [form, setForm] = useState({ name: '', phone: '', when: 'weekend', sunset: false })
  const [err, setErr] = useState({})
  const [sent, setSent] = useState(false)
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
    setErr((x) => ({ ...x, [k]: undefined }))
  }
  const submit = (e) => {
    e.preventDefault()
    const x = {}
    if (!form.name.trim()) x.name = 'Enter your name.'
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/[\s-]/g, '').replace(/^\+?91/, ''))) x.phone = 'Enter a 10-digit mobile number.'
    setErr(x)
    if (!Object.keys(x).length) setSent(true)
  }
  return (
    <section id="visit" className="band band--split" aria-labelledby="visit-title">
      <div className="band__head">
        <h2 id="visit-title" className="h2">
          See it in person
        </h2>
        <p className="lede">
          Visits by appointment, every day from 10 am to 6 pm. Ask for a sunset visit to see the pool and the lamps come on. Or call {VILLA.phoneDisplay}.
        </p>
        <p className="small">RERA: {VILLA.rera}</p>
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        {sent ? (
          <motion.div key="sent" className="sent" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease }}>
            <p className="h3">Thank you, {form.name.split(' ')[0]}.</p>
            <p>
              We will call you on {form.phone} to fix a {form.when === 'weekend' ? 'weekend' : 'weekday'} {form.sunset ? 'sunset ' : ''}visit. This is a demo form; nothing was sent.
            </p>
            <button className="link" onClick={() => setSent(false)}>
              Change the request
            </button>
          </motion.div>
        ) : (
          <motion.form key="form" className="enquiry" onSubmit={submit} noValidate exit={{ opacity: 0, transition: { duration: 0.12 } }}>
            <label className="field">
              <span>Name</span>
              <input value={form.name} onChange={set('name')} autoComplete="name" aria-invalid={!!err.name} />
              {err.name && <em>{err.name}</em>}
            </label>
            <label className="field">
              <span>Mobile number</span>
              <input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" aria-invalid={!!err.phone} />
              {err.phone && <em>{err.phone}</em>}
            </label>
            <fieldset className="field">
              <legend>When</legend>
              <div className="choices">
                <label>
                  <input type="radio" name="when" value="weekday" checked={form.when === 'weekday'} onChange={set('when')} /> Weekday
                </label>
                <label>
                  <input type="radio" name="when" value="weekend" checked={form.when === 'weekend'} onChange={set('when')} /> Weekend
                </label>
                <label>
                  <input type="checkbox" checked={form.sunset} onChange={set('sunset')} /> Sunset visit
                </label>
              </div>
            </fieldset>
            <button className="btn" type="submit">
              Request a visit
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  )
}
