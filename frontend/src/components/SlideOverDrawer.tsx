import { ArrowDown, ArrowUpRight, BookOpen, CheckCheck, FileSearch, ShieldCheck } from 'lucide-react';
import { Modal, Badge } from './ui';
import { checkLabel, money } from '../lib/format';
import type { Currency, Discrepancy } from '../types';
export default function SlideOverDrawer({ item, currency, selected, onSelect, onClose }: { item: Discrepancy; currency: Currency; selected: boolean; onSelect: () => void; onClose: () => void }) {
  return <Modal drawer title="The numbers behind the flag" subtitle="A transparent, line-by-line explanation." onClose={onClose}>
    <div className="drawer-order"><span className="eyebrow">ORDER REFERENCE</span><h2 className="mono">{item.order_id}</h2><Badge tone="rose">{checkLabel(item.check_type)}</Badge></div>
    <div className="drawer-section"><h3><FileSearch size={17} />What we found</h3><p>{item.reason}.</p>{item.evidence && <div className="evidence-box">{item.evidence}</div>}</div>
    <div className="drawer-section"><h3><BookOpen size={17} />Deterministic math proof</h3><div className="math-proof"><div><span>Billed by your 3PL</span><strong className="mono">{money(item.billed, currency)}</strong></div><div><span>Expected under contract</span><strong className="mono">− {money(item.expected, currency)}</strong></div><div className="math-result"><span>Flagged overcharge</span><strong className="mono">{money(item.variance, currency)}</strong></div></div><div className="formula"><ArrowDown size={15} /><p>{item.proof ?? `${money(item.billed, currency)} billed − ${money(item.expected, currency)} expected = ${money(item.variance, currency)} overcharge. ${item.reason}.`}</p></div></div>
    <div className="proof-note"><ShieldCheck size={20} /><div><strong>Calculated, never guessed.</strong><p>Every flag comes from a deterministic rule. Review the supporting evidence before sending a claim.</p></div></div>
    <div className="drawer-footer"><button className={selected ? 'btn-secondary full-width' : 'btn-primary full-width'} onClick={onSelect}>{selected ? <CheckCheck size={17} /> : <ArrowUpRight size={17} />}{selected ? 'Selected · remove from packet' : 'Select for dispute packet'}</button><p className="form-note center">Close with <kbd>esc</kbd></p></div>
  </Modal>;
}
