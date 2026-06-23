const ACTION_META = {
  CREATE: { label: 'Submitted', tone: 'pending', icon: '✦' },
  APPROVE: { label: 'Approved', tone: 'approved', icon: '✓' },
  REJECT: { label: 'Rejected', tone: 'rejected', icon: '✕' },
  RESUBMIT: { label: 'Resubmitted', tone: 'pending', icon: '↺' },
  SUBMIT_ACQUITTAL: { label: 'Acquittal Submitted', tone: 'pending', icon: '⬆' },
  CLOSE: { label: 'Closed', tone: 'closed', icon: '⛁' }
};

function formatTimestamp(ts) {
  const d = new Date(ts.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString();
}

export default function Timeline({ logs }) {
  if (!logs || logs.length === 0) {
    return <p className="muted">No history yet.</p>;
  }
  return (
    <ol className="timeline">
      {logs.map((log) => {
        const meta = ACTION_META[log.action] || { label: log.action, tone: 'pending', icon: '•' };
        return (
          <li key={log.id} className={`timeline-item timeline-${meta.tone}`}>
            <span className="timeline-dot">{meta.icon}</span>
            <div className="timeline-content">
              <div className="timeline-header">
                <strong>{meta.label}</strong>
                <span className="timeline-meta">
                  {log.user_name} &middot; {log.user_role}
                </span>
              </div>
              <div className="timeline-time">{formatTimestamp(log.timestamp)}</div>
              {log.comments && <p className="timeline-comment">&ldquo;{log.comments}&rdquo;</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
