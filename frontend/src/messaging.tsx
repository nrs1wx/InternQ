import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Check, CheckCheck, MessageCircle, Reply, Search, Send, X } from "lucide-react"
import { useApp } from "./api"
import { Avatar, Empty } from "./ui"

function dayKey(date: string) {
  return new Date(date).toLocaleDateString("en-CA")
}

export function MessagesPage() {
  const { id } = useParams()
  const { data, act, t, lang } = useApp()
  const [search, setSearch] = useState("")
  const [body, setBody] = useState("")
  const [reply, setReply] = useState<{ body: string; name: string } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [visible, setVisible] = useState(() => document.visibilityState === "visible" && document.hasFocus())
  const [readRetry, setReadRetry] = useState(0)
  const actRef = useRef(act)
  actRef.current = act
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const followBottom = useRef(true)
  const threads = [...data.threads].sort((a, b) =>
    (b.messages.at(-1)?.at || "").localeCompare(a.messages.at(-1)?.at || ""))
  const thread = threads.find(t => t.id === id)
  const unreadIds = thread?.messages.filter(m => m.sender_id !== data.actor.id && !m.read).map(m => m.id).join(",") || ""
  const lastMessage = thread?.messages.at(-1)?.id
  const locale = lang === "ru" ? "ru-RU" : "en-GB"

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible" && document.hasFocus())
    document.addEventListener("visibilitychange", update)
    window.addEventListener("focus", update)
    window.addEventListener("blur", update)
    return () => {
      document.removeEventListener("visibilitychange", update)
      window.removeEventListener("focus", update)
      window.removeEventListener("blur", update)
    }
  }, [])

  useEffect(() => {
    if (!id || !unreadIds || !visible) return
    let timer: number | undefined
    let cancelled = false
    void actRef.current("read_thread", { id, messages: unreadIds.split(",") }).catch(() => {
      if (!cancelled) timer = window.setTimeout(() => setReadRetry(n => n + 1), 5000)
    })
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [id, unreadIds, visible, readRetry])

  useEffect(() => {
    followBottom.current = true
    setBody(""); setReply(null); setFailed(null)
  }, [thread?.id])

  useLayoutEffect(() => {
    if (list.current && followBottom.current) list.current.scrollTop = list.current.scrollHeight
  }, [thread?.id, lastMessage])

  useEffect(() => {
    if (!input.current) return
    input.current.style.height = "auto"
    input.current.style.height = Math.min(input.current.scrollHeight, 160) + "px"
  }, [body])

  async function send(text: string) {
    if (!thread || !text.trim() || sending) return
    setSending(true)
    const content = text.trim()
    const message = reply ? `> ${reply.name}: ${reply.body.replace(/\n/g, " ").slice(0, 160)}\n\n${content}` : content
    setBody(""); setReply(null); setFailed(null)
    try {
      await act("message", { person: thread.other_id, body: message })
    } catch {
      setFailed(message)
    } finally { setSending(false) }
  }

  async function retry() {
    if (!thread || !failed || sending) return
    setSending(true)
    try { await act("message", { person: thread.other_id, body: failed }); setFailed(null) }
    catch { /* Keep the failed message available for retry. */ }
    finally { setSending(false) }
  }

  return <section className={`messenger ${id ? "show-chat" : "show-list"}`}>
    <aside className="messenger-sidebar">
      <h1>{t("Messages")}</h1>
      <label className="search-box"><Search size={17}/><input placeholder={t("Search conversations")} value={search} onChange={e => setSearch(e.target.value)}/></label>
      <div className="messenger-threads">
        {threads.filter(t => t.other.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(item => {
          const last = item.messages.at(-1)
          const unread = item.messages.filter(m => m.sender_id !== data.actor.id && !m.read).length
          return <Link key={item.id} className={`messenger-thread ${thread?.id === item.id ? "active" : ""}`} to={`/messaging/${item.id}`}>
            <Avatar name={item.other} photo={item.other_photo} size="lg"/>
            <span className="thread-preview"><strong>{item.other}</strong><small>{last?.body || t("Conversation")}</small></span>
            <span className="thread-meta"><span className="thread-meta-time">
              {last?.sender_id === data.actor.id && (last.read
                ? <CheckCheck className="message-read" size={15} aria-label={t("Read")}/>
                : <Check size={15} aria-label={t("Sent")}/>)}
              {last && <time>{new Date(last.at).toLocaleDateString(locale, { day: "numeric", month: "short" })}</time>}</span>
              {unread > 0 && <b>{unread}</b>}</span>
          </Link>
        })}
        {!threads.length && <p className="messenger-hint">{t("No conversations yet")}</p>}
      </div>
    </aside>
    <div className="messenger-chat">
      {thread ? <>
        <header className="messenger-header">
          <Link className="messenger-back icon-button" to="/messaging" aria-label={t("Back")}><ArrowLeft size={19}/></Link>
          <Avatar name={thread.other} photo={thread.other_photo}/>
          <Link to={`/in/${thread.other_id}`}><strong>{thread.other}</strong></Link>
        </header>
        <div className="messenger-history" ref={list} onScroll={e => {
          const el = e.currentTarget
          followBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}>
          {!thread.messages.length && <Empty title={t("No messages yet")}/>}
          {thread.messages.map((m, index) => {
            const mine = m.sender_id === data.actor.id
            const newDay = index === 0 || dayKey(m.at) !== dayKey(thread.messages[index - 1].at)
            return <div className="message-group" key={m.id}>
              {newDay && <div className="message-date">{new Date(m.at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</div>}
              <div className={`messenger-line ${mine ? "mine" : ""}`}>
                <div className="messenger-bubble"><p>{m.body}</p>
                  <span className="message-time">{new Date(m.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                    {mine && (m.read ? <CheckCheck className="message-read" size={16} aria-label={t("Read")}/> : <Check size={15} aria-label={t("Sent")}/>)}</span>
                </div>
                <button className="message-reply" aria-label={t("Reply")} onClick={() => {
                  setReply({ body: m.body, name: mine ? data.actor.name : thread.other }); input.current?.focus()
                }}><Reply size={16}/></button>
              </div>
            </div>
          })}
        </div>
        <div className="messenger-compose-area">
          {failed && <div className="failed-message"><span>{t("Message was not sent")}</span>
            <button onClick={() => void retry()} disabled={sending}>{t("Retry")}</button>
            <button aria-label={t("Dismiss")} onClick={() => setFailed(null)}><X size={15}/></button></div>}
          {reply && <div className="reply-preview"><span><strong>{t("Reply")} · {reply.name}</strong><small>{reply.body}</small></span>
            <button className="icon-button" aria-label={t("Cancel")} onClick={() => setReply(null)}><X size={16}/></button></div>}
          <form className="messenger-compose" onSubmit={e => { e.preventDefault(); void send(body) }}>
            <textarea ref={input} rows={1} value={body} maxLength={3500} placeholder={t("Write a message...")}
              onChange={e => setBody(e.target.value)} onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault(); void send(body)
                }
              }}/>
            <button className="button primary" disabled={!body.trim() || sending} aria-label={t("Send")}><Send size={18}/></button>
          </form>
        </div>
      </> : <div className="messenger-placeholder"><MessageCircle size={32}/><h2>{t("Select a conversation")}</h2></div>}
    </div>
  </section>
}
