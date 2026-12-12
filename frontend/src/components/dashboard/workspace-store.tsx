"use client";

/**
 * One client store for every dashboard module.
 *
 * AI employees are read from and written to the FastAPI database through the
 * `/api/employees` Route Handlers; phone numbers go through
 * `/api/phone-numbers` the same way. The rest of the modules still render the
 * demo content in `@/content/workspace` until they are wired the same way.
 * The shapes match the /api/v1 responses, so replacing the remaining seeds is
 * the same data-source change.
 */

import * as React from "react";

import type { ImportSummary } from "@/lib/api/employees";
import {
  type Agent,
  type ApiKeyRecord,
  type Campaign,
  type CampaignStatus,
  type Conversation,
  type KnowledgeSource,
  type Lead,
  type LeadStatus,
  type PhoneNumberRecord,
  type TeamMember,
  type WebhookRecord,
  type WorkspaceSettings,
  billing,
  seedApiKeys,
  seedCampaigns,
  seedConversations,
  seedInvoices,
  seedLeads,
  seedNumbers,
  seedSettings,
  seedTeam,
  seedWebhooks,
} from "@/content/workspace";

type AgentsStatus = "loading" | "waking" | "ready" | "error";

/** What a write tells its caller: the server kept it, or why it did not. */
export type SaveOutcome = { ok: true } | { ok: false; error: string };

/** A number rented in the Sarvam console, about to be recorded against the workspace. */
export type AttachNumberInput = {
  number: string;
  label?: string;
  countryCode?: string;
  employeeId?: string | null;
  capabilities?: string[];
};

export type AttachNumberOutcome =
  | { ok: true; record: PhoneNumberRecord; created: boolean }
  | { ok: false; error: string };

type WorkspaceState = {
  agents: Agent[];
  agentsStatus: AgentsStatus;
  /** Why the last employee read failed, so the screen can say so. */
  agentsError: string | null;
  leads: Lead[];
  /** Whether the list on screen came from the database or only from seeds. */
  leadsStatus: AgentsStatus;
  /** Why the last read or write failed, so the screen can say so. */
  leadsError: string | null;
  campaigns: Campaign[];
  numbers: PhoneNumberRecord[];
  /** Whether the number list came from the database or only from seeds. */
  numbersStatus: AgentsStatus;
  /** Why the last number read or write failed, so the screen can say so. */
  numbersError: string | null;
  conversations: Conversation[];
  invoices: typeof seedInvoices;
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookRecord[];
  team: TeamMember[];
  settings: WorkspaceSettings;
  creditsLimit: number;
  creditsUsed: number;
};

export type NewAgentInput = {
  name: string;
  purpose: string;
  category?: string;
  templateKey?: string;
  languages: string[];
  defaultLanguage: string;
  voice: string;
  voiceId: string;
  model: string;
  modelId: Agent["modelId"];
  greeting: string;
  prompt: string;
  tone?: string;
};

