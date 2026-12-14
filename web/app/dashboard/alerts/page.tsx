"use client"

import Link from "next/link"

import { CheckIcon, MailIcon, CopyIcon, DownloadIcon, LinkIcon, Loader2Icon, SendIcon, Trash2Icon, XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { EndTag, PageHeader, Panel, SideTag, Tag } from "@/components/dash/bits"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { useNihility } from "@/lib/client/store"
import { hourLabel } from "@/lib/rules"
import { formatDay } from "@/lib/rules"

function TelegramPanel() {
  const status = useNihility((s) => s.status)
  const profile = useNihility((s) => s.profile)
  const link = useNihility((s) => s.telegramLink)
  const unlink = useNihility((s) => s.telegramUnlink)
  const refresh = useNihility((s) => s.refresh)
  const busy = useNihility((s) => Boolean(s.busy.tg))
  const testing = useNihility((s) => Boolean(s.busy.tgtest))
  const sendTest = useNihility((s) => s.telegramTest)
  const [waiting, setWaiting] = useState(false)
  const poll = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => {
    if (poll.current) clearInterval(poll.current)
  }, [])
  useEffect(() => {
    if (waiting && profile?.telegram.linked) {
      setWaiting(false)
      if (poll.current) clearInterval(poll.current)
      toast.add({ title: "Telegram connected", type: "success" })
    }
  }, [waiting, profile?.telegram.linked])

  async function connect() {
    const tab = window.open("", "_blank")
    try {
      const url = await link()
      if (tab) tab.location.href = url
      else window.location.href = url
      setWaiting(true)
      let n = 0
      if (poll.current) clearInterval(poll.current)
      poll.current = setInterval(() => {
        n += 1
        void refresh()
        if (n > 40 && poll.current) {
          clearInterval(poll.current)
          setWaiting(false)
        }
      }, 3000)
    } catch (err) {
      tab?.close()
      toast.add({ title: "Could not start the link", description: (err as Error).message, type: "error" })
    }
  }

  if (!status) return <Panel title="Telegram"><p className="text-sm text-muted-foreground">Reading status</p></Panel>
  if (!status.telegram.configured || !status.telegram.username) {
    return (
      <Panel title="Telegram">
        <p className="text-sm">The bot is not connected on this deployment yet, so nothing can be sent.</p>
        <p className="text-sm text-muted-foreground">Your reasons are saved and checked every day; alerts start the moment the bot is switched on.</p>
      </Panel>
    )
  }
  if (profile?.telegram.linked) {
    return (
      <Panel title="Telegram">
        <p className="text-sm">
          Connected{profile.telegram.username ? ` as @${profile.telegram.username}` : ""} since {formatDay(profile.telegram.linkedAt)}. Messages come from @{status.telegram.username}.
        </p>
        <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={testing}
          onClick={async () => {
            try {
              await sendTest()
              toast.add({ title: "Test message sent", description: "Check Telegram.", type: "success" })
            } catch (err) {
              toast.add({ title: "Not sent", description: (err as Error).message, type: "error" })
            }
          }}
        >
          {testing ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
          Send a test message
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            try {
              await unlink()
              toast.add({ title: "Telegram disconnected", type: "info" })
            } catch (err) {
              toast.add({ title: "Not disconnected", description: (err as Error).message, type: "error" })
            }
          }}
        >
          Disconnect
        </Button>
        </div>
      </Panel>
    )
  }
  return (
    <Panel title="Telegram">
      <p className="text-sm text-muted-foreground">Opens @{status.telegram.username} with a one-time code. Press Start there and this page picks it up.</p>
      <Button className="w-fit" onClick={connect} disabled={waiting}>
        {waiting ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
        {waiting ? "Waiting for Start in Telegram" : "Connect Telegram"}
      </Button>
    </Panel>
  )
}

