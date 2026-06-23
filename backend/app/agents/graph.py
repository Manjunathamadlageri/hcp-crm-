"""
Multi-agent system built with LangGraph, running on Groq's gemma2-9b-it.

Three specialized agents, coordinated through a single graph:

  1. retrieval_agent  -> answers questions about HCP data already in the DB
  2. action_agent      -> drafts CRM actions (follow-up emails, visit prep, next steps)
  3. summarizer_agent  -> condenses visit history into a short brief

A lightweight router node looks at the incoming message and the optional
HCP context, decides which specialist should handle it, and that agent
produces the final reply. State is shared across the graph via HCPAgentState.

Run requirements:
    pip install langgraph langchain-groq
    export GROQ_API_KEY=your_key_here
"""
import os
from typing import TypedDict, Optional, Literal
from langgraph.graph import StateGraph, END
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

GROQ_MODEL = "gemma2-9b-it"


def get_llm(temperature: float = 0.4):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GROQ_API_KEY is not set. Add it to your .env file to run the live agents."
        )
    return ChatGroq(model=GROQ_MODEL, temperature=temperature, api_key=api_key)


# ---------- Shared graph state ----------

class HCPContext(TypedDict, total=False):
    name: str
    specialty: str
    institution: str
    tier: str
    status: str
    next_action: str
    last_visit: str
    notes: str  # flattened note history as text


class AgentState(TypedDict, total=False):
    message: str
    hcp_context: Optional[HCPContext]
    route: str
    reply: str
    agent_used: str


# ---------- Router ----------

ROUTER_SYSTEM_PROMPT = """You are a router inside a pharmaceutical CRM's multi-agent system.
Classify the rep's message into exactly one category:

- "retrieval" — the rep is asking a factual question about an HCP, their history, or territory data
- "action" — the rep wants something drafted or done: a follow-up email, visit prep, talking points, scheduling
- "summary" — the rep wants a condensed summary/brief of past interactions or notes

Respond with exactly one word: retrieval, action, or summary. Nothing else."""


def router_node(state: AgentState) -> AgentState:
    llm = get_llm(temperature=0)
    messages = [
        SystemMessage(content=ROUTER_SYSTEM_PROMPT),
        HumanMessage(content=state["message"]),
    ]
    result = llm.invoke(messages)
    route = result.content.strip().lower()
    if route not in ("retrieval", "action", "summary"):
        route = "action"  # safe default
    return {**state, "route": route}


def route_decision(state: AgentState) -> Literal["retrieval", "action", "summary"]:
    return state["route"]  # type: ignore


# ---------- Helper to build HCP context block ----------

def _context_block(hcp_context: Optional[HCPContext]) -> str:
    if not hcp_context:
        return "No specific HCP is currently in focus. The rep is asking about their territory in general."
    return (
        f"Current HCP in focus: {hcp_context.get('name')}, {hcp_context.get('specialty')} "
        f"at {hcp_context.get('institution')}.\n"
        f"Tier: {hcp_context.get('tier')}. Status: {hcp_context.get('status')}. "
        f"Next action: {hcp_context.get('next_action')}.\n"
        f"Last visit: {hcp_context.get('last_visit')}.\n"
        f"Visit history: {hcp_context.get('notes') or 'No prior notes on file.'}"
    )


# ---------- Specialist agents ----------

def retrieval_agent(state: AgentState) -> AgentState:
    llm = get_llm(temperature=0.2)
    system = (
        "You are the Retrieval Agent in a pharma CRM's multi-agent system. "
        "You answer factual questions about a specific HCP or the rep's territory, "
        "using only the context provided. Be precise and concise (under 100 words). "
        "If the answer isn't in the context, say so plainly rather than guessing.\n\n"
        + _context_block(state.get("hcp_context"))
    )
    result = llm.invoke([SystemMessage(content=system), HumanMessage(content=state["message"])])
    return {**state, "reply": result.content.strip(), "agent_used": "retrieval_agent"}


def action_agent(state: AgentState) -> AgentState:
    llm = get_llm(temperature=0.5)
    system = (
        "You are the Action Agent in a pharma CRM's multi-agent system. "
        "You help the rep draft follow-up emails, visit prep notes, and talking points. "
        "Be practical and specific to the HCP's situation. Under 150 words unless asked for more. "
        "If drafting an email, include a short subject line.\n\n"
        + _context_block(state.get("hcp_context"))
    )
    result = llm.invoke([SystemMessage(content=system), HumanMessage(content=state["message"])])
    return {**state, "reply": result.content.strip(), "agent_used": "action_agent"}


def summarizer_agent(state: AgentState) -> AgentState:
    llm = get_llm(temperature=0.3)
    system = (
        "You are the Summarizer Agent in a pharma CRM's multi-agent system. "
        "You condense an HCP's visit history into a tight, useful brief a rep can "
        "skim before walking into a meeting. Use short sentences. Under 100 words.\n\n"
        + _context_block(state.get("hcp_context"))
    )
    result = llm.invoke([SystemMessage(content=system), HumanMessage(content=state["message"])])
    return {**state, "reply": result.content.strip(), "agent_used": "summarizer_agent"}


# ---------- Build the graph ----------

def build_graph():
    graph = StateGraph(AgentState)

    graph.add_node("router", router_node)
    graph.add_node("retrieval", retrieval_agent)
    graph.add_node("action", action_agent)
    graph.add_node("summary", summarizer_agent)

    graph.set_entry_point("router")
    graph.add_conditional_edges(
        "router",
        route_decision,
        {"retrieval": "retrieval", "action": "action", "summary": "summary"},
    )
    graph.add_edge("retrieval", END)
    graph.add_edge("action", END)
    graph.add_edge("summary", END)

    return graph.compile()


# Compiled once at import time, reused across requests.
agent_graph = build_graph()


def run_agent(message: str, hcp_context: Optional[HCPContext] = None) -> dict:
    """Entry point called by the API layer."""
    initial_state: AgentState = {"message": message, "hcp_context": hcp_context}
    final_state = agent_graph.invoke(initial_state)
    return {
        "reply": final_state.get("reply", "I wasn't able to generate a response."),
        "agent_used": final_state.get("agent_used", "unknown"),
    }
