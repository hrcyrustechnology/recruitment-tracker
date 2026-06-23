import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabase'
import styles from './App.module.css'

const STAGES = [
  { id: 'applied',   label: 'Applied',   dot: '#B4B2A9', tag: { bg: '#E6F1FB', color: '#0C447C' } },
  { id: 'screened',  label: 'Screened',  dot: '#AFA9EC', tag: { bg: '#EEEDFE', color: '#3C3489' } },
  { id: 'interview', label: 'Interview', dot: '#EF9F27', tag: { bg: '#FAEEDA', color: '#633806' } },
  { id: 'offer',     label: 'Offer',     dot: '#97C459', tag: { bg: '#EAF3DE', color: '#27500A' } },
  { id: 'hired',     label: 'Hired',     dot: '#639922', tag: { bg: '#EAF3DE', color: '#3B6D11' } },
  { id: 'rejected',  label: 'Rejected',  dot: '#F09595', tag: { bg: '#FCEBEB', color: '#791F1F' } },
]

const EMAIL_TYPES = ['Interview invite', 'Offer letter', 'Rejection', 'Follow-up', 'Reference request']

const SOURCES = ['LinkedIn', 'Job board (Indeed/Glassdoor)', 'Referral', 'Company website', 'Recruiter / agency', 'University / campus', 'Career fair', 'Other']

const DEMO_CANDIDATES = [
  { id: 1, name: 'Aisha Tan',    role: 'Product Manager',   stage: 'interview', resume: 'MBA from NUS. 5 years PM at Grab and Shopee. Led cross-functional agile teams, strong data analytics background.', notes: 'Very strong communication skills', resume_url: null, source: 'Referral' },
  { id: 2, name: 'Marcus Lim',   role: 'Frontend Engineer', stage: 'screened',  resume: 'React & TypeScript expert, 3 years at Carousell. Built design systems and improved Core Web Vitals by 40%.', notes: '', resume_url: null, source: 'LinkedIn' },
  { id: 3, name: 'Priya Nair',   role: 'Data Analyst',      stage: 'applied',   resume: 'Python, SQL, Tableau. 2 years at DBS Bank on customer analytics dashboards. Published 2 internal BI tools.', notes: '', resume_url: null, source: 'Job board (Indeed/Glassdoor)' },
  { id: 4, name: 'Ben Chua',     role: 'UX Designer',       stage: 'offer',     resume: '4 years experience. Figma expert, led full redesign at a Series B fintech. Reduced onboarding drop-off by 30%.', notes: 'Salary expectation: $6,500', resume_url: null, source: 'Company website' },
]

async function callClaude(prompt) {
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  const data = await resp.json()
  return data.content?.map(b => b.text || '').join('') || 'No response.'
}

async function extractResumeInfo(resumeText) {
  const prompt = `Extract information from this resume and return ONLY a JSON object with these fields (no explanation, no markdown, just raw JSON):
{
  "name": "full name of the candidate",
  "role": "the job title or role they are applying for, or their most recent job title",
  "skills": "comma-separated list of top 5-6 skills",
  "experience_years": "number of years of experience as a number only",
  "education": "highest degree and institution",
  "notes": "2 sentence summary of standout qualities"
}

Resume:
${resumeText}

Return only the JSON object, nothing else.`
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  const data = await resp.json()
  const text = data.content?.map(b => b.text || '').join('') || '{}'
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim())
  } catch {
    return null
  }
}

