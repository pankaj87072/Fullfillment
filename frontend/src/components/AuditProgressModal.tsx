import { Check, Fingerprint, ScanLine, ShieldCheck, Calculator, Layers } from 'lucide-react';
import { Modal, Spinner } from './ui';
import type { AuditStatus } from '../types';
const stages = [ { icon: Fingerprint, label: 'Verifying SHA-256 duplicate protection', text: 'One invoice. One audit. No double counting.' }, { icon: ShieldCheck, label: 'Stripping customer PII & mapping columns', text: 'Keeping only the data your audit needs.' }, { icon: ScanLine, label: 'Running 5 deterministic checks', text: 'Matching every charge to your contract.' }, { icon: Calculator, label: 'Computing SKU landed costs', text: 'Turning fulfillment charges into clear unit economics.' } ];
export default function AuditProgressModal({ status, demo, onClose }: { status: AuditStatus; demo: boolean; onClose: () => void }) {
  const step = { QUEUED: 0, PARSING: 1, AUDITING: 2, COMPLETED: 3, FAILED: 2 }[status];
  return <Modal title="A little clarity is on its way." subtitle={demo ? 'Simulating an audit with illustrative sample results.' : 'Your invoice is being checked against your agreed rates.'} onClose={onClose}>
    <div className="progress-visual"><Layers size={35} /><span className="pulse-ring" /></div><div className="audit-stages">{stages.map((s, i) => <div key={s.label} className={`audit-stage ${i === step ? 'current' : ''} ${i < step ? 'complete' : ''}`}><span className="stage-icon">{i < step ? <Check size={18} /> : i === step ? <Spinner /> : <s.icon size={18} />}</span><div><strong>{s.label}</strong><p>{s.text}</p></div></div>)}</div><div className="progress-track"><span style={{ width: `${(step + 1) * 25}%` }} /></div><p className="form-note center">{status} · You can close this window; this page will keep checking progress.</p>
  </Modal>;
}
