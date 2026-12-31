import { ArrowUpRight, Boxes, ChevronDown, CircleHelp, FileCheck2, FlaskConical, LayoutDashboard, LogOut, Plus, ShieldCheck, Warehouse as WarehouseIcon, Zap } from 'lucide-react';
import type { User, Warehouse } from '../types';
export interface SidebarProps {
  user: User | null; developmentGuest: boolean; warehouses: Warehouse[]; warehouseId: string; demo: boolean; view: string; open: boolean;
  onWarehouse: (id: string) => void; onAdd: () => void; onDashboard: () => void; onReport: () => void;
  onUpgrade: () => void; onMode: () => void; onAuth: () => void; onLogout: () => void; onHelp: () => void; onClose: () => void;
}
export default function Sidebar(p: SidebarProps) {
  return <><div className={`sidebar-shade ${p.open ? 'visible' : ''}`} onClick={p.onClose} /><aside className={`sidebar ${p.open ? 'sidebar-open' : ''}`}>
    <button className="brand" onClick={p.onReport}><span className="brand-symbol"><Boxes size={24} strokeWidth={1.7} /></span>Fulfill<span>Audit</span><span className="brand-period">.</span></button>
    <div className="workspace-switch"><span className="workspace-avatar">E<span>&</span>O</span><div><strong>{p.demo ? 'Ember & Oak' : 'Your workspace'}</strong><small>{p.user ? 'Brand workspace' : 'Sample workspace'}</small></div><ChevronDown size={14} /></div>
    <div className="nav-section-label">WORKSPACE</div>
    <nav aria-label="Main navigation">
      <button className={`nav-link ${p.view === 'dashboard' ? 'active' : ''}`} onClick={p.onDashboard}><LayoutDashboard size={18} />Overview</button>
      <button className={`nav-link ${p.view === 'report' ? 'active' : ''}`} onClick={p.onReport}><FileCheck2 size={18} />Audit reports<span className="nav-count">{p.warehouses.reduce((n, w) => n + w.past_audits.length, 0)}</span></button>
    </nav>
    <div className="nav-section-label warehouse-label">3PL WAREHOUSES<span>{p.warehouses.length.toString().padStart(2, '0')}</span></div>
    <nav aria-label="Warehouses">{p.warehouses.map(w => <button key={w.id} className={`warehouse-link ${p.warehouseId === w.id ? 'selected' : ''}`} onClick={() => p.onWarehouse(w.id)}><WarehouseIcon size={17} /><span>{w.warehouse_name}<small><span className="connection-dot" />{w.currency} · Connected</small></span></button>)}</nav>
    <button className="add-warehouse" onClick={p.onAdd}><Plus size={16} />Add 3PL warehouse</button>
    <div className="sidebar-bottom">
      <div className="plan-card"><div><span className="plan-icon"><Zap size={14} /></span><strong>{p.user?.plan === 'pro' ? 'Pro plan' : p.user ? 'Free plan' : 'Your next margin win'}</strong>{p.user?.plan === 'pro' && <span className="mini-pro">PRO</span>}</div><p>{p.user?.plan === 'pro' ? 'Unlimited audits. More peace of mind.' : p.user ? `${Math.max(0, 1 - p.user.audits_used)} of 1 free audit left` : 'Find the fees hiding in plain sight. Your first audit is on us.'}</p><button onClick={p.user ? p.onUpgrade : p.onAuth}>{p.user?.plan === 'pro' ? 'View your plan' : p.user ? 'Upgrade to Pro' : 'Try your first audit'}<ArrowUpRight size={14} /></button></div>
      <button className="nav-link help-link" onClick={p.onHelp}><CircleHelp size={17} />Help & getting started<ArrowUpRight size={14} /></button>
      <div className="mode-switch"><FlaskConical size={15} /><span>{p.demo ? 'Demo mode' : 'Live API'}<small>{p.demo ? 'Explore with sample data' : 'localhost:8000'}</small></span><button className={`toggle ${p.demo ? 'on' : ''}`} role="switch" aria-checked={p.demo} aria-label="Demo mode" onClick={p.onMode}><span /></button></div>
      {p.developmentGuest ? <div className="account-row"><span className="account-avatar">DEV</span><span>Development workspace<small>No sign-in required</small></span></div> : p.user ? <button className="account-row" onClick={p.onLogout} title="Sign out"><span className="account-avatar">{p.user.email.slice(0, 2).toUpperCase()}</span><span>{p.user.email}<small>Sign out of workspace</small></span><LogOut size={15} /></button> : <div className="sidebar-trust"><ShieldCheck size={13} />Your data. Always yours.</div>}
    </div>
  </aside></>;
}