type WorkspaceActions = {
  /** Creates the employee in the database; calls stay off until enabled. */
  addAgent: (input: NewAgentInput) => Promise<Agent>;
  /**
   * Saves a change optimistically and reports whether the server kept it.
   * Never rejects, so an un-awaited call cannot become an unhandled rejection.
   */
  updateAgent: (id: string, patch: Partial<Agent>) => Promise<SaveOutcome>;
  /** Re-read every employee. Call after a duplicate pass or a failed save. */
  refreshAgents: () => Promise<void>;
  /** Turn calls on for an employee, deploying the line if there is none. */
  enableCalling: (id: string) => Promise<Agent>;
  dedupeAgents: () => Promise<number>;
  /** Pull the agents that already exist in your connected account in as employees. */
  importAgents: () => Promise<ImportSummary>;
  addLead: (input: Omit<Lead, "id">, remoteId?: string) => void;
  /** Re-read the lead list: after a refused write, or to retry a failed read. */
  refreshLeads: () => Promise<void>;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  removeLead: (id: string) => void;
  addCampaign: (input: {
    name: string;
    agentId: string;
    contacts: number;
    schedule: string;
  }) => void;
  setCampaignStatus: (id: string, status: CampaignStatus) => void;
  /** Record a number rented in the console. Never rejects. */
  attachNumber: (input: AttachNumberInput) => Promise<AttachNumberOutcome>;
  /** Save a mode, a name or an employee; reports whether the server kept it. */
  updateNumber: (id: string, patch: Partial<PhoneNumberRecord>) => Promise<SaveOutcome>;
  /** Take a line out of service. The row stays for its call history. */
  releaseNumber: (id: string) => Promise<SaveOutcome>;
  /** Re-read the number list. Call after a refused write or a failed read. */
  refreshNumbers: () => Promise<void>;
  addConversation: (input: Omit<Conversation, "id">) => string;
  addKnowledge: (agentId: string, source: Omit<KnowledgeSource, "id" | "addedAt">) => string;
  setKnowledgeStatus: (
    agentId: string,
    sourceId: string,
    status: KnowledgeSource["status"],
  ) => void;
  removeKnowledge: (agentId: string, sourceId: string) => void;
  buyCredits: (amount: number) => void;
  addApiKey: (label: string) => string;
  revokeApiKey: (id: string) => void;
  addWebhook: (url: string, events: string[]) => void;
  toggleWebhook: (id: string) => void;
  updateTeamRole: (id: string, role: TeamMember["role"]) => void;
  inviteMember: (email: string, role: TeamMember["role"]) => void;
  saveSettings: (patch: Partial<WorkspaceSettings>) => void;
};

export type WorkspaceStore = WorkspaceState & WorkspaceActions;

const initialState: WorkspaceState = {
  agents: [],
  agentsStatus: "loading",
  agentsError: null,
  leads: seedLeads,
  leadsStatus: "loading",
  leadsError: null,
  campaigns: seedCampaigns,
  numbers: seedNumbers,
  numbersStatus: "loading",
  numbersError: null,
  conversations: seedConversations,
  invoices: seedInvoices,
  apiKeys: seedApiKeys,
  webhooks: seedWebhooks,
  team: seedTeam,
  settings: seedSettings,
  creditsLimit: billing.creditsIncluded,
  creditsUsed: billing.creditsUsed,
};

const WorkspaceContext = React.createContext<WorkspaceStore | null>(null);

const uid = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

/**
 * Knowledge sources, actions and outcomes still live only in the browser -
 * they have no column yet - so a server round-trip must not wipe them.
 */
function mergeLocal(current: Agent | undefined, next: Agent): Agent {
  if (!current) return next;
  return {
    ...next,
    knowledge: current.knowledge,
    actions: current.actions,
    outcomes: current.outcomes,
  };
}

type AgentPayload = {
  agent?: Agent;
  items?: Agent[];
  error?: { code?: string; message?: string };
};

/** The server's own wording when it gave one, so the screen is not guessing. */
const reasonOf = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * A read the server could not complete, keeping its machine-readable code.
 *
 * The wording alone cannot tell "the backend is still booting" apart from a
 * real refusal, and only the first one deserves to be waited out.
 */
class ReadFailure extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "ReadFailure";
  }
}

/** A sleeping backend answers nothing at all; every other failure is an answer. */
const isUnreachable = (error: unknown) =>
  (error instanceof ReadFailure && error.code === "backend_unreachable") ||
  // `fetch` itself threw: the network dropped the request instead of the
  // server refusing it, which is the same situation from the visitor's side.
  error instanceof TypeError;

/**
 * How long a first read waits for a backend that has spun down.
 *
 * The deployed API runs on a free instance that stops after a quiet spell and
 * boots again on the next request - far longer than one read's own retry. Two
 * waits turn "the list could not be read" into "it started slowly", which is
 * what the first visit of the day should cost.
 */
