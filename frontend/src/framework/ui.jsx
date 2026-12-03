// 업무 페이지에서 가져다 쓰는 공통 화면 부품. modules/*/frontend 는 "@base" 로 import 한다.
import { useEffect } from "react";

export function PageHeader({ title, description, actions }) {
    return (
        <div className="page-header">
            <div>
                <h1 className="page-header__title">{title}</h1>
                {description && <p className="page-header__desc">{description}</p>}
            </div>
            {actions && <div className="page-header__actions">{actions}</div>}
        </div>
    );
}

export function Card({ title, actions, children, className = "" }) {
    return (
        <section className={`card ${className}`}>
            {(title || actions) && (
                <div className="card__head">
                    <h2 className="card__title">{title}</h2>
                    {actions && <div className="card__actions">{actions}</div>}
                </div>
            )}
            {children}
        </section>
    );
}

/** kind: info | success | warning | error */
export function Notice({ kind = "info", children }) {
    return <div className={`notice notice--${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</div>;
}

export function EmptyState({ title, hint }) {
    return (
        <div className="empty">
            <div className="empty__title">{title}</div>
            {hint && <div className="empty__hint">{hint}</div>}
        </div>
    );
}

export function Spinner({ label = "불러오는 중..." }) {
    return <div className="spinner">{label}</div>;
}

export function Badge({ kind = "gray", children }) {
    return <span className={`badge badge--${kind}`}>{children}</span>;
}

export function Modal({ title, onClose, children, wide = false }) {
    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);
    return (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
            <div className={`modal ${wide ? "modal--wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
                <div className="modal__head">
                    <h2>{title}</h2>
                    <button type="button" className="modal__close" onClick={onClose} aria-label="닫기">×</button>
                </div>
                <div className="modal__body">{children}</div>
            </div>
        </div>
    );
}

export function formatDateTime(value) {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatNumber(value, digits = 0) {
    if (value === null || value === undefined || value === "") return "-";
    return Number(value).toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
