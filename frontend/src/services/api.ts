import type {
  Audit,
  AuditJob,
  AuthResponse,
  ColumnMapping,
  Dispute,
  DisputeStatus,
  MapColumnsResponse,
  ParsedRateCard,
  RateCard,
  RunAuditInput,
  User,
  Warehouse,
} from "../types";
import {
  octoberAudit,
  sampleAudit,
  sampleRateCard,
  sampleWarehouse,
  sampleColumns,
  toHistory,
} from "../data/mockData";
import { load, save } from "../lib/storage";
import { parseCsv } from "../lib/csv";
import { sumMoney } from "../lib/format";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/$/, "");
// Vite replaces DEV with false in production builds. Live API always requires auth.
export const DEV_NO_LOGIN =
  import.meta.env.DEV === true && import.meta.env.VITE_DEV_NO_LOGIN !== "false";
export class ApiError extends Error {
  constructor(message: string, public status: number, public auditId?: string) {
    super(message);
    this.name = "ApiError";
  }
}
interface DemoState {
  user: User;
  warehouses: Warehouse[];
  audits: Record<string, Audit>;
  hashes: Record<string, string>;
}
const delay = (ms = 350) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => structuredClone(value);
const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
const multipart = (data: Record<string, string | File>): RequestInit => {
  const body = new FormData();
  Object.entries(data).forEach(([key, value]) => body.append(key, value));
  return { method: "POST", body };
};
export function readSession(demo: boolean): AuthResponse | null {
  try {
    return JSON.parse(
      sessionStorage.getItem(`fa-session-${demo ? "demo" : "live"}`) || "null",
    );
  } catch {
    return null;
  }
}
function setSession(demo: boolean, session: AuthResponse | null) {
  try {
    sessionStorage.setItem(
      `fa-session-${demo ? "demo" : "live"}`,
      JSON.stringify(session),
    );
  } catch {
    /* Memory session remains usable. */
  }
}