export default function App() {
  const [candidates, setCandidates] = useState(DEMO_CANDIDATES)
  const [nextId, setNextId] = useState(5)
  const [modal, setModal] = useState(null) // { type: 'add'|'view'|'email', candidateId? }
  const [dragId, setDragId] = useState(null)
  const [dragOver, setDragOver] = useState(null)
  const [dbReady, setDbReady] = useState(false)
  const [loading, setLoading] = useState(false)

  // Load from Supabase if configured
  useEffect(() => {
    if (!supabase) return
    supabase.from('candidates').select('*').order('created_at').then(({ data, error }) => {
      if (!error && data?.length) { setCandidates(data); setDbReady(true) }
      else setDbReady(true)
    })
  }, [])

  const saveToDb = async (list) => {
    if (!supabase) return
    // upsert all candidates
    await supabase.from('candidates').upsert(list.map(c => ({ ...c })))
  }

  const updateCandidates = (list) => {
    setCandidates(list)
    saveToDb(list)
  }

  const openModal = (type, candidateId = null) => setModal({ type, candidateId })
  const closeModal = () => setModal(null)

  const getCandidate = (id) => candidates.find(c => c.id === id)

  const handleDrop = (stageId) => {
    if (dragId == null) return
    const updated = candidates.map(c => c.id === dragId ? { ...c, stage: stageId } : c)
    updateCandidates(updated)
    setDragId(null)
    setDragOver(null)
  }

  const deleteCandidate = async (id) => {
    if (!confirm('Remove this candidate?')) return
    const updated = candidates.filter(c => c.id !== id)
    updateCandidates(updated)
    if (supabase) await supabase.from('candidates').delete().eq('id', id)
  }

  const stageOf = (id) => STAGES.find(s => s.id === id) || STAGES[0]
  const countOf = (stageId) => candidates.filter(c => c.stage === stageId).length

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ background: 'var(--surface)', borderBottom: '0.5px solid var(--border)', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <i className="ti ti-users" style={{ fontSize: 20, color: '#4a7cdc' }} aria-hidden="true"></i>
          <span style={{ fontWeight: 600, fontSize: 16 }}>Recruitment Tracker</span>
        </div>
        <button onClick={() => openModal('add')} style={{ background: '#4a7cdc', color: '#fff', border: 'none', borderRadius: 'var(--radius-md)', padding: '7px 16px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
          <i className="ti ti-plus" aria-hidden="true"></i> Add candidate
        </button>
      </header>

      <main style={{ flex: 1, padding: '20px 16px', overflowX: 'auto' }}>
        {/* Stats bar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          {[
            { label: 'Total', value: candidates.length, color: '#4a7cdc' },
            { label: 'In progress', value: candidates.filter(c => !['hired','rejected'].includes(c.stage)).length, color: '#d4830a' },
            { label: 'Hired', value: countOf('hired'), color: '#3B6D11' },
            { label: 'Rejected', value: countOf('rejected'), color: '#a32d2d' },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '10px 18px', minWidth: 100 }}>
              <div style={{ fontSize: 11, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>{s.label}</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Board */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', minWidth: 'max-content' }}>
          {STAGES.map(stage => {
            const cards = candidates.filter(c => c.stage === stage.id)
            return (
              <div key={stage.id} style={{ width: 220, background: 'var(--surface2)', borderRadius: 'var(--radius-lg)', border: '0.5px solid var(--border)', display: 'flex', flexDirection: 'column' }}
                onDragOver={e => { e.preventDefault(); setDragOver(stage.id) }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(null) }}
                onDrop={() => handleDrop(stage.id)}
                style={{ width: 220, background: dragOver === stage.id ? 'var(--surface)' : 'var(--surface2)', borderRadius: 'var(--radius-lg)', border: dragOver === stage.id ? '1.5px dashed var(--border2)' : '0.5px solid var(--border)', display: 'flex', flexDirection: 'column', transition: 'background 0.15s' }}
              >
                <div style={{ padding: '12px 14px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '0.5px solid var(--border)' }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: stage.dot, display: 'inline-block' }}></span>
                    {stage.label}
                  </span>
                  <span style={{ fontSize: 11, background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 99, padding: '1px 7px', color: 'var(--text2)' }}>{cards.length}</span>
                </div>

                <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 80 }}>
                  {cards.map(c => (
                    <div key={c.id} draggable
                      onDragStart={() => setDragId(c.id)}
                      onDragEnd={() => { setDragId(null); setDragOver(null) }}
                      style={{ background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '10px 12px', cursor: 'grab', opacity: dragId === c.id ? 0.4 : 1, transition: 'opacity 0.15s' }}>
                      <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 2 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: c.source ? 2 : 8 }}>{c.role}</div>
                      {c.source && (
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <i className="ti ti-map-pin" style={{ fontSize: 11 }} aria-hidden="true"></i>{c.source}
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 99, fontWeight: 500, background: stage.tag.bg, color: stage.tag.color }}>{stage.label}</span>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <IconBtn icon="ti-eye" label="View" onClick={() => openModal('view', c.id)} />
                          <IconBtn icon="ti-mail" label="Email" onClick={() => openModal('email', c.id)} />
                          <IconBtn icon="ti-trash" label="Delete" onClick={() => deleteCandidate(c.id)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button onClick={() => openModal('add')} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '8px 10px', fontSize: 12, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 5, borderRadius: '0 0 var(--radius-lg) var(--radius-lg)' }}
                  onMouseOver={e => e.currentTarget.style.color = 'var(--text)'}
                  onMouseOut={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <i className="ti ti-plus" aria-hidden="true"></i> Add
                </button>
              </div>
            )
          })}
        </div>
      </main>

      {modal && (
        <ModalOverlay onClose={closeModal}>
          {modal.type === 'add' && (
            <AddModal onClose={closeModal} onSave={(data) => {
              const newC = { ...data, id: nextId, resume_url: null }
              setNextId(n => n + 1)
              const updated = [...candidates, newC]
              updateCandidates(updated)
              closeModal()
            }} stages={STAGES} />
          )}
          {modal.type === 'view' && (
            <ViewModal candidate={getCandidate(modal.candidateId)} stages={STAGES}
              onClose={closeModal}
              onSave={(data) => {
                const updated = candidates.map(c => c.id === modal.candidateId ? { ...c, ...data } : c)
                updateCandidates(updated)
                closeModal()
              }} />
          )}
          {modal.type === 'email' && (
            <EmailModal candidate={getCandidate(modal.candidateId)} onClose={closeModal} />
          )}
        </ModalOverlay>
      )}
    </div>
  )
}

function IconBtn({ icon, label, onClick }) {
  return (
    <button onClick={onClick} aria-label={label} style={{ background: 'none', border: 'none', color: 'var(--text3)', padding: 3, borderRadius: 4, fontSize: 15, lineHeight: 1, display: 'flex' }}
      onMouseOver={e => { e.currentTarget.style.color = 'var(--text)'; e.currentTarget.style.background = 'var(--surface2)' }}
      onMouseOut={e => { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.background = 'none' }}>
      <i className={`ti ${icon}`} aria-hidden="true"></i>
    </button>
  )
}

function ModalOverlay({ children, onClose }) {
  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }}>
      <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '0.5px solid var(--border)', width: '100%', maxWidth: 520, maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
        {children}
      </div>
    </div>
  )
}