const WAKE_RETRIES = 2;
const WAKE_DELAY_MS = 12_000;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

async function readAgent(response: Response, fallback: string): Promise<Agent> {
  const body = (await response.json().catch(() => null)) as AgentPayload | null;
  if (!response.ok || !body?.agent) throw new Error(body?.error?.message ?? fallback);
  return body.agent;
}

async function fetchAgents(): Promise<Agent[]> {
  const response = await fetch("/api/employees", { cache: "no-store" });
  const body = (await response.json().catch(() => null)) as AgentPayload | null;
  if (!response.ok) {
    throw new ReadFailure(
      body?.error?.message ?? "Could not load employees.",
      body?.error?.code ?? "employees_unavailable",
    );
  }
  return body?.items ?? [];
}

/** Read the employees, waiting out a backend that is still booting. */
async function fetchAgentsWhileWaking(onWaking: () => void): Promise<Agent[]> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetchAgents();
    } catch (error) {
      if (!isUnreachable(error) || attempt >= WAKE_RETRIES) throw error;
      console.warn(
        `[workspace] the employee read produced no answer; waiting for the backend (${attempt + 1}/${WAKE_RETRIES})`,
      );
      onWaking();
      await wait(WAKE_DELAY_MS);
    }
  }
}

type LeadPayload = { items?: Lead[]; lead?: Lead; error?: { message?: string } };

async function fetchLeads(): Promise<Lead[]> {
  const response = await fetch("/api/leads", { cache: "no-store" });
  const body = (await response.json().catch(() => null)) as LeadPayload | null;
  if (!response.ok) throw new Error(body?.error?.message ?? "Could not load leads.");
  return body?.items ?? [];
}

/** The JSON body of a write, or a thrown error carrying the server's reason. */
async function readLead(response: Response, fallback: string): Promise<Lead> {
  const body = (await response.json().catch(() => null)) as LeadPayload | null;
  if (!response.ok || !body?.lead) throw new Error(body?.error?.message ?? fallback);
  return body.lead;
}

type NumberPayload = {
  items?: PhoneNumberRecord[];
  number?: PhoneNumberRecord;
  attach?: { record: PhoneNumberRecord; created: boolean };
  error?: {
    message?: string;
    /** Why the server refused, e.g. the campaigns that still hold a line. */
    details?: {
      campaigns?: { id: string; name: string; status: string }[];
      deployments?: { id: string; status: string }[];
      /** Present when the plan's number allowance is full. */
      limit?: number;
      current?: number;
      plan?: string;
      /** Why an explicitly chosen number cannot carry a call. */
      reason?: "released" | "inactive" | "outbound_not_supported";
    };
  };
};

async function fetchNumbers(): Promise<PhoneNumberRecord[]> {
  const response = await fetch("/api/phone-numbers", { cache: "no-store" });
  const body = (await response.json().catch(() => null)) as NumberPayload | null;
  if (!response.ok) {
    throw new Error(body?.error?.message ?? "Could not load phone numbers.");
  }
  return body?.items ?? [];
}

async function readNumber(response: Response, fallback: string): Promise<PhoneNumberRecord> {
  const body = (await response.json().catch(() => null)) as NumberPayload | null;
  if (!response.ok || !body?.number) throw new Error(body?.error?.message ?? fallback);
  return body.number;
}

/**
 * A stored row keeps only what has a column: the greeting on the routing screen
 * is a local scratch line, so a re-read must not clear what was typed there.
 */
function mergeNumber(current: PhoneNumberRecord | undefined, next: PhoneNumberRecord) {
  return current ? { ...next, welcome: current.welcome } : next;
}

/**
 * The server's refusal, with the campaigns named when it named them.
 *
 * "Still in use by 1 campaign" says what is wrong; the campaign's name is what
 * lets someone go and change it.
 */
