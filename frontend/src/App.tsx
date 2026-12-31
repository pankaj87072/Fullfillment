import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, FileCheck2, ShieldCheck } from "lucide-react";
import {
  ApiClient,
  ApiError,
  API_BASE_URL,
  DEV_NO_LOGIN,
} from "./services/api";
import type { Audit, User, Warehouse } from "./types";
import { sampleAudit, sampleWarehouse, toHistory } from "./data/mockData";
import { load, save } from "./lib/storage";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import AuthModal from "./components/AuthModal";
import Toast, { type ToastMessage } from "./components/Toast";
import { EmptyState, Modal, Spinner } from "./components/ui";
import AuditDetailView from "./pages/AuditDetailView";
import DemoView from "./pages/DemoView";
import WarehouseDashboard from "./pages/WarehouseDashboard";
import AddWarehouseModal from "./pages/AddWarehouseModal";
import NewAuditFlow from "./pages/NewAuditFlow";
import UpgradePage from "./pages/UpgradePage";

type View = "report" | "dashboard" | "new" | "upgrade";
export default function App() {
  const [demo, setDemo] = useState<boolean>(
    () => DEV_NO_LOGIN || load<boolean>("v3:demoMode", true),
  );
  return (
    <Workspace
      key={String(demo)}
      demo={demo}
      changeMode={() => {
        save("v3:demoMode", !demo);
        setDemo(!demo);
      }}
    />
  );
}
function Workspace({
  demo,
  changeMode,
}: {
  demo: boolean;
  changeMode: () => void;
}) {
  const api = useMemo(() => new ApiClient(demo), [demo]);
  const [user, setUser] = useState<User | null>(api.user);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(
    demo ? [sampleWarehouse] : [],
  );
  const [warehouseId, setWarehouseId] = useState(
    demo ? sampleWarehouse.id : "",
  );
  const [audit, setAudit] = useState<Audit | null>(demo ? sampleAudit : null);
  const [view, setView] = useState<View>(
    user || !demo ? "dashboard" : "report",
  );
  const [auth, setAuth] = useState(!demo && !user);
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState(false);
  const [help, setHelp] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const [firstAudit, setFirstAudit] = useState<Audit | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sequence = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []);
  const warehouse = warehouses.find((w) => w.id === warehouseId) ?? null;
  const ReportView = user ? AuditDetailView : DemoView;
  const notify = useCallback((text: string, error = false) => {
    const id = ++sequence.current;
    setMessages((old) => [...old.slice(-3), { id, text, error }]);
    timers.current.push(
      setTimeout(
        () => setMessages((old) => old.filter((m) => m.id !== id)),
        error ? 9000 : 4500,
      ),
    );
  }, []);
  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 402) {
        setView("upgrade");
        return;
      }
      if (e instanceof ApiError && e.status === 401) {
        setUser(null);
        setWarehouses(demo ? [sampleWarehouse] : []);
        setAudit(demo ? sampleAudit : null);
        setView("dashboard");
        setAuth(true);
      }
      notify(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
        true,
      );
    },
    [demo, notify],
  );
  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = await api.getWarehouses();
      if (!mounted.current) return;
      setWarehouses(result);
      setWarehouseId((old) =>
        result.some((w) => w.id === old) ? old : result[0]?.id ?? "",
      );
      setUser(api.user);
    } catch (e) {
      if (mounted.current) {
        setLoadError(
          e instanceof Error ? e.message : "Could not load your workspace.",
        );
        handleError(e);
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [api, handleError]);
  useEffect(() => {
    if (demo || api.user) void refresh();
  }, [api, demo, refresh]);
  useEffect(() => {
    if (!user || !user.audits_used) return;
    const histories = warehouses
      .flatMap((w) => w.past_audits)
      .filter((a) => !a.audit_id.startsWith("audit_sample"))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    if (histories[0])
      void api
        .getAudit(histories[0].audit_id)
        .then((a) => {
          if (mounted.current) setFirstAudit(a);
        })
        .catch(() => {});
  }, [api, warehouses, user]);
  const go = (next: View) => {
    setView(next);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const dashboard = () => {
    go("dashboard");
  };
  const openAudit = async (id: string) => {
    setLoading(true);
    try {
      const a = await api.getAudit(id);
      if (!mounted.current) return;
      setAudit(a);
      setWarehouseId(a.warehouse_id);
      go("report");
    } catch (e) {
      handleError(e);
    } finally {
      if (mounted.current) setLoading(false);
    }
  };
  const showReport = () => {
    if (audit && audit.warehouse_id === warehouseId) go("report");
    else if (warehouse?.past_audits[0])
      void openAudit(warehouse.past_audits[0].audit_id);
    else dashboard();
  };
  const newAudit = () => {
    const currentUser = api.user;
    if (!currentUser) {
      setAuth(true);
      return;
    }
    setUser(currentUser);
    if (!warehouse) {
      setAdd(true);
      return;
    }
    const pending = load<string | null>(
      `pending:${demo ? "demo" : "live"}:${currentUser.id}:${warehouse.id}`,
      null,
    );
    // Resuming an accepted job must never consume or require another audit.
    if (
      !pending &&
      currentUser.plan === "free" &&
      currentUser.audits_used >= 1
    ) {
      go("upgrade");
      return;
    }
    go("new");
  };
  const addWarehouse = () => {
    if (!user) {
      setAuth(true);
      return;
    }
    setAdd(true);
    setMobile(false);
  };
  const updateAudit = (next: Audit) => {
    setAudit(next);
    setWarehouses((old) =>
      old.map((w) =>
        w.id === next.warehouse_id
          ? {
              ...w,
              past_audits: w.past_audits.some(
                (a) => a.audit_id === next.audit_id,
              )
                ? w.past_audits.map((a) =>
                    a.audit_id === next.audit_id ? toHistory(next) : a,
                  )
                : [toHistory(next), ...w.past_audits],
            }
          : w,
      ),
    );
  };
  const logout = () => {
    api.logout();
    setUser(null);
    setWarehouses(demo ? [sampleWarehouse] : []);
    setWarehouseId(demo ? "wh_apex" : "");
    setAudit(demo ? sampleAudit : null);
    setFirstAudit(null);
    go(demo ? "report" : "dashboard");
    notify("Signed out of your workspace");
  };
  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        developmentGuest={api.isDevelopmentGuest}
        warehouses={warehouses}
        warehouseId={warehouseId}
        demo={demo}
        view={view}
        open={mobile}
        onWarehouse={(id) => {
          setWarehouseId(id);
          dashboard();
        }}
        onAdd={addWarehouse}
        onDashboard={dashboard}
        onReport={showReport}
        onUpgrade={() => (user ? go("upgrade") : setAuth(true))}
        onMode={changeMode}
        onAuth={() => setAuth(true)}
        onLogout={logout}
        onHelp={() => setHelp(true)}
        onClose={() => setMobile(false)}
      />
      <div className="main-shell">
        <TopBar
          user={user}
          demo={demo}
          view={view}
          warehouse={warehouse?.warehouse_name ?? ""}
          onAuth={() => setAuth(true)}
          onMenu={() => setMobile(true)}
          onHelp={() => setHelp(true)}
        />
        <main className="main-content">
          {loading && (
            <div className="loading-strip" role="status">
              <Spinner />
              Loading your workspace…
            </div>
          )}
          {loadError && (
            <div className="error-banner" role="alert">
              {loadError}
              <button className="text-button" onClick={() => void refresh()}>
                Retry connection
              </button>
            </div>
          )}
          {!demo && !user ? (
            <section className="card live-welcome">
              <EmptyState
                icon={<ShieldCheck size={28} />}
                title="Your live workspace is ready to connect."
                description={`Sign in to your FastAPI backend at ${API_BASE_URL}. Your demo records are kept separate.`}
                action="Sign in to Live API"
                onAction={() => setAuth(true)}
              />
            </section>
          ) : (
            <>
              {view === "dashboard" && (
                <WarehouseDashboard
                  warehouse={warehouse}
                  onNew={newAudit}
                  onEdit={() => (user ? setEdit(true) : setAuth(true))}
                  onAudit={(id) => void openAudit(id)}
                  onAdd={addWarehouse}
                />
              )}
              {view === "report" && audit && warehouse && (
                <ReportView
                  key={`${audit.audit_id}-${warehouse.id}`}
                  audit={audit}
                  warehouse={warehouse}
                  api={api}
                  onBack={dashboard}
                  onUpdate={updateAudit}
                  notify={notify}
                  onError={handleError}
                />
              )}
              {view === "new" && warehouse && (
                <NewAuditFlow
                  key={warehouse.id}
                  warehouse={warehouse}
                  api={api}
                  onBack={dashboard}
                  onComplete={(a) => {
                    updateAudit(a);
                    setUser(api.user);
                    if (!firstAudit) setFirstAudit(a);
                    go("report");
                    void refresh();
                    notify("Audit complete — your report is ready");
                  }}
                  onUpgrade={() => go("upgrade")}
                  onExisting={(id) => void openAudit(id)}
                  onError={handleError}
                />
              )}
              {view === "upgrade" && (
                <UpgradePage
                  demo={demo}
                  user={user}
                  firstAudit={firstAudit}
                  currency={
                    warehouses.find((w) => w.id === firstAudit?.warehouse_id)
                      ?.currency ?? "USD"
                  }
                  onUnlock={() => {
                    try {
                      setUser(api.unlockPro());
                      notify("Pro unlocked — enjoy unlimited demo audits");
                      go(warehouse ? "new" : "dashboard");
                    } catch (e) {
                      handleError(e);
                    }
                  }}
                  onBack={dashboard}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>© 2026 FulfillAudit</span>
          <span>Clarity in every charge.</span>
          <button onClick={() => setHelp(true)}>
            Built with your privacy in mind
            <ShieldCheck size={12} />
          </button>
        </footer>
      </div>
      {auth && (
        <AuthModal
          api={api}
          onClose={() => setAuth(false)}
          onSuccess={(u) => {
            setUser(u);
            setAuth(false);
            setAudit(null);
            setFirstAudit(null);
            go("dashboard");
            void refresh();
            notify("Welcome to your FulfillAudit workspace");
          }}
        />
      )}
      {(add || edit) && (
        <AddWarehouseModal
          api={api}
          warehouse={edit && warehouse ? warehouse : undefined}
          onClose={() => {
            setAdd(false);
            setEdit(false);
          }}
          onSaved={(w) => {
            setWarehouses((old) =>
              old.some((x) => x.id === w.id)
                ? old.map((x) => (x.id === w.id ? w : x))
                : [...old, w],
            );
            setWarehouseId(w.id);
            setAdd(false);
            setEdit(false);
            go("dashboard");
            notify("Warehouse rate card saved");
          }}
        />
      )}
      {help && (
        <Modal
          title="A clearer path from invoice to credit."
          subtitle="FulfillAudit checks the math, so you can focus on your business."
          onClose={() => setHelp(false)}
        >
          <div className="help-content">
            <div>
              <BookOpen size={22} />
              <section>
                <h3>1. Set your source of truth</h3>
                <p>
                  Add your 3PL and review the rates extracted from your signed
                  contract.
                </p>
              </section>
            </div>
            <div>
              <FileCheck2 size={22} />
              <section>
                <h3>2. Audit your monthly invoice</h3>
                <p>
                  Upload the invoice and Shopify order export. Five
                  deterministic checks flag duplicate charges, ghost orders,
                  rate variances, unapproved fees, and weight outliers.
                </p>
              </section>
            </div>
            <div>
              <ShieldCheck size={22} />
              <section>
                <h3>3. Review, then recover</h3>
                <p>
                  Inspect the math, build your proof sheet, and send a claim
                  from your own inbox. Track the credit here.
                </p>
              </section>
            </div>
          </div>
          <div className="info-banner">
            <p>
              {demo
                ? "Demo Mode uses fictional sample results and browser-local storage. Uploaded files are not sent to a server. Demo sign-in is simulated."
                : "Live Mode sends your invoice and sanitized Shopify export to your configured FastAPI server. Server-side PII removal and retention policies must also be implemented by your backend."}
            </p>
          </div>
          <button
            className="btn-primary full-width"
            onClick={() => setHelp(false)}
          >
            Got it, let’s explore
            <ArrowRight size={16} />
          </button>
        </Modal>
      )}
      <Toast
        messages={messages}
        dismiss={(id) => setMessages((old) => old.filter((m) => m.id !== id))}
      />
    </div>
  );
}
