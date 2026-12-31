import { CheckCircle2, CircleAlert, X } from 'lucide-react';
export interface ToastMessage { id: number; text: string; error?: boolean }
export default function Toast({ messages, dismiss }: { messages: ToastMessage[]; dismiss: (id: number) => void }) {
  return <div className="toast-stack" aria-live="polite">{messages.map(m => <div key={m.id} className={`toast ${m.error ? 'toast-error' : ''}`} role={m.error ? 'alert' : 'status'}>{m.error ? <CircleAlert size={19} /> : <CheckCircle2 size={19} />}<span>{m.text}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => dismiss(m.id)}><X size={15} /></button></div>)}</div>;
}