function refusalOf(error: NumberPayload["error"], fallback: string): string {
  const message = error?.message ?? fallback;
  const names = (error?.details?.campaigns ?? [])
    .map((row) => row.name)
    .filter((name): name is string => Boolean(name));
  return names.length ? `${message} Blocking campaigns: ${names.join(", ")}.` : message;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<WorkspaceState>(initialState);

  const applyAgents = React.useCallback((items: Agent[]) => {
    setState((prev) => {
      const known = new Map(prev.agents.map((agent) => [agent.id, agent]));
      return {
        ...prev,
        agents: items.map((item) => mergeLocal(known.get(item.id), item)),
        agentsStatus: "ready",
        agentsError: null,
      };
    });
  }, []);

  // The list is read once when the shell mounts; `refreshAgents` is what the
  // screens call afterwards (after a duplicate pass, or a refused save).
  React.useEffect(() => {
    let cancelled = false;
    const waking = () => {
      setState((prev) =>
        prev.agentsStatus === "waking" ? prev : { ...prev, agentsStatus: "waking" },
      );
    };

    fetchAgentsWhileWaking(waking)
      .then((items) => {
        if (!cancelled) applyAgents(items);
      })
      .catch((error: unknown) => {
        console.error("[workspace] load employees", error);
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            agentsStatus: "error",
            agentsError: reasonOf(error, "The employee service did not answer."),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applyAgents]);

  const applyNumbers = React.useCallback((items: PhoneNumberRecord[]) => {
    setState((prev) => {
      const known = new Map(prev.numbers.map((record) => [record.id, record]));
      return {
        ...prev,
        numbers: items.map((item) => mergeNumber(known.get(item.id), item)),
        numbersStatus: "ready",
        numbersError: null,
      };
    });
  }, []);

  // The list is read once when the shell mounts; `refreshNumbers` is what the
  // screens call afterwards (after a refused buy, or a failed save).
  React.useEffect(() => {
    let cancelled = false;
    fetchNumbers()
      .then((items) => {
        if (!cancelled) applyNumbers(items);
      })
      .catch((error: unknown) => {
        console.error("[workspace] load phone numbers", error);
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            numbersStatus: "error",
            numbersError: reasonOf(error, "The phone number service did not answer."),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applyNumbers]);

  const refreshNumbers = React.useCallback(async () => {
    try {
      applyNumbers(await fetchNumbers());
    } catch (error) {
      console.error("[workspace] load phone numbers", error);
      setState((prev) => ({
        ...prev,
        numbersStatus: "error",
        numbersError: reasonOf(error, "The phone number service did not answer."),
      }));
    }
  }, [applyNumbers]);

  const refreshAgents = React.useCallback(async () => {
    try {
      // A retry pressed while the backend is still booting waits for it too,
      // rather than firing one more request straight into the void.
      applyAgents(
        await fetchAgentsWhileWaking(() => {
          setState((prev) => ({ ...prev, agentsStatus: "waking" }));
        }),
      );
    } catch (error) {
      console.error("[workspace] load employees", error);
      setState((prev) => ({
        ...prev,
        agentsStatus: "error",
        agentsError: reasonOf(error, "The employee service did not answer."),
      }));
    }
  }, [applyAgents]);

  const addAgent = React.useCallback(async (input: NewAgentInput): Promise<Agent> => {
    const response = await fetch("/api/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const agent = await readAgent(response, "The employee could not be created.");
    setState((prev) => ({ ...prev, agents: [agent, ...prev.agents] }));
    return agent;
  }, []);

  const updateAgent = React.useCallback(
    (id: string, patch: Partial<Agent>): Promise<SaveOutcome> => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((agent) =>
          agent.id === id ? { ...agent, ...patch } : agent,
        ),
      }));

      // The row is already updated on screen; a refusal re-reads the server so
      // the UI never keeps an edit that was rejected. The caller is told which
      // of the two happened, because a silent revert reads as success.
      return fetch(`/api/employees/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      })
        .then(async (response): Promise<SaveOutcome> => {
          const agent = await readAgent(response, "The change could not be saved.");
          setState((prev) => ({
            ...prev,
            agents: prev.agents.map((current) =>
              current.id === id ? mergeLocal(current, agent) : current,
            ),
          }));
          return { ok: true };
        })
        .catch((error: unknown): SaveOutcome => {
          console.error("[workspace] save employee", error);
          void refreshAgents();
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : "The change could not be saved.",
          };
        });
    },
    [refreshAgents],
  );

  const enableCalling = React.useCallback(async (id: string): Promise<Agent> => {
    const response = await fetch(`/api/employees/${id}`, { method: "POST" });
    const agent = await readAgent(response, "Calls could not be enabled.");
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((current) =>
        current.id === id ? mergeLocal(current, agent) : current,
      ),
    }));
    return agent;
  }, []);

  const dedupeAgents = React.useCallback(async (): Promise<number> => {
    const response = await fetch("/api/employees/dedupe", { method: "POST" });
    const body = (await response.json().catch(() => null)) as
      | { duplicates?: number; error?: { message?: string } }
      | null;
    if (!response.ok) throw new Error(body?.error?.message ?? "The duplicate check failed.");
    await refreshAgents();
    return Number(body?.duplicates ?? 0);
  }, [refreshAgents]);

  const importAgents = React.useCallback(async (): Promise<ImportSummary> => {
    const response = await fetch("/api/employees/import", { method: "POST" });
    const body = (await response.json().catch(() => null)) as
      | (ImportSummary & { error?: { message?: string } })
      | null;
    if (!response.ok) throw new Error(body?.error?.message ?? "Your connected account could not be read.");
    await refreshAgents();
    return {
      fetched: Number(body?.fetched ?? 0),
      created: Number(body?.created ?? 0),
      updated: Number(body?.updated ?? 0),
      skipped: Number(body?.skipped ?? 0),
      items: body?.items ?? [],
    };
  }, [refreshAgents]);

  // Leads are read the same way employees are: the seeds paint the first frame,
  // then the database answers and replaces them.
  React.useEffect(() => {
    let cancelled = false;
    fetchLeads()
      .then((items) => {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          leads: items,
          leadsStatus: "ready",
          leadsError: null,
        }));
      })
      .catch((error: unknown) => {
        // An unreachable backend must not blank the screen mid-session, but it
        // must not look like "no leads yet" either: the flag lets the screen
        // say the list could not be read.
        console.error("[workspace] load leads", error);
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          leadsStatus: "error",
          leadsError: error instanceof Error ? error.message : "Leads could not be loaded.",
        }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshLeads = React.useCallback(async () => {
    try {
      const items = await fetchLeads();
      setState((prev) => ({
        ...prev,
        leads: items,
        leadsStatus: "ready",
        leadsError: null,
      }));
    } catch (error) {
      console.error("[workspace] load leads", error);
      setState((prev) => ({
        ...prev,
        leadsStatus: "error",
        leadsError: error instanceof Error ? error.message : "Leads could not be loaded.",
      }));
    }
  }, []);

  /**
   * Add a lead.
   *
   * A caller that has just created the row on the server passes its id, so the
   * list does not post it twice. Otherwise the row appears immediately under a
   * temporary id and is swapped for the stored one when the round trip lands.
   */
  const addLead = React.useCallback(
    (input: Omit<Lead, "id">, remoteId?: string) => {
      if (remoteId) {
        setState((prev) => ({
          ...prev,
          leads: [{ ...input, id: remoteId }, ...prev.leads],
        }));
        return;
      }

      const temporaryId = uid("lead");
      setState((prev) => ({
        ...prev,
        leads: [{ ...input, id: temporaryId }, ...prev.leads],
      }));

      void fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: input.name,
          phone: input.phone,
          email: input.email,
          identity: input.identity ?? "",
          source: input.source,
          employeeId: input.agentId,
          // The outcome note is stored, not just painted: without this the row
          // would be created empty and lose its summary on the next reload.
          notes: input.summary,
          status: input.status,
        }),
      })
        .then(async (response) => {
          const stored = await readLead(response, "The lead could not be saved.");
          setState((prev) => ({
            ...prev,
            leads: prev.leads.map((lead) => (lead.id === temporaryId ? stored : lead)),
            leadsStatus: "ready",
            leadsError: null,
          }));
        })
        .catch((error: unknown) => {
          // The row stays exactly where it is. The call already happened, so
          // dropping it would hide a lead the employee just spoke to; the
          // banner reports that the save did not reach the server.
          console.error("[workspace] add lead", error);
          setState((prev) => ({
            ...prev,
            leadsError:
              error instanceof Error ? error.message : "The lead could not be saved.",
          }));
        });
    },
    [],
  );

  /**
   * Save an edit. The row updates on screen first; a refusal re-reads the
   * server so the UI never keeps a change that was rejected.
   */
  const updateLead = React.useCallback(
    (id: string, patch: Partial<Lead>) => {
      setState((prev) => ({
        ...prev,
        leads: prev.leads.map((lead) => (lead.id === id ? { ...lead, ...patch } : lead)),
      }));

      void fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      })
        .then(async (response) => {
          const stored = await readLead(response, "The change could not be saved.");
          setState((prev) => ({
            ...prev,
            leads: prev.leads.map((lead) => (lead.id === id ? stored : lead)),
          }));
        })
        .catch((error: unknown) => {
          console.error("[workspace] save lead", error);
          void refreshLeads();
        });
    },
    [refreshLeads],
  );

  /** Remove a lead; a refusal restores the row from the server. */
  const removeLead = React.useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, leads: prev.leads.filter((lead) => lead.id !== id) }));

      void fetch(`/api/leads/${id}`, { method: "DELETE" })
        .then((response) => {
          if (!response.ok) throw new Error("The lead could not be deleted.");
        })
        .catch((error: unknown) => {
          console.error("[workspace] delete lead", error);
          void refreshLeads();
        });
    },
    [refreshLeads],
  );

  const addCampaign = React.useCallback(
    (input: { name: string; agentId: string; contacts: number; schedule: string }) => {
      const campaign: Campaign = {
        id: uid("camp"),
        name: input.name,
        agentId: input.agentId,
        contacts: input.contacts,
        schedule: input.schedule,
        status: "Running",
        completed: 0,
        answered: 0,
        failed: 0,
        leads: 0,
        createdAt: "Today",
      };
      setState((prev) => ({ ...prev, campaigns: [campaign, ...prev.campaigns] }));
    },
    [],
  );

  const setCampaignStatus = React.useCallback(
    (id: string, status: CampaignStatus) => {
      setState((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((campaign) =>
          campaign.id === id ? { ...campaign, status } : campaign,
        ),
      }));
    },
    [],
  );

  const attachNumber = React.useCallback(
    async (input: AttachNumberInput): Promise<AttachNumberOutcome> => {
      try {
        const response = await fetch("/api/phone-numbers/attach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const body = (await response.json().catch(() => null)) as NumberPayload | null;
        if (!response.ok || !body?.attach) {
          throw new Error(body?.error?.message ?? "The number could not be attached.");
        }
        const { record, created } = body.attach;
        setState((prev) => ({
          ...prev,
          // Attaching twice answers with the row that already holds the number,
          // so it is replaced in place rather than added a second time.
          numbers: prev.numbers.some((current) => current.id === record.id)
            ? prev.numbers.map((current) => (current.id === record.id ? record : current))
            : [record, ...prev.numbers],
          numbersError: null,
        }));
        return { ok: true, record, created };
      } catch (error) {
        console.error("[workspace] attach number", error);
        return { ok: false, error: reasonOf(error, "The number could not be attached.") };
      }
    },
    [],
  );

  const updateNumber = React.useCallback(
    (id: string, patch: Partial<PhoneNumberRecord>): Promise<SaveOutcome> => {
      setState((prev) => ({
        ...prev,
        numbers: prev.numbers.map((record) =>
          record.id === id ? { ...record, ...patch } : record,
        ),
      }));

      // The row is already updated on screen; a refusal re-reads the server so
      // the list never keeps an edit that was rejected.
      return fetch(`/api/phone-numbers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      })
        .then(async (response): Promise<SaveOutcome> => {
          const saved = await readNumber(response, "The change could not be saved.");
          setState((prev) => ({
            ...prev,
            numbers: prev.numbers.map((record) =>
              record.id === id ? mergeNumber(record, saved) : record,
            ),
            numbersError: null,
          }));
          return { ok: true };
        })
        .catch((error: unknown): SaveOutcome => {
          console.error("[workspace] save phone number", error);
          void refreshNumbers();
          return { ok: false, error: reasonOf(error, "The change could not be saved.") };
        });
    },
    [refreshNumbers],
  );

  const releaseNumber = React.useCallback(
    (id: string): Promise<SaveOutcome> =>
      fetch(`/api/phone-numbers/${id}`, { method: "DELETE" })
        .then(async (response): Promise<SaveOutcome> => {
          if (!response.ok) {
            const body = (await response.json().catch(() => null)) as NumberPayload | null;
            throw new Error(refusalOf(body?.error, "The number could not be released."));
          }
          // The row stays so its calls, campaigns and assignment history stay
          // readable; only the line stops being used.
          setState((prev) => ({
            ...prev,
            numbers: prev.numbers.map((record) =>
              record.id === id ? { ...record, status: "Released", agentId: null } : record,
            ),
          }));
          return { ok: true };
        })
        .catch((error: unknown): SaveOutcome => {
          console.error("[workspace] release phone number", error);
          void refreshNumbers();
          return { ok: false, error: reasonOf(error, "The number could not be released.") };
        }),
    [refreshNumbers],
  );

  const addConversation = React.useCallback((input: Omit<Conversation, "id">) => {
    const id = uid("conv");
    setState((prev) => ({
      ...prev,
      conversations: [{ ...input, id }, ...prev.conversations],
      creditsUsed: prev.creditsUsed + input.credits,
    }));
    return id;
  }, []);

  const addKnowledge = React.useCallback(
    (agentId: string, source: Omit<KnowledgeSource, "id" | "addedAt">) => {
      const entry: KnowledgeSource = {
        ...source,
        id: uid("k"),
        addedAt: "Today",
      };
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((agent) =>
          agent.id === agentId
            ? { ...agent, knowledge: [entry, ...agent.knowledge] }
            : agent,
        ),
      }));
      return entry.id;
    },
    [],
  );

  const setKnowledgeStatus = React.useCallback(
    (agentId: string, sourceId: string, status: KnowledgeSource["status"]) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((agent) =>
          agent.id === agentId
            ? {
                ...agent,
                knowledge: agent.knowledge.map((item) =>
                  item.id === sourceId ? { ...item, status } : item,
                ),
              }
            : agent,
        ),
      }));
    },
    [],
  );

  const removeKnowledge = React.useCallback((agentId: string, sourceId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((agent) =>
        agent.id === agentId
          ? {
              ...agent,
              knowledge: agent.knowledge.filter((item) => item.id !== sourceId),
            }
          : agent,
      ),
    }));
  }, []);

  const buyCredits = React.useCallback((amount: number) => {
    setState((prev) => ({ ...prev, creditsLimit: prev.creditsLimit + amount }));
  }, []);

  const addApiKey = React.useCallback((label: string) => {
    const raw = Math.random().toString(36).slice(2, 10);
    const prefix = `sk_live_${raw.slice(0, 4)}`;
    setState((prev) => ({
      ...prev,
      apiKeys: [
        { id: uid("key"), label, prefix, createdAt: "Today", lastUsed: "Never" },
        ...prev.apiKeys,
      ],
    }));
    return `sk_live_${raw}`;
  }, []);

  const revokeApiKey = React.useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.filter((key) => key.id !== id),
    }));
  }, []);

  const addWebhook = React.useCallback((url: string, events: string[]) => {
    setState((prev) => ({
      ...prev,
      webhooks: [{ id: uid("wh"), url, events, status: "Active" }, ...prev.webhooks],
    }));
  }, []);

  const toggleWebhook = React.useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      webhooks: prev.webhooks.map((hook) =>
        hook.id === id
          ? { ...hook, status: hook.status === "Active" ? "Disabled" : "Active" }
          : hook,
      ),
    }));
  }, []);

  const updateTeamRole = React.useCallback((id: string, role: TeamMember["role"]) => {
    setState((prev) => ({
      ...prev,
      team: prev.team.map((member) =>
        member.id === id ? { ...member, role } : member,
      ),
    }));
  }, []);

  const saveSettings = React.useCallback((patch: Partial<WorkspaceSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const inviteMember = React.useCallback(
    (email: string, role: TeamMember["role"]) => {
      const handle = email.split("@")[0] ?? email;
      const name = handle
        .split(/[._-]/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
      const member: TeamMember = {
        id: uid("tm"),
        name: name || email,
        email,
        role,
        status: "Invited",
      };
      setState((prev) => ({ ...prev, team: [...prev.team, member] }));
    },
    [],
  );

  const value = React.useMemo<WorkspaceStore>(
    () => ({
      ...state,
      addAgent,
      updateAgent,
      refreshAgents,
      enableCalling,
      dedupeAgents,
      importAgents,
      addLead,
      refreshLeads,
      updateLead,
      removeLead,
      addCampaign,
      setCampaignStatus,
      attachNumber,
      updateNumber,
      releaseNumber,
      refreshNumbers,
      addConversation,
      addKnowledge,
      setKnowledgeStatus,
      removeKnowledge,
      buyCredits,
      addApiKey,
      revokeApiKey,
      addWebhook,
      toggleWebhook,
      updateTeamRole,
      inviteMember,
      saveSettings,
    }),
    [
      state,
      addAgent,
      updateAgent,
      refreshAgents,
      enableCalling,
      dedupeAgents,
      importAgents,
      addLead,
      refreshLeads,
      updateLead,
      removeLead,
      addCampaign,
      setCampaignStatus,
      attachNumber,
      updateNumber,
      releaseNumber,
      refreshNumbers,
      addConversation,
      addKnowledge,
      setKnowledgeStatus,
      removeKnowledge,
      buyCredits,
      addApiKey,
      revokeApiKey,
      addWebhook,
      toggleWebhook,
      updateTeamRole,
      inviteMember,
      saveSettings,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const store = React.useContext(WorkspaceContext);
  if (!store) {
    throw new Error("useWorkspace must be used inside <WorkspaceProvider>.");
  }
  return store;
}

/** Convenience lookups shared by the module screens. */
export function useAgentName(agentId: string | null) {
  const { agents } = useWorkspace();
  return agents.find((agent) => agent.id === agentId)?.name ?? "Unassigned";
}

export const LEAD_TONE: Record<LeadStatus, "default" | "secondary" | "success" | "warning" | "danger"> = {
  New: "default",
  Contacted: "secondary",
  Qualified: "success",
  Appointment: "warning",
  "Not interested": "danger",
};

export const CAMPAIGN_TONE: Record<CampaignStatus, "default" | "secondary" | "success" | "warning"> = {
  Running: "success",
  Paused: "warning",
  Completed: "secondary",
  Draft: "default",
};