function EmailPanel() {
  const email = useNihility((s) => s.profile?.email)
  const configured = useNihility((s) => s.status?.email.configured)
  const busy = useNihility((s) => Boolean(s.busy.email))
  const testing = useNihility((s) => Boolean(s.busy.emailtest))
  const setEmail = useNihility((s) => s.setEmail)
  const removeEmail = useNihility((s) => s.removeEmail)
  const emailTest = useNihility((s) => s.emailTest)
  const [value, setValue] = useState("")
  const [editing, setEditing] = useState(false)
  // email is planned: the panel appears only once the server has a sending account
  if (email === undefined || !configured) return null
  const run = async (fn: () => Promise<void>, done: { title: string; description?: string }) => {
    try {
      await fn()
      toast.add({ ...done, type: "success" })
    } catch (err) {
      toast.add({ title: "Not done", description: (err as Error).message, type: "error" })
    }
  }
  const form = (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => setEmail(value.trim()), { title: "Confirmation sent", description: `Open the link we sent to ${value.trim()}.` }).then(() => setEditing(false))
      }}
    >
      <Input type="email" required value={value} onChange={(e) => setValue(e.target.value)} placeholder="you@example.com" aria-label="Email address" autoComplete="email" className="bg-background" />
      <Button type="submit" disabled={busy || !value.trim()}>
        {busy ? <Loader2Icon className="animate-spin" /> : <MailIcon />}
        Send confirmation link
      </Button>
    </form>
  )
  return (
    <Panel title="Email">
      {!email || editing ? (
        <>
          <p className="text-sm text-muted-foreground">The same alerts as Telegram, by email. We send one link first; nothing else arrives until you open it.</p>
          {form}
        </>
      ) : email.confirmed ? (
        <>
          <p className="text-sm">
            Alerts go to <span className="font-medium">{email.address}</span>.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={testing} onClick={() => run(emailTest, { title: "Test email sent", description: "Check your inbox, and spam the first time." })}>
              {testing ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
              Send a test email
            </Button>
            <Button variant="ghost" onClick={() => (setValue(email.address), setEditing(true))}>
              Change address
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => run(removeEmail, { title: "Email alerts off" })}>
              Stop emails
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Waiting for you to open the link sent to <span className="font-medium">{email.address}</span>. Check spam if it is not there in a minute.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => run(() => setEmail(email.address), { title: "Sent again" })}>
              Send the link again
            </Button>
            <Button variant="ghost" onClick={() => (setValue(email.address), setEditing(true))}>
              Use another address
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => run(removeEmail, { title: "Removed" })}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Panel>
  )
}

/** The confirm and unsubscribe links land here with ?email=…; say what happened once. */
function EmailOutcome() {
  const refresh = useNihility((s) => s.refresh)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("email")
    if (!q) return
    const msg: Record<string, [string, "success" | "error" | "info"]> = {
      confirmed: ["Email alerts are on", "success"],
      invalid: ["That link is used or expired. Ask for a new one below.", "error"],
      error: ["Could not confirm right now. Try the link again.", "error"],
    }
    const m = msg[q]
    if (m) toast.add({ title: m[0], type: m[1] })
    history.replaceState(null, "", location.pathname)
    void refresh()
  }, [refresh])
  return null
}

