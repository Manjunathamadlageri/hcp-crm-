import React, { useState, useRef, useEffect, useCallback } from "react";
import { api } from "./api/client";

// ---------- Constants ----------

const STATUS_META = {
  due: { label: "Action due", color: "#D98E3F" },
  scheduled: { label: "Scheduled", color: "#7A9B8A" },
  overdue: { label: "Overdue", color: "#B5483D" },
  none: { label: "No action set", color: "#9FA8AD" },
};

const AGENT_LABELS = {
  retrieval_agent: "Retrieval Agent",
  action_agent: "Action Agent",
  summarizer_agent: "Summarizer Agent",
  unknown: "Field Assistant",
};

// ---------- Helpers ----------

function classNames(...xs) {
  return xs.filter(Boolean).join(" ");
}

function initials(name) {
  return name
    .replace("Dr. ", "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(iso) {
  if (!iso) return "No visits yet";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// ---------- Components ----------

function Sidebar({ view, setView, hcps, backendStatus }) {
  const dueCount = hcps.filter((h) => h.status === "due" || h.status === "overdue").length;
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">RX</div>
        <div className="brand-text">
          <div className="brand-title">Rounds</div>
          <div className="brand-sub">Field Engagement</div>
        </div>
      </div>

      <nav className="nav">
        <button className={classNames("nav-item", view === "overview" && "active")} onClick={() => setView("overview")}>
          <span className="nav-label">Today's Rounds</span>
          {dueCount > 0 && <span className="nav-badge">{dueCount}</span>}
        </button>
        <button className={classNames("nav-item", view === "directory" && "active")} onClick={() => setView("directory")}>
          <span className="nav-label">HCP Directory</span>
        </button>
        <button className={classNames("nav-item", view === "assistant" && "active")} onClick={() => setView("assistant")}>
          <span className="nav-label">Field Assistant</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div className={classNames("backend-status", backendStatus)}>
          <span className="backend-dot" />
          {backendStatus === "connected" ? "Backend connected" : backendStatus === "checking" ? "Connecting..." : "Backend offline"}
        </div>
        <div className="rep-card">
          <div className="rep-avatar">MM</div>
          <div>
            <div className="rep-name">Manjunath M.</div>
            <div className="rep-territory">Bengaluru Territory</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function StatusPill({ status }) {
  const meta = STATUS_META[status] || STATUS_META.none;
  return (
    <span className="status-pill" style={{ "--pill-color": meta.color }}>
      <span className="status-dot" />
      {meta.label}
    </span>
  );
}

function HCPRow({ hcp, onSelect }) {
  return (
    <button className="hcp-row" onClick={() => onSelect(hcp)}>
      <div className="hcp-avatar">{initials(hcp.name)}</div>
      <div className="hcp-row-main">
        <div className="hcp-row-top">
          <span className="hcp-name">{hcp.name}</span>
          <span className="hcp-tier">Tier {hcp.tier}</span>
        </div>
        <div className="hcp-row-sub">{hcp.specialty} · {hcp.institution}</div>
        <div className="hcp-action">{hcp.next_action || "No action set"}</div>
      </div>
      <StatusPill status={hcp.status} />
    </button>
  );
}

function Skeleton() {
  return (
    <div className="hcp-list">
      {[1, 2, 3].map((i) => (
        <div className="hcp-row skeleton" key={i}>
          <div className="hcp-avatar skeleton-block" />
          <div className="hcp-row-main">
            <div className="skeleton-line" style={{ width: "40%" }} />
            <div className="skeleton-line" style={{ width: "60%" }} />
            <div className="skeleton-line" style={{ width: "50%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div className="error-banner">
      <div>
        <strong>Couldn't reach the backend.</strong>
        <div className="error-detail">{message}</div>
      </div>
      {onRetry && <button className="retry-btn" onClick={onRetry}>Retry</button>}
    </div>
  );
}

function Overview({ hcps, loading, error, onSelect, setView, onRetry }) {
  const sorted = [...hcps].sort((a, b) => {
    const order = { overdue: 0, due: 1, scheduled: 2, none: 3 };
    return (order[a.status] ?? 3) - (order[b.status] ?? 3);
  });

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="view">
      <header className="view-header">
        <div className="eyebrow">{today}</div>
        <h1 className="view-title">Today's Rounds</h1>
        <p className="view-sub">Live data from your CRM backend — prioritized by what needs attention first.</p>
      </header>

      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      {!error && (
        <>
          <div className="stat-row">
            <div className="stat-card">
              <div className="stat-num">{hcps.filter((h) => h.status === "overdue").length}</div>
              <div className="stat-label">Overdue</div>
            </div>
            <div className="stat-card">
              <div className="stat-num">{hcps.filter((h) => h.status === "due").length}</div>
              <div className="stat-label">Action due</div>
            </div>
            <div className="stat-card">
              <div className="stat-num">{hcps.filter((h) => h.status === "scheduled").length}</div>
              <div className="stat-label">Scheduled</div>
            </div>
            <div className="stat-card">
              <div className="stat-num">{hcps.length}</div>
              <div className="stat-label">Total in territory</div>
            </div>
          </div>

          <div className="section-label">Visit queue, by priority</div>
          {loading ? (
            <Skeleton />
          ) : hcps.length === 0 ? (
            <div className="empty-state">
              No HCPs yet. Run the seed script (<code>python -m app.seed</code>) or add one from the Directory.
            </div>
          ) : (
            <div className="hcp-list">
              {sorted.map((h) => (
                <HCPRow key={h.id} hcp={h} onSelect={onSelect} />
              ))}
            </div>
          )}

          <button className="assistant-cta" onClick={() => setView("assistant")}>
            Ask the field assistant to plan your week →
          </button>
        </>
      )}
    </div>
  );
}

function Directory({ hcps, loading, error, onSelect, onRetry, onCreate }) {
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", specialty: "", institution: "", tier: "B" });
  const [submitting, setSubmitting] = useState(false);

  const filtered = hcps.filter(
    (h) =>
      h.name.toLowerCase().includes(query.toLowerCase()) ||
      h.specialty.toLowerCase().includes(query.toLowerCase()) ||
      h.institution.toLowerCase().includes(query.toLowerCase())
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name || !form.specialty || !form.institution) return;
    setSubmitting(true);
    try {
      await onCreate(form);
      setForm({ name: "", specialty: "", institution: "", tier: "B" });
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="view">
      <header className="view-header">
        <div className="eyebrow">Territory roster</div>
        <h1 className="view-title">HCP Directory</h1>
        <p className="view-sub">Every healthcare professional in your assigned territory.</p>
      </header>

      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      <div className="directory-toolbar">
        <input
          className="search-input"
          placeholder="Search by name, specialty, or institution"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="add-hcp-btn" onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Cancel" : "+ Add HCP"}
        </button>
      </div>

      {showForm && (
        <form className="add-hcp-form" onSubmit={handleSubmit}>
          <input
            placeholder="Full name (e.g. Dr. Jane Lee)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            placeholder="Specialty"
            value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
            required
          />
          <input
            placeholder="Institution"
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
            required
          />
          <select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
            <option value="A">Tier A</option>
            <option value="B">Tier B</option>
            <option value="C">Tier C</option>
          </select>
          <button type="submit" disabled={submitting}>{submitting ? "Adding..." : "Add to roster"}</button>
        </form>
      )}

      {loading ? (
        <Skeleton />
      ) : (
        <div className="hcp-list">
          {filtered.map((h) => (
            <HCPRow key={h.id} hcp={h} onSelect={onSelect} />
          ))}
          {filtered.length === 0 && <div className="empty-state">No HCPs match "{query}".</div>}
        </div>
      )}
    </div>
  );
}

function HCPDetail({ hcp, onClose, onAskAbout, onAddNote }) {
  const [noteText, setNoteText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!hcp) return null;

  async function handleAddNote() {
    if (!noteText.trim()) return;
    setSubmitting(true);
    try {
      await onAddNote(hcp.id, noteText.trim());
      setNoteText("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div className="detail-panel" onClick={(e) => e.stopPropagation()}>
        <button className="detail-close" onClick={onClose}>×</button>
        <div className="detail-header">
          <div className="hcp-avatar large">{initials(hcp.name)}</div>
          <div>
            <h2 className="detail-name">{hcp.name}</h2>
            <div className="detail-sub">{hcp.specialty} · {hcp.institution}</div>
          </div>
        </div>

        <div className="detail-meta-row">
          <div className="detail-meta">
            <div className="detail-meta-label">Tier</div>
            <div className="detail-meta-val">{hcp.tier}</div>
          </div>
          <div className="detail-meta">
            <div className="detail-meta-label">Last visit</div>
            <div className="detail-meta-val">{formatDate(hcp.last_visit)}</div>
          </div>
          <div className="detail-meta">
            <div className="detail-meta-label">Status</div>
            <div className="detail-meta-val"><StatusPill status={hcp.status} /></div>
          </div>
        </div>

        <div className="detail-action-box">
          <div className="detail-meta-label">Next action</div>
          <div className="detail-action-text">{hcp.next_action || "Nothing scheduled"}</div>
        </div>

        <div className="section-label">Field notes</div>
        <div className="notes-list">
          {(hcp.notes || []).length === 0 && <div className="empty-state small">No notes logged yet.</div>}
          {(hcp.notes || []).map((n) => (
            <div className="note-item" key={n.id}>
              <div className="note-date">
                {formatDate(n.visit_date)}
                {n.created_by_agent && <span className="note-agent-tag"> · {AGENT_LABELS[n.created_by_agent] || n.created_by_agent}</span>}
              </div>
              <div className="note-summary">{n.summary}</div>
            </div>
          ))}
        </div>

        <div className="add-note-box">
          <textarea
            placeholder="Log a new visit note..."
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={2}
          />
          <button onClick={handleAddNote} disabled={submitting || !noteText.trim()}>
            {submitting ? "Saving..." : "Log note"}
          </button>
        </div>

        <button className="ask-assistant-btn" onClick={() => onAskAbout(hcp)}>
          Ask the field assistant about {hcp.name} →
        </button>
      </div>
    </div>
  );
}

function Assistant({ hcpContext, clearContext }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: hcpContext
        ? `Ready to help with ${hcpContext.name}. Ask about visit prep, follow-up drafts, or talking points.`
        : "I can help prioritize your territory, draft follow-ups, or prep for a visit. What do you need?",
      agent: null,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (hcpContext) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `Switched focus to ${hcpContext.name} (${hcpContext.specialty}). What do you need?`, agent: null },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hcpContext?.id]);

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim() };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);
    setError(null);
    try {
      const result = await api.chatWithAgent(userMsg.content, hcpContext?.id);
      setMessages((m) => [...m, { role: "assistant", content: result.reply, agent: result.agent_used }]);
    } catch (err) {
      setError(err.message);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "I hit an error reaching the agent backend. Check that the FastAPI server and GROQ_API_KEY are set up.", agent: null },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const suggestions = hcpContext
    ? ["Draft a follow-up email", "What should I cover next visit?", "Summarize our history"]
    : ["Plan my week", "Who's overdue for a visit?", "Draft a check-in email"];

  return (
    <div className="view assistant-view">
      <header className="view-header">
        <div className="eyebrow">Field Assistant · LangGraph multi-agent</div>
        <h1 className="view-title">Working notes</h1>
        <p className="view-sub">
          {hcpContext ? (
            <>Focused on <strong>{hcpContext.name}</strong>. <button className="link-btn" onClick={clearContext}>Clear focus</button></>
          ) : (
            "General territory assistant — select an HCP to focus the conversation."
          )}
        </p>
      </header>

      <div className="chat-window" ref={scrollRef}>
        {messages.map((m, i) => (
          <div key={i} className={classNames("chat-msg", m.role === "user" ? "from-rep" : "from-agent")}>
            {m.role === "assistant" && (
              <div className="chat-label">{m.agent ? AGENT_LABELS[m.agent] || m.agent : "Field note"}</div>
            )}
            <div className="chat-bubble">{m.content}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-msg from-agent">
            <div className="chat-label">Routing to agent...</div>
            <div className="chat-bubble loading">
              <span className="dot" /><span className="dot" /><span className="dot" />
            </div>
          </div>
        )}
      </div>

      <div className="suggestion-row">
        {suggestions.map((s) => (
          <button key={s} className="suggestion-chip" onClick={() => setInput(s)}>
            {s}
          </button>
        ))}
      </div>

      <div className="chat-input-row">
        <input
          className="chat-input"
          placeholder="Ask the field assistant..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button className="chat-send" onClick={send} disabled={loading}>
          Send
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState("overview");
  const [hcps, setHcps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [selectedHcpId, setSelectedHcpId] = useState(null);
  const [selectedHcpFull, setSelectedHcpFull] = useState(null);
  const [assistantContext, setAssistantContext] = useState(null);

  const loadHCPs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await api.health();
      setBackendStatus("connected");
      const data = await api.listHCPs();
      setHcps(data);
    } catch (err) {
      setBackendStatus("offline");
      setError(
        `${err.message}. Make sure the FastAPI server is running (uvicorn app.main:app --reload) at http://localhost:8000.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHCPs();
  }, [loadHCPs]);

  useEffect(() => {
    if (!selectedHcpId) {
      setSelectedHcpFull(null);
      return;
    }
    api.getHCP(selectedHcpId).then(setSelectedHcpFull).catch(() => setSelectedHcpFull(null));
  }, [selectedHcpId]);

  async function handleCreate(form) {
    const created = await api.createHCP({ ...form, status: "none", next_action: "" });
    setHcps((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
  }

  async function handleAddNote(hcpId, summary) {
    await api.addNote(hcpId, summary);
    const refreshed = await api.getHCP(hcpId);
    setSelectedHcpFull(refreshed);
    loadHCPs();
  }

  function handleAskAbout(hcp) {
    setAssistantContext(hcp);
    setSelectedHcpId(null);
    setView("assistant");
  }

  return (
    <div className="app-shell">
      <style>{CSS}</style>
      <Sidebar view={view} setView={setView} hcps={hcps} backendStatus={backendStatus} />
      <main className="main-area">
        {view === "overview" && (
          <Overview hcps={hcps} loading={loading} error={error} onSelect={(h) => setSelectedHcpId(h.id)} setView={setView} onRetry={loadHCPs} />
        )}
        {view === "directory" && (
          <Directory hcps={hcps} loading={loading} error={error} onSelect={(h) => setSelectedHcpId(h.id)} onRetry={loadHCPs} onCreate={handleCreate} />
        )}
        {view === "assistant" && <Assistant hcpContext={assistantContext} clearContext={() => setAssistantContext(null)} />}
      </main>
      <HCPDetail
        hcp={selectedHcpFull}
        onClose={() => setSelectedHcpId(null)}
        onAskAbout={handleAskAbout}
        onAddNote={handleAddNote}
      />
    </div>
  );
}

// ---------- Styles ----------

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Inter:wght@400;500;600;700&display=swap');

* { box-sizing: border-box; }

.app-shell {
  display: flex;
  min-height: 100vh;
  background: #F7F5F0;
  font-family: 'Inter', sans-serif;
  color: #1A1F23;
}

/* Sidebar */
.sidebar {
  width: 240px;
  background: #0F2C3F;
  color: #F7F5F0;
  display: flex;
  flex-direction: column;
  padding: 28px 18px;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  height: 100vh;
}
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 36px; padding: 0 6px; }
.brand-mark {
  width: 36px; height: 36px; border-radius: 8px;
  background: #D98E3F; color: #0F2C3F;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Source Serif 4', serif; font-weight: 700; font-size: 15px;
}
.brand-title { font-family: 'Source Serif 4', serif; font-size: 18px; font-weight: 600; line-height: 1.1; }
.brand-sub { font-size: 11px; color: #9FB3BF; letter-spacing: 0.04em; text-transform: uppercase; margin-top: 2px; }

.nav { display: flex; flex-direction: column; gap: 4px; flex: 1; }
.nav-item {
  display: flex; align-items: center; justify-content: space-between;
  background: transparent; border: none; color: #C9D6DC;
  text-align: left; padding: 11px 14px; border-radius: 8px;
  font-size: 14px; font-weight: 500; cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
  font-family: 'Inter', sans-serif;
}
.nav-item:hover { background: rgba(255,255,255,0.06); color: #fff; }
.nav-item.active { background: #18415A; color: #fff; }
.nav-badge {
  background: #D98E3F; color: #0F2C3F; font-size: 11px; font-weight: 700;
  border-radius: 999px; padding: 2px 7px; min-width: 18px; text-align: center;
}

.sidebar-footer { border-top: 1px solid rgba(255,255,255,0.1); padding-top: 16px; display: flex; flex-direction: column; gap: 12px; }
.backend-status { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #9FB3BF; padding: 0 6px; }
.backend-dot { width: 7px; height: 7px; border-radius: 50%; background: #9FA8AD; flex-shrink: 0; }
.backend-status.connected .backend-dot { background: #7A9B8A; }
.backend-status.offline .backend-dot { background: #C2564A; }
.rep-card { display: flex; align-items: center; gap: 10px; padding: 0 6px; }
.rep-avatar {
  width: 32px; height: 32px; border-radius: 50%; background: #7A9B8A; color: #0F2C3F;
  display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700;
  flex-shrink: 0;
}
.rep-name { font-size: 13px; font-weight: 600; }
.rep-territory { font-size: 11px; color: #9FB3BF; }

/* Main area */
.main-area { flex: 1; padding: 44px 56px; max-width: 880px; }
.view-header { margin-bottom: 28px; }
.eyebrow { font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: #7A9B8A; margin-bottom: 8px; }
.view-title { font-family: 'Source Serif 4', serif; font-size: 34px; font-weight: 700; margin: 0 0 8px; color: #0F2C3F; }
.view-sub { font-size: 15px; color: #5C6B72; margin: 0; line-height: 1.5; }
.link-btn { background: none; border: none; color: #D98E3F; font-weight: 600; cursor: pointer; padding: 0; font-size: 14px; text-decoration: underline; }

.error-banner {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  background: #FCEEEA; border: 1px solid #E6B8AC; border-radius: 10px;
  padding: 14px 16px; margin-bottom: 24px; font-size: 13.5px; color: #8A3B2C;
}
.error-detail { font-size: 12.5px; color: #A0584A; margin-top: 3px; }
.retry-btn {
  background: #8A3B2C; color: #fff; border: none; padding: 8px 16px;
  border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer; flex-shrink: 0;
}

.stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 36px; }
.stat-card { background: #fff; border: 1px solid #E5E0D5; border-radius: 10px; padding: 16px 18px; }
.stat-num { font-family: 'Source Serif 4', serif; font-size: 28px; font-weight: 700; color: #0F2C3F; }
.stat-label { font-size: 12px; color: #7A8A90; margin-top: 2px; }

.section-label { font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: #7A8A90; margin: 0 0 12px; }

.hcp-list { display: flex; flex-direction: column; gap: 8px; }
.hcp-row {
  display: flex; align-items: center; gap: 14px;
  background: #fff; border: 1px solid #E5E0D5; border-radius: 10px;
  padding: 14px 16px; text-align: left; cursor: pointer; width: 100%;
  transition: border-color 0.15s ease, transform 0.1s ease;
  font-family: 'Inter', sans-serif;
}
.hcp-row:hover { border-color: #7A9B8A; transform: translateY(-1px); }
.hcp-row.skeleton { cursor: default; pointer-events: none; }
.skeleton-block { background: #EAE6DB; }
.skeleton-line { height: 10px; background: #EAE6DB; border-radius: 4px; margin: 6px 0; }
.hcp-avatar {
  width: 42px; height: 42px; border-radius: 50%; background: #0F2C3F; color: #fff;
  display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700;
  flex-shrink: 0; font-family: 'Source Serif 4', serif;
}
.hcp-avatar.large { width: 56px; height: 56px; font-size: 18px; }
.hcp-row-main { flex: 1; min-width: 0; }
.hcp-row-top { display: flex; align-items: baseline; gap: 8px; }
.hcp-name { font-weight: 600; font-size: 14.5px; color: #0F2C3F; }
.hcp-tier { font-size: 11px; color: #9FA8AD; font-weight: 600; }
.hcp-row-sub { font-size: 12.5px; color: #7A8A90; margin-top: 1px; }
.hcp-action { font-size: 13px; color: #4A5559; margin-top: 5px; }

.status-pill {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; font-weight: 600; color: var(--pill-color);
  white-space: nowrap; flex-shrink: 0;
}
.status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pill-color); }

.assistant-cta {
  margin-top: 28px; background: #0F2C3F; color: #fff; border: none;
  padding: 13px 20px; border-radius: 8px; font-size: 14px; font-weight: 600;
  cursor: pointer; font-family: 'Inter', sans-serif; transition: background 0.15s ease;
}
.assistant-cta:hover { background: #18415A; }

.directory-toolbar { display: flex; gap: 10px; margin-bottom: 16px; }
.search-input {
  flex: 1; padding: 12px 16px; border-radius: 8px; border: 1px solid #E5E0D5;
  font-size: 14px; font-family: 'Inter', sans-serif; background: #fff;
}
.search-input:focus { outline: 2px solid #7A9B8A; outline-offset: 1px; }
.add-hcp-btn {
  background: #fff; border: 1px solid #0F2C3F; color: #0F2C3F; font-weight: 600;
  padding: 0 18px; border-radius: 8px; cursor: pointer; font-size: 14px;
  font-family: 'Inter', sans-serif;
}
.add-hcp-btn:hover { background: #0F2C3F; color: #fff; }

.add-hcp-form {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
  background: #fff; border: 1px solid #E5E0D5; border-radius: 10px;
  padding: 16px; margin-bottom: 20px;
}
.add-hcp-form input, .add-hcp-form select {
  padding: 10px 12px; border-radius: 6px; border: 1px solid #E5E0D5;
  font-size: 13.5px; font-family: 'Inter', sans-serif;
}
.add-hcp-form button {
  grid-column: span 2; background: #D98E3F; color: #0F2C3F; border: none;
  padding: 10px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 14px;
}
.add-hcp-form button:disabled { opacity: 0.6; cursor: not-allowed; }

.empty-state { color: #9FA8AD; font-size: 14px; padding: 24px 0; text-align: center; }
.empty-state.small { padding: 8px 0; font-size: 13px; }

/* Detail overlay */
.detail-overlay {
  position: fixed; inset: 0; background: rgba(15,44,63,0.45);
  display: flex; justify-content: flex-end; z-index: 50;
  animation: fadeIn 0.15s ease;
}
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.detail-panel {
  background: #F7F5F0; width: 420px; max-width: 92vw; height: 100%;
  overflow-y: auto; padding: 32px 28px; position: relative;
  box-shadow: -8px 0 24px rgba(0,0,0,0.12);
  animation: slideIn 0.2s ease;
}
@keyframes slideIn { from { transform: translateX(24px); opacity: 0.6; } to { transform: translateX(0); opacity: 1; } }
.detail-close {
  position: absolute; top: 20px; right: 20px; background: none; border: none;
  font-size: 22px; color: #7A8A90; cursor: pointer; line-height: 1;
}
.detail-header { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; margin-top: 8px; }
.detail-name { font-family: 'Source Serif 4', serif; font-size: 22px; margin: 0; color: #0F2C3F; }
.detail-sub { font-size: 13px; color: #7A8A90; margin-top: 2px; }

.detail-meta-row { display: flex; gap: 18px; margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid #E5E0D5; }
.detail-meta-label { font-size: 11px; color: #9FA8AD; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; margin-bottom: 4px; }
.detail-meta-val { font-size: 14px; font-weight: 600; color: #1A1F23; }

.detail-action-box { background: #FBF1E4; border: 1px solid #EEDDBE; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; }
.detail-action-text { font-size: 14px; color: #1A1F23; margin-top: 3px; font-weight: 500; }

.notes-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
.note-item { border-left: 2px solid #D9D2C0; padding-left: 12px; }
.note-date { font-size: 11.5px; color: #9FA8AD; font-weight: 600; margin-bottom: 2px; }
.note-agent-tag { color: #7A9B8A; }
.note-summary { font-size: 13.5px; color: #3A4347; line-height: 1.45; }

.add-note-box { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
.add-note-box textarea {
  padding: 10px 12px; border-radius: 8px; border: 1px solid #E5E0D5; font-size: 13.5px;
  font-family: 'Inter', sans-serif; resize: vertical;
}
.add-note-box button {
  align-self: flex-end; background: #0F2C3F; color: #fff; border: none;
  padding: 8px 16px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer;
}
.add-note-box button:disabled { opacity: 0.6; cursor: not-allowed; }

.ask-assistant-btn {
  width: 100%; background: #0F2C3F; color: #fff; border: none; padding: 13px;
  border-radius: 8px; font-size: 13.5px; font-weight: 600; cursor: pointer;
  font-family: 'Inter', sans-serif;
}
.ask-assistant-btn:hover { background: #18415A; }

/* Assistant chat */
.assistant-view { display: flex; flex-direction: column; height: calc(100vh - 88px); }
.chat-window {
  flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 16px;
  padding: 4px 4px 16px; margin-bottom: 8px;
}
.chat-msg { display: flex; flex-direction: column; max-width: 78%; }
.chat-msg.from-rep { align-self: flex-end; align-items: flex-end; }
.chat-msg.from-agent { align-self: flex-start; align-items: flex-start; }
.chat-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #7A9B8A; font-weight: 700; margin-bottom: 4px; padding-left: 2px; }
.chat-bubble {
  padding: 12px 15px; border-radius: 12px; font-size: 14px; line-height: 1.5;
  white-space: pre-wrap;
}
.from-rep .chat-bubble { background: #0F2C3F; color: #fff; border-radius: 12px 12px 4px 12px; }
.from-agent .chat-bubble { background: #fff; border: 1px solid #E5E0D5; color: #1A1F23; border-radius: 4px 12px 12px 12px; font-family: 'Source Serif 4', serif; }
.chat-bubble.loading { display: flex; gap: 4px; padding: 16px 18px; }
.dot { width: 6px; height: 6px; background: #B7C2C7; border-radius: 50%; animation: bounce 1.2s infinite ease-in-out; }
.dot:nth-child(2) { animation-delay: 0.15s; }
.dot:nth-child(3) { animation-delay: 0.3s; }
@keyframes bounce { 0%, 80%, 100% { transform: translateY(0); opacity: 0.5; } 40% { transform: translateY(-4px); opacity: 1; } }

.suggestion-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.suggestion-chip {
  background: #fff; border: 1px solid #E5E0D5; border-radius: 999px;
  padding: 7px 14px; font-size: 12.5px; color: #4A5559; cursor: pointer;
  font-family: 'Inter', sans-serif; transition: border-color 0.15s ease;
}
.suggestion-chip:hover { border-color: #7A9B8A; color: #0F2C3F; }

.chat-input-row { display: flex; gap: 10px; }
.chat-input {
  flex: 1; padding: 13px 16px; border-radius: 10px; border: 1px solid #E5E0D5;
  font-size: 14px; font-family: 'Inter', sans-serif; background: #fff;
}
.chat-input:focus { outline: 2px solid #7A9B8A; outline-offset: 1px; }
.chat-send {
  background: #D98E3F; color: #0F2C3F; border: none; padding: 0 22px;
  border-radius: 10px; font-weight: 700; font-size: 14px; cursor: pointer;
  font-family: 'Inter', sans-serif; transition: opacity 0.15s ease;
}
.chat-send:disabled { opacity: 0.5; cursor: not-allowed; }
.chat-send:hover:not(:disabled) { opacity: 0.88; }

@media (max-width: 720px) {
  .app-shell { flex-direction: column; }
  .sidebar { width: 100%; height: auto; position: relative; flex-direction: row; align-items: center; padding: 14px 16px; }
  .brand { margin-bottom: 0; }
  .nav { flex-direction: row; }
  .sidebar-footer { display: none; }
  .main-area { padding: 24px 18px; max-width: 100%; }
  .stat-row { grid-template-columns: repeat(2, 1fr); }
  .detail-panel { width: 100%; }
  .add-hcp-form { grid-template-columns: 1fr; }
  .add-hcp-form button { grid-column: span 1; }
}
`;