function ModalHeader({ title, onClose }) {
  return (
    <div style={{ padding: '16px 20px 12px', borderBottom: '0.5px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 1 }}>
      <span style={{ fontWeight: 600, fontSize: 16 }}>{title}</span>
      <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', color: 'var(--text2)', fontSize: 20, lineHeight: 1, borderRadius: 4, padding: 2 }}>
        <i className="ti ti-x"></i>
      </button>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>{label}</div>
      {children}
    </div>
  )
}

function Btn({ children, primary, onClick, style = {} }) {
  return (
    <button onClick={onClick} style={{ background: primary ? '#4a7cdc' : 'transparent', color: primary ? '#fff' : 'var(--text)', border: primary ? 'none' : '0.5px solid var(--border2)', borderRadius: 'var(--radius-md)', padding: '8px 16px', fontWeight: 500, ...style }}>
      {children}
    </button>
  )
}

function AddModal({ onClose, onSave, stages }) {
  const [form, setForm] = useState({ name: '', role: '', stage: 'applied', resume: '', notes: '', skills: '', education: '', experience_years: '', source: '' })
  const [extracting, setExtracting] = useState(false)
  const [extracted, setExtracted] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = () => {
    if (!form.name.trim() || !form.role.trim()) return alert('Name and role are required.')
    onSave(form)
  }

  const autoPopulate = async () => {
    if (!form.resume.trim()) return alert('Please paste a resume first.')
    setExtracting(true)
    setExtracted(false)
    const info = await extractResumeInfo(form.resume)
    if (info) {
      setForm(f => ({
        ...f,
        name: info.name || f.name,
        role: info.role || f.role,
        notes: info.notes || f.notes,
        skills: info.skills || f.skills,
        education: info.education || f.education,
        experience_years: info.experience_years ? String(info.experience_years) : f.experience_years,
      }))
      setExtracted(true)
    } else {
      alert('Could not extract info. Try adding more detail to the resume text.')
    }
    setExtracting(false)
  }

  return (
    <>
      <ModalHeader title="Add candidate" onClose={onClose} />
      <div style={{ padding: '4px 20px 20px' }}>

        <Field label="Resume / CV (paste text first)">
          <textarea value={form.resume} onChange={e => { set('resume', e.target.value); setExtracted(false) }} placeholder="Paste the full resume here — AI will auto-fill the fields below..." style={{ minHeight: 110 }} />
        </Field>

        <button onClick={autoPopulate} disabled={extracting} style={{ marginTop: 10, width: '100%', padding: '9px 16px', background: extracting ? 'var(--surface2)' : '#f0f4ff', border: '0.5px solid #c0d0f0', borderRadius: 'var(--radius-md)', color: '#2a5ccc', fontWeight: 500, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: extracting ? 'not-allowed' : 'pointer' }}>
          {extracting
            ? <><i className="ti ti-loader-2" style={{ fontSize: 15 }} aria-hidden="true"></i> Extracting info...</>
            : <><i className="ti ti-sparkles" style={{ fontSize: 15 }} aria-hidden="true"></i> Auto-fill from resume</>
          }
        </button>

        {extracted && (
          <div style={{ marginTop: 8, padding: '8px 12px', background: '#eaf3de', borderRadius: 'var(--radius-md)', fontSize: 12, color: '#3B6D11', display: 'flex', alignItems: 'center', gap: 6 }}>
            <i className="ti ti-circle-check" aria-hidden="true"></i> Fields filled from resume — review and edit below
          </div>
        )}

        <div style={{ borderTop: '0.5px solid var(--border)', margin: '16px 0 4px', paddingTop: 4 }}>
          <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Candidate details</div>
        </div>

        <Field label="Full name"><input type="text" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Jane Smith" /></Field>
        <Field label="Role / position"><input type="text" value={form.role} onChange={e => set('role', e.target.value)} placeholder="e.g. Software Engineer" /></Field>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Source">
            <select value={form.source} onChange={e => set('source', e.target.value)}>
              <option value="">Select source...</option>
              {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Stage">
            <select value={form.stage} onChange={e => set('stage', e.target.value)}>
              {stages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Years of experience"><input type="text" value={form.experience_years} onChange={e => set('experience_years', e.target.value)} placeholder="e.g. 5" /></Field>
        <Field label="Key skills"><input type="text" value={form.skills} onChange={e => set('skills', e.target.value)} placeholder="e.g. React, Python, SQL" /></Field>
        <Field label="Education"><input type="text" value={form.education} onChange={e => set('education', e.target.value)} placeholder="e.g. BSc Computer Science, NUS" /></Field>
        <Field label="Notes / summary"><textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Recruiter notes or AI summary..." style={{ minHeight: 60 }} /></Field>

        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <Btn primary onClick={save}>Add candidate</Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </div>
      </div>
    </>
  )
}

function ViewModal({ candidate, stages, onClose, onSave }) {
  const [tab, setTab] = useState('info')
  const [form, setForm] = useState({ role: candidate.role, stage: candidate.stage, resume: candidate.resume, notes: candidate.notes, skills: candidate.skills || '', education: candidate.education || '', experience_years: candidate.experience_years || '', source: candidate.source || '' })
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const autoPopulate = async () => {
    if (!form.resume.trim()) return alert('Please add resume text first.')
    setExtracting(true)
    const info = await extractResumeInfo(form.resume)
    if (info) {
      setForm(f => ({
        ...f,
        role: info.role || f.role,
        notes: info.notes || f.notes,
        skills: info.skills || f.skills,
        education: info.education || f.education,
        experience_years: info.experience_years ? String(info.experience_years) : f.experience_years,
      }))
    } else {
      alert('Could not extract info. Try adding more detail to the resume text.')
    }
    setExtracting(false)
  }

  const runAI = async (type) => {
    if (!form.resume) return setAiResult('No resume text. Add resume content in the Info tab first.')
    setAiLoading(true)
    setAiResult('')
    const prompts = {
      summary: `Summarize this candidate's profile in 3-4 concise sentences for a recruiter. Name: ${candidate.name}, Role: ${form.role}. Resume: ${form.resume}`,
      score: `Score this candidate's fit for the role of ${form.role} out of 10. List 3 strengths and 2 gaps. Be concise and specific. Resume: ${form.resume}`,
      questions: `Generate 5 targeted interview questions for ${candidate.name} applying for ${form.role}. Base them on their resume. Resume: ${form.resume}`,
    }
    try {
      const result = await callClaude(prompts[type])
      setAiResult(result)
    } catch { setAiResult('Error connecting to AI. Please try again.') }
    setAiLoading(false)
  }

  return (
    <>
      <ModalHeader title={candidate.name} onClose={onClose} />
      <div style={{ padding: '0 20px 20px' }}>
        <div style={{ display: 'flex', gap: 0, borderBottom: '0.5px solid var(--border)', margin: '0 0 16px' }}>
          {['info', 'ai analysis'].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ background: 'none', border: 'none', borderBottom: `2px solid ${tab === t ? '#4a7cdc' : 'transparent'}`, padding: '10px 14px', fontSize: 13, fontWeight: tab === t ? 500 : 400, color: tab === t ? 'var(--text)' : 'var(--text2)', marginBottom: -0.5, cursor: 'pointer', textTransform: 'capitalize' }}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'info' && (
          <>
            <Field label="Resume / CV">
              <textarea value={form.resume} onChange={e => set('resume', e.target.value)} style={{ minHeight: 100 }} placeholder="Paste resume text here..." />
            </Field>
            <button onClick={autoPopulate} disabled={extracting} style={{ marginTop: 8, marginBottom: 4, width: '100%', padding: '8px 16px', background: extracting ? 'var(--surface2)' : '#f0f4ff', border: '0.5px solid #c0d0f0', borderRadius: 'var(--radius-md)', color: '#2a5ccc', fontWeight: 500, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: extracting ? 'not-allowed' : 'pointer' }}>
              {extracting
                ? <><i className="ti ti-loader-2" style={{ fontSize: 15 }} aria-hidden="true"></i> Extracting...</>
                : <><i className="ti ti-sparkles" style={{ fontSize: 15 }} aria-hidden="true"></i> Re-extract from resume</>
              }
            </button>
            <Field label="Role"><input type="text" value={form.role} onChange={e => set('role', e.target.value)} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Source">
                <select value={form.source} onChange={e => set('source', e.target.value)}>
                  <option value="">Select source...</option>
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Stage">
                <select value={form.stage} onChange={e => set('stage', e.target.value)}>
                  {stages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </Field>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Years of experience"><input type="text" value={form.experience_years} onChange={e => set('experience_years', e.target.value)} placeholder="e.g. 5" /></Field>
              <Field label="Education"><input type="text" value={form.education} onChange={e => set('education', e.target.value)} /></Field>
            </div>
            <Field label="Key skills"><input type="text" value={form.skills} onChange={e => set('skills', e.target.value)} /></Field>
            <Field label="Notes"><textarea value={form.notes} onChange={e => set('notes', e.target.value)} style={{ minHeight: 60 }} /></Field>
            <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
              <Btn primary onClick={() => onSave(form)}>Save changes</Btn>
              <Btn onClick={onClose}>Cancel</Btn>
            </div>
          </>
        )}

        {tab === 'ai analysis' && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <Btn onClick={() => runAI('summary')}>Summarize profile</Btn>
              <Btn onClick={() => runAI('score')}>Score fit</Btn>
              <Btn onClick={() => runAI('questions')}>Interview questions</Btn>
            </div>
            <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-md)', padding: 14, minHeight: 80, fontSize: 13, lineHeight: 1.7, color: aiLoading ? 'var(--text3)' : 'var(--text)', whiteSpace: 'pre-wrap', fontStyle: aiLoading ? 'italic' : 'normal' }}>
              {aiLoading ? 'Thinking...' : aiResult || 'Select an action above to get AI insights.'}
            </div>
          </>
        )}
      </div>
    </>
  )
}

function EmailModal({ candidate, onClose }) {
  const [emailType, setEmailType] = useState(EMAIL_TYPES[0])
  const [company, setCompany] = useState('')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)

  const draft = async () => {
    setLoading(true)
    setResult('')
    const prompt = `Write a professional ${emailType.toLowerCase()} email to ${candidate.name} who applied for the ${candidate.role} position at ${company || 'our company'}. Keep it concise, warm, and professional. Include a subject line at the top prefixed with "Subject:".`
    try {
      setResult(await callClaude(prompt))
    } catch { setResult('Error generating email. Please try again.') }
    setLoading(false)
  }

  const copy = () => {
    navigator.clipboard.writeText(result).then(() => alert('Copied to clipboard!'))
  }

  return (
    <>
      <ModalHeader title={`Draft email — ${candidate.name}`} onClose={onClose} />
      <div style={{ padding: '4px 20px 20px' }}>
        <Field label="Email type">
          <select value={emailType} onChange={e => setEmailType(e.target.value)}>
            {EMAIL_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Your company name">
          <input type="text" value={company} onChange={e => setCompany(e.target.value)} placeholder="e.g. Acme Corp" />
        </Field>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <Btn primary onClick={draft}>Draft email</Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </div>
        {(result || loading) && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>Generated email</div>
            <div style={{ background: 'var(--surface2)', borderRadius: 'var(--radius-md)', padding: 14, fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap', color: loading ? 'var(--text3)' : 'var(--text)', fontStyle: loading ? 'italic' : 'normal' }}>
              {loading ? 'Drafting email...' : result}
            </div>
            {result && !loading && (
              <div style={{ marginTop: 10 }}>
                <Btn onClick={copy}><i className="ti ti-copy" style={{ marginRight: 4 }}></i> Copy to clipboard</Btn>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