function SettingsPanel() {
  const settings = useNihility((s) => s.profile?.settings)
  const save = useNihility((s) => s.saveSettings)
  if (!settings) return null
  const tz = settings.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const update = async (patch: Partial<typeof settings>) => {
    try {
      await save(patch)
    } catch (err) {
      toast.add({ title: "Not saved", description: (err as Error).message, type: "error" })
    }
  }
  const MODES = [
    { v: "changes", label: "When something changed", hint: "Nothing is sent on a quiet day." },
    { v: "weekly", label: "Mondays", hint: "A summary every Monday, plus backers leaving on the day it happens." },
    { v: "off", label: "Off", hint: "Only ends, and the extras you switch on below." },
  ] as const
  const mode = MODES.find((m) => m.v === settings.digest) ?? MODES[0]
  return (
    <Panel title="When you hear from Nihility">
      <div className="flex flex-col gap-1 rounded-lg bg-muted/60 p-3 text-sm">
        <span>
          <span className="font-medium">Right away:</span> when a reason you hold ends or reads live again.
        </span>
        <span>
          <span className="font-medium">At {hourLabel(settings.hour)} your time</span> <span className="text-muted-foreground">({tz})</span>: one round-up,{" "}
          {settings.digest === "changes" ? "only on days something changed" : settings.digest === "weekly" ? "a full summary on Mondays and backers leaving on other days" : "only if backers leaving, a followed move or a reminder is waiting"}.
        </span>
        <span className="text-muted-foreground">Nothing else, and never the same news twice.</span>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <span className="text-sm">Round-up</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Round-up">
          {MODES.map((m) => (
            <Button key={m.v} size="sm" variant={settings.digest === m.v ? "default" : "outline"} role="radio" aria-checked={settings.digest === m.v} onClick={() => update({ digest: m.v })}>
              {m.label}
            </Button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">{mode.hint}</span>
      </div>

      <label className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm">Round-up time</span>
          <span className="text-xs text-muted-foreground">Backers leaving, followed moves and reminders wait for this hour</span>
        </span>
        <select
          value={settings.hour}
          onChange={(e) => update({ hour: Number(e.target.value) })}
          aria-label="Round-up time"
          className="h-9 rounded-lg border bg-background px-3 text-sm"
        >
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-start justify-between gap-4 border-t pt-4">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm">Backers leaving</span>
          <span className="text-xs text-muted-foreground">A quarter or more of the traders on a reason’s side closed or flipped in a day. Traders often leave when a reason plays out, so it means exits, not that the reason failed</span>
        </span>
        <Switch checked={settings.earlyWarnings} onCheckedChange={(v) => update({ earlyWarnings: Boolean(v) })} aria-label="Backers leaving" />
      </label>
      <label className="flex items-start justify-between gap-4 border-t pt-4">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm">Moves by traders you follow</span>
          <span className="text-xs text-muted-foreground">Opens, adds, trims and closes since the last round-up</span>
        </span>
        <Switch checked={settings.followMoves} onCheckedChange={(v) => update({ followMoves: Boolean(v) })} aria-label="Moves by traders you follow" />
      </label>
    </Panel>
  )
}

function FollowsPanel() {
  const follows = useNihility((s) => s.profile?.follows)
  const unfollow = useNihility((s) => s.unfollow)
  if (!follows) return null
  return (
    <Panel title={`Traders you follow (${follows.length})`}>
      {follows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Follow a trader from a reason’s backer list or the scoreboard.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {follows.map((f) => (
            <li key={f.traderId} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <Link href={`/dashboard/trader/${f.traderId}`} className="text-sm font-medium hover:underline hover:underline-offset-4">
                {f.traderName}
              </Link>
              <Button size="icon-sm" variant="ghost" aria-label={`Unfollow ${f.traderName}`} onClick={() => unfollow(f.traderId).catch((e) => toast.add({ title: "Not changed", description: (e as Error).message, type: "error" }))}>
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function DataPanel() {
  const exportData = useNihility((s) => s.exportData)
  const deleteAll = useNihility((s) => s.deleteAll)
  const [confirm, setConfirm] = useState(false)
  return (
    <Panel title="Your data">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => exportData().catch((e) => toast.add({ title: "Export failed", description: (e as Error).message, type: "error" }))}>
          <DownloadIcon />
          Download as JSON
        </Button>
        {confirm ? (
          <Button
            variant="destructive"
            size="sm"
            onClick={async () => {
              try {
                await deleteAll()
                setConfirm(false)
                toast.add({ title: "Everything deleted", description: "You start fresh with a new key.", type: "info" })
              } catch (e) {
                toast.add({ title: "Not deleted", description: (e as Error).message, type: "error" })
              }
            }}
          >
            <Trash2Icon />
            Yes, delete everything
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirm(true)}>
            Delete everything
          </Button>
        )}
      </div>
    </Panel>
  )
}

function KeyPanel() {
  const key = useNihility((s) => s.key)
  const restore = useNihility((s) => s.restoreKey)
  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [value, setValue] = useState("")
  return (
    <Panel title="Your key">
      <p className="text-sm text-muted-foreground">Nihility has no accounts. This key in your browser is what your holdings and reasons are saved under. Keep a copy to open them on another device.</p>
      <div className="flex gap-2">
        <Input readOnly value={key ?? ""} aria-label="Your key" className="num bg-background text-xs" />
        <Button
          variant="outline"
          size="icon"
          aria-label="Copy your key"
          disabled={!key}
          onClick={async () => {
            await navigator.clipboard.writeText(key ?? "")
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="w-fit"
        disabled={!key}
        onClick={async () => {
          await navigator.clipboard.writeText(`${location.origin}/dashboard#key=${key}`)
          setLinkCopied(true)
          setTimeout(() => setLinkCopied(false), 1500)
        }}
      >
        {linkCopied ? <CheckIcon /> : <LinkIcon />}
        {linkCopied ? "Link copied" : "Copy a link that opens your list on another device"}
      </Button>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await restore(value)
            setValue("")
            toast.add({ title: "Key restored", type: "success" })
          } catch (err) {
            toast.add({ title: "Not restored", description: (err as Error).message, type: "error" })
          }
        }}
      >
        <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Paste a key from another device" aria-label="Restore a key" className="bg-background" />
        <Button type="submit" variant="secondary" disabled={!value.trim()}>
          Use it
        </Button>
      </form>
    </Panel>
  )
}

export default function AlertsPage() {
  const profile = useNihility((s) => s.profile)
  const status = useNihility((s) => s.status)
  const adoptions = profile?.adoptions ?? []
  return (
    <>
      <PageHeader title="Alerts" sentence="A message the moment a reason you hold ends or reads live again. Everything else in one round-up at the hour you pick, and only when something changed." />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <EmailOutcome />
          <TelegramPanel />
          <EmailPanel />
          <SettingsPanel />
          <Panel title={`Followed reasons (${adoptions.length})`}>
            {adoptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing followed yet. Pick a reason on any holding.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {adoptions.map((a) => (
                  <li key={a.thesisId} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <a href={`/dashboard/reason/${a.thesisId}`} className="text-sm leading-snug font-medium hover:underline hover:underline-offset-4">
                      {a.title}
                    </a>
                    <div className="flex flex-wrap items-center gap-2">
                      <SideTag side={a.side} />
                      {a.lastState === "ended" ? <EndTag reason={a.lastReason} at={a.lastEndAt} /> : <Tag>Live</Tag>}
                      <span className="text-xs text-muted-foreground">Checked {a.checkedAt ? formatDay(a.checkedAt) : "not yet"}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="How it decides">
            <ul className="flex list-disc flex-col gap-2 ps-4 text-sm text-muted-foreground">
              <li>The end is Centaur’s published verdict, never a guess of ours.</li>
              <li>A short-term reason ending does not message someone whose own reason is long term.</li>
              <li>Each event is sent once; a repeat delivery is ignored.</li>
            </ul>
          </Panel>
          <Panel title="Feeds">
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">End notices from Centaur</dt>
                <dd>{status ? (status.webhook.lastDelivery ? `last ${formatDay(status.webhook.lastDelivery)}` : status.webhook.secretSet ? "none received yet" : "not registered") : "–"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Daily re-read</dt>
                <dd>{status ? (status.dailyRun.lastRun ? `last ${formatDay(status.dailyRun.lastRun)}` : "not run yet") : "–"}</dd>
              </div>
            </dl>
          </Panel>
          <FollowsPanel />
          <KeyPanel />
          <DataPanel />
        </div>
      </div>
    </>
  )
}
