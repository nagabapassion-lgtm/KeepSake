import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Eye, Gift } from 'lucide-react'
import { useRepo } from '../lib/repository'
import type { PublicMeta, WrappedRecord } from '../types/wrapped'
import PhoneShell from '../components/shared/PhoneShell'
import WrappedExperience from '../components/viewer/WrappedExperience'
import PasscodeGate from '../components/viewer/PasscodeGate'
import ThemeScope from '../components/shared/ThemeScope'

type Phase = 'loading' | 'notfound' | 'gate' | 'owner' | 'ready'

export default function ViewerPage() {
  const { slug = '' } = useParams()
  const { repo } = useRepo()

  const [phase, setPhase] = useState<Phase>('loading')
  const [meta, setMeta] = useState<PublicMeta | null>(null)
  const [record, setRecord] = useState<WrappedRecord | null>(null)
  const [passcode, setPasscode] = useState<string | null>(null)

  // fetch public meta (never the payload) for real slugs
  useEffect(() => {
    let cancelled = false
    repo
      .getMeta(slug)
      .then(async (m) => {
        if (cancelled) return
        setMeta(m)
        if (!m.exists) {
          // owner-preview fallback: an unpublished/draft wrapped still opens
          // for its owner, so the studio's "open preview" always works
          try {
            const own = (await repo.list()).find((r) => r.slug === slug.toLowerCase())
            if (!cancelled && own) {
              setRecord(own)
              setPhase('owner')
              return
            }
          } catch {
            /* not the owner, or offline — fall through */
          }
          setPhase('notfound')
          return
        }
        if (m.requiresPasscode) setPhase('gate')
        else
          return repo.unlock(slug, null).then((res) => {
            if (cancelled) return
            if (res.payload) {
              setRecord({
                id: res.wrappedId ?? '',
                slug,
                friendName: m.friendName,
                status: 'published',
                hasPasscode: false,
                payload: res.payload,
                createdAt: '',
                updatedAt: '',
              })
              setPhase('ready')
            } else setPhase('notfound')
          })
      })
      .catch(() => !cancelled && setPhase('notfound'))
    return () => {
      cancelled = true
    }
  }, [slug, repo])

  if (phase === 'loading') {
    return (
      <PhoneShell>
        {/* the split, pre-theme — a mini floating pill like every act */}
        <div
          className="wv-page-bg flex h-full items-center justify-center"
          style={
            {
              '--wv-bg-top': '#1f3989',
              '--wv-bg-bottom': '#d7e4f4',
              '--wv-bg-bottom-2': '#dae9fd',
              '--wv-card': '#121a2c',
              '--wv-fg': '#f2f6ff',
            } as React.CSSProperties
          }
        >
          <div className="wv-float-card rounded-full px-5 py-2.5">
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-[#a4afc9]">loading…</p>
          </div>
        </div>
      </PhoneShell>
    )
  }

  if (phase === 'notfound') {
    return (
      <PhoneShell>
        <ThemeScope theme="aurora" className="flex h-full flex-col items-center justify-center gap-4 px-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)]">
            <Gift className="h-7 w-7 text-[var(--wv-accent)]" strokeWidth={1.5} />
          </div>
          <p className="text-lg font-semibold text-[var(--wv-fg)]">This keepsake isn&apos;t available.</p>
          <p className="text-xs font-medium leading-relaxed text-[var(--wv-muted)]">
            the link may be wrong, or it isn&apos;t published yet
          </p>
        </ThemeScope>
      </PhoneShell>
    )
  }

  if (phase === 'owner' && record) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <div className="flex flex-none items-center justify-center gap-2 bg-amber-300 px-4 py-1.5 text-center text-[12px] font-medium text-amber-950">
          <Eye className="h-3.5 w-3.5" />
          owner preview —{' '}
          {record.status === 'draft' ? 'still a draft, only you can open it' : 'you are seeing what your friend sees'}
        </div>
        <PhoneShell>
          <WrappedExperience record={record} mode="preview" />
        </PhoneShell>
      </div>
    )
  }

  if (phase === 'gate' && meta) {
    return (
      <PhoneShell>
        <ThemeScope theme={meta.theme} className="h-full">
          <PasscodeGate
            heroUrl={meta.heroPhoto}
            heroCaption={null}
            friendName={meta.friendName}
            teaser={meta.heroTeaser}
            year={2026}
            passcode={{
              onSubmit: async (code) => {
                try {
                  const res = await repo.unlock(slug, code)
                  if (res.payload) {
                    setPasscode(code)
                    setRecord({
                      id: res.wrappedId ?? '',
                      slug,
                      friendName: meta.friendName,
                      status: 'published',
                      hasPasscode: true,
                      payload: res.payload,
                      createdAt: '',
                      updatedAt: '',
                    })
                    setPhase('ready')
                    return true
                  }
                  return false
                } catch {
                  return false
                }
              },
            }}
          />
        </ThemeScope>
      </PhoneShell>
    )
  }

  if (phase === 'ready' && record) {
    return (
      <PhoneShell>
        <WrappedExperience
          record={record}
          mode="live"
          replyHandler={(message) => repo.submitReply(slug, passcode, message)}
        />
      </PhoneShell>
    )
  }

  return null
}