/** One client per mode. Demo records and live bearer tokens never cross modes. */
export class ApiClient {
  private session: AuthResponse | null;
  private demo: DemoState;
  private jobs = new Map<string, number>();
  readonly isDevelopmentGuest: boolean;
  constructor(
    public readonly isDemoMode: boolean,
    developmentGuest = DEV_NO_LOGIN,
  ) {
    this.isDevelopmentGuest = isDemoMode && developmentGuest;
    this.session = this.isDevelopmentGuest
      ? {
          access_token: "demo-development-only",
          user: {
            id: "dev_guest",
            email: "developer@fulfillaudit.local",
            plan: "free",
            audits_used: 0,
          },
        }
      : readSession(isDemoMode);
    console.log('sesassion is stored and retrieving here: ', this.session)
    const user = this.session?.user ?? {
      id: "visitor",
      email: "",
      plan: "free" as const,
      audits_used: 0,
    };
    this.demo =
      this.session && isDemoMode
        ? load<DemoState>(this.demoStorageKey(user), this.freshState(user))
        : this.freshState(user);
    if (isDemoMode && this.session) this.session.user = this.demo.user;
  }
  private freshState(user: User): DemoState {
    return clone({
      user,
      warehouses: [sampleWarehouse],
      audits: {
        [sampleAudit.audit_id]: sampleAudit,
        [octoberAudit.audit_id]: octoberAudit,
      },
      hashes: {},
    });
  }
  get user() {
    return this.isDemoMode
      ? this.session
        ? clone(this.demo.user)
        : null
      : this.session?.user ?? null;
  }
  private demoStorageKey(user: User) {
    return this.isDevelopmentGuest ? "v3:dev-guest" : `v3:demo:${user.email}`;
  }
  private persist() {
    if (this.session) save(this.demoStorageKey(this.demo.user), this.demo);
    if (this.session) {
      this.session.user = clone(this.demo.user);
      if (!this.isDevelopmentGuest) setSession(true, this.session);
    }
  }
  logout() {
    this.session = null;
    setSession(this.isDemoMode, null);
    if (this.isDemoMode)
      this.demo = this.freshState({
        id: "visitor",
        email: "",
        plan: "free",
        audits_used: 0,
      });
  }
  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.session?.access_token)
      headers.set("Authorization", `Bearer ${this.session.access_token}`);
    let response: Response;
    const timeout = AbortSignal.timeout(30000);
    const signal = init.signal
      ? AbortSignal.any([init.signal, timeout])
      : timeout;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers,
        signal,
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new ApiError(
        `Could not reach ${API_BASE_URL}. Check that FastAPI is running and CORS permits ${location.origin}.`,
        0,
      );
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = body?.detail;
      const message = Array.isArray(detail)
        ? detail
            .map(
              (d: { loc?: string[]; msg?: string }) =>
                `${d.loc?.join(".")}: ${d.msg}`,
            )
            .join("; ")
        : typeof detail === "string"
        ? detail
        : detail?.message || body?.message;
      if (response.status === 401) this.logout();
      throw new ApiError(
        message ||
          (response.status === 402
            ? "Your free audit has been used. Choose a plan to continue."
            : response.status === 409
            ? "This exact invoice file was already audited."
            : `Request failed (${response.status}).`),
        response.status,
        body?.audit_id ??
          body?.existing_audit_id ??
          detail?.audit_id ??
          detail?.existing_audit_id,
      );
    }
    return body as T;
  }
  async authenticate(
    mode: "register" | "login",
    email: string,
    password: string,
  ): Promise<AuthResponse> {
    if (!this.isDemoMode) {
      const result = await this.request<AuthResponse>(
        `/auth/${mode}`,
        json("POST", { email, password }),
      );
      this.session = result;
      setSession(false, result);
      return result;
    }
    await delay();
    const user: User = {
      id: `demo_${email.trim().toLowerCase()}`,
      email: email.trim().toLowerCase(),
      plan: "free",
      audits_used: 0,
    };
    this.demo = load(`v3:demo:${user.email}`, this.freshState(user));
    this.session = { access_token: "demo-session-only", user: this.demo.user };
    this.persist();
    return clone(this.session);
  }
  async getWarehouses(): Promise<Warehouse[]> {
    if (!this.isDemoMode) return this.request("/warehouses");
    await delay(150);
    return clone(
      this.demo.warehouses.map((w) => ({
        ...w,
        past_audits: Object.values(this.demo.audits)
          .filter((a) => a.warehouse_id === w.id)
          .map(toHistory)
          .sort((a, b) => b.billing_period.localeCompare(a.billing_period)),
      })),
    );
  }
  async parseRateCard(file: File): Promise<ParsedRateCard> {
    if (!this.isDemoMode)
      return this.request("/rate-cards/parse", multipart({ file }));
    await delay(900);
    return clone(sampleRateCard);
  }
  async createWarehouse(card: RateCard): Promise<Warehouse> {
    if (!this.isDemoMode)
      return this.request(
        "/warehouses",
        json("POST", {
          warehouse_name: card.warehouse_name,
          currency: card.currency,
          rate_card: card,
        }),
      );
    await delay();
    if (this.demo.warehouses.length >= 3)
      throw new ApiError("Your workspace supports up to 3 warehouses.", 400);
    const warehouse: Warehouse = {
      id: crypto.randomUUID(),
      warehouse_name: card.warehouse_name,
      currency: card.currency,
      rate_card: clone(card),
      past_audits: [],
    };
    this.demo.warehouses.push(warehouse);
    this.persist();
    return clone(warehouse);
  }
  async updateRateCard(id: string, card: RateCard): Promise<RateCard> {
    if (!this.isDemoMode)
      return this.request(
        `/warehouses/${encodeURIComponent(id)}/rate-card`,
        json("PUT", card),
      );
    await delay();
    const warehouse = this.demo.warehouses.find((w) => w.id === id);
    if (!warehouse) throw new ApiError("Warehouse not found.", 404);
    warehouse.rate_card = clone(card);
    this.persist();
    return clone(card);
  }
  async mapColumns(file: File): Promise<MapColumnsResponse> {
    if (!this.isDemoMode)
      return this.request(
        "/audits/map-columns",
        multipart({ invoice_file: file }),
      );
    await delay(450);
    if (file.name.toLowerCase().endsWith(".xlsx")) return clone(sampleColumns);
    const headers = parseCsv(await file.text())[0]?.filter(Boolean);
    if (!headers?.length)
      throw new Error("The invoice is empty. Choose a CSV with a header row.");
    const aliases: Record<string, string[]> = {
      order_id: ["orderref", "orderid", "order", "name"],
      tracking_number: ["tracking", "trackingnumber"],
      charge_type: ["chargedescription", "chargetype"],
      sku: ["itemsku", "sku", "lineitemsku"],
      quantity: ["qty", "quantity"],
      billed_amount: ["amountusd", "amount", "billedamount", "total"],
      weight: ["billedwtlb", "weight"],
    };
    const suggested_mapping: ColumnMapping = {};
    headers.forEach((h) => {
      const key = h.toLowerCase().replace(/[^a-z]/g, "");
      const match = Object.entries(aliases).find(([, values]) =>
        values.includes(key),
      );
      if (match && !Object.values(suggested_mapping).includes(match[0]))
        suggested_mapping[h] = match[0];
    });
    return { detected_headers: headers, suggested_mapping };
  }
  async runAudit(input: RunAuditInput): Promise<Audit | AuditJob> {
    if (!this.isDemoMode) {
      const result = await this.request<Audit | AuditJob>(
        "/audits/run",
        multipart({
          ...input,
          column_mapping: JSON.stringify(input.column_mapping),
          save_template: String(input.save_template),
        }),
      );
      if (this.session) {
        this.session.user = {
          ...this.session.user,
          audits_used: this.session.user.audits_used + 1,
        };
        setSession(false, this.session);
      }
      return result;
    }
    if (!this.session)
      throw new ApiError("Sign in to run your free audit.", 401);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await input.invoice_file.arrayBuffer(),
    );
    const hash = `${input.warehouse_id}:${Array.from(new Uint8Array(digest))
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")}`;
    if (this.demo.hashes[hash])
      throw new ApiError(
        "This exact invoice file was already audited.",
        409,
        this.demo.hashes[hash],
      );
    if (this.demo.user.plan === "free" && this.demo.user.audits_used >= 1)
      throw new ApiError("Your free audit has been used.", 402);
    const warehouse = this.demo.warehouses.find(
      (w) => w.id === input.warehouse_id,
    );
    if (!warehouse) throw new ApiError("Warehouse not found.", 404);
    const audit: Audit = {
      ...clone(sampleAudit),
      audit_id: crypto.randomUUID(),
      warehouse_id: input.warehouse_id,
      billing_period: input.billing_period,
      created_at: new Date().toISOString(),
      dispute: null,
    };
    // Deliberately illustrative results: Demo Mode never claims to analyse uploaded data.
    if (warehouse.currency === "GBP")
      audit.discrepancies.forEach((d) => {
        d.proof = d.proof?.replaceAll("$", "£");
        d.evidence = d.evidence?.replaceAll("$", "£");
      });
    this.demo.audits[audit.audit_id] = audit;
    this.demo.hashes[hash] = audit.audit_id;
    this.demo.user.audits_used += 1;
    if (input.save_template)
      warehouse.column_mapping = clone(input.column_mapping);
    this.jobs.set(audit.audit_id, Date.now());
    this.persist();
    return { audit_id: audit.audit_id, status: "QUEUED" };
  }
  async getAudit(id: string, signal?: AbortSignal): Promise<Audit> {
    if (!this.isDemoMode)
      return this.request(`/audits/${encodeURIComponent(id)}`, { signal });
    const audit = this.demo.audits[id];
    if (!audit) throw new ApiError("Audit not found.", 404);
    return clone(audit);
  }
  async getAuditStatus(id: string, signal?: AbortSignal): Promise<AuditJob> {
    if (!this.isDemoMode)
      return this.request(`/audits/${encodeURIComponent(id)}/status`, {
        signal,
      });
    const elapsed = Date.now() - (this.jobs.get(id) ?? 0);
    return {
      audit_id: id,
      status:
        elapsed < 1100
          ? "QUEUED"
          : elapsed < 2500
          ? "PARSING"
          : elapsed < 4400
          ? "AUDITING"
          : "COMPLETED",
    };
  }
  async createDispute(
    id: string,
    discrepancy_ids: string[],
    email_body: string,
  ): Promise<Dispute> {
    if (!this.isDemoMode)
      return this.request(
        `/audits/${encodeURIComponent(id)}/disputes`,
        json("POST", { discrepancy_ids, email_body }),
      );
    await delay();
    const audit = this.demo.audits[id];
    if (!audit) throw new ApiError("Audit not found.", 404);
    if (audit.dispute && audit.dispute.status !== "draft")
      throw new ApiError(
        "A sent or credited packet cannot be changed. Move it to Draft first.",
        409,
      );
    const dispute: Dispute = {
      id: audit.dispute?.id ?? crypto.randomUUID(),
      audit_id: id,
      status: "draft",
      discrepancy_ids,
      email_body,
      total: sumMoney(
        audit.discrepancies
          .filter((d) => discrepancy_ids.includes(d.id))
          .map((d) => d.variance),
      ),
    };
    audit.dispute = dispute;
    this.persist();
    return clone(dispute);
  }
  async updateDispute(id: string, status: DisputeStatus): Promise<Dispute> {
    if (!this.isDemoMode)
      return this.request(
        `/disputes/${encodeURIComponent(id)}`,
        json("PATCH", { status }),
      );
    await delay();
    const audit = Object.values(this.demo.audits).find(
      (a) => a.dispute?.id === id,
    );
    if (!audit?.dispute) throw new ApiError("Dispute not found.", 404);
    audit.dispute.status = status;
    this.persist();
    return clone(audit.dispute);
  }
  unlockPro(): User {
    if (!this.isDemoMode || !this.session)
      throw new Error(
        "Demo preview is only available to signed-in demo accounts.",
      );
    this.demo.user.plan = "pro";
    this.persist();
    return clone(this.demo.user);
  }
}
