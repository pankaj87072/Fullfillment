import { useId, useRef, useState } from 'react';
import { CheckCircle2, FileText, UploadCloud, X } from 'lucide-react';
export default function Dropzone({ file, accept, title, subtitle, onFile, disabled = false }: { file: File | null; accept: string; title: string; subtitle: string; onFile: (file: File | null) => void; disabled?: boolean }) {
  const id = useId(); const ref = useRef<HTMLInputElement>(null); const [over, setOver] = useState(false); const [error, setError] = useState('');
  const pick = (f: File | undefined) => { setOver(false); if (!f) return; if (!accept.split(',').some(ext => f.name.toLowerCase().endsWith(ext.trim()))) { setError(`Choose a ${accept.replaceAll(',', ' or ')} file.`); return; } if (f.size > 25 * 1024 * 1024) { setError('Choose a file smaller than 25 MB.'); return; } setError(''); onFile(f); };
  return <div><div className={`dropzone ${over ? 'drag-over' : ''} ${file ? 'has-file' : ''}`} onDragOver={e => { e.preventDefault(); if (!disabled) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); if (!disabled) pick(e.dataTransfer.files[0]); }}>
    <input ref={ref} id={id} type="file" accept={accept} disabled={disabled} className="sr-only" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    <button type="button" className="dropzone-main" disabled={disabled} onClick={() => ref.current?.click()}><span className="upload-icon">{file ? <FileText size={25} /> : <UploadCloud size={25} />}</span><strong>{file?.name ?? title}</strong><span>{file ? `${(file.size / 1024).toFixed(1)} KB · Ready to upload` : subtitle}</span><span className="dropzone-browse">{file ? <><CheckCircle2 size={14} />File ready · click to replace</> : <>Click to browse <span>or drag and drop</span></>}</span></button>
    {file && <button type="button" className="icon-button remove-file" aria-label={`Remove ${file.name}`} onClick={() => onFile(null)} disabled={disabled}><X size={16} /></button>}
  </div>{error && <p className="field-error" role="alert">{error}</p>}</div>;
}
