// Ikone donje trake na treningu i profilu: crtane za klub (šipka, alati, pehar…).
// Klasa .f označava plohe koje se ispune kad je dio odabran (training.css, .tp-ic).

const svg = {
  className: 'tp-ic', width: 25, height: 25, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
}

export function ProgramIcon() {
  return (
    <svg {...svg}>
      <path d="M1.4 12h1.8M5.8 12h1.6M10.4 12h3.2M16.6 12h1.6M20.8 12h1.8" />
      <rect className="f" x="3.2" y="8.2" width="2.6" height="7.6" rx="1" />
      <rect className="f" x="7.4" y="4.8" width="3" height="14.4" rx="1.1" />
      <rect className="f" x="13.6" y="4.8" width="3" height="14.4" rx="1.1" />
      <rect className="f" x="18.2" y="8.2" width="2.6" height="7.6" rx="1" />
    </svg>
  )
}

export function HubIcon() {
  return (
    <svg {...svg}>
      <rect className="f" x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect className="f" x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect className="f" x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <path d="M17 13.6v6.8M13.6 17h6.8" />
    </svg>
  )
}

export function MeetIcon() {
  return (
    <svg {...svg}>
      <path className="f" d="M7.2 3.8h9.6v5.4a4.8 4.8 0 0 1-9.6 0z" />
      <path d="M7.2 5.6H3.9v1.2a3.6 3.6 0 0 0 3.6 3.6M16.8 5.6h3.3v1.2a3.6 3.6 0 0 1-3.6 3.6M12 14v3.2" />
      <path className="f" d="M8.4 20.4c0-1.8 1.4-3.2 3.6-3.2s3.6 1.4 3.6 3.2z" />
    </svg>
  )
}

export function ProgressIcon() {
  return (
    <svg {...svg}>
      <path d="M3.5 3.5v15.2c0 1 .8 1.8 1.8 1.8h15.2" />
      <path d="M7.5 15.2l4-4.6 3 2.6 5-6.4" />
      <circle className="f" cx="19.5" cy="6.8" r="1.7" />
    </svg>
  )
}

export function RecordIcon() {
  return (
    <svg {...svg}>
      <path d="M8 3.4l2.6 5.2M16 3.4l-2.6 5.2" />
      <circle className="f" cx="12" cy="14.8" r="5.8" />
    </svg>
  )
}

export function RankIcon() {
  return (
    <svg {...svg}>
      <rect className="f" x="3" y="12.4" width="5.4" height="8.1" rx="1" />
      <rect className="f" x="9.3" y="5" width="5.4" height="15.5" rx="1" />
      <rect className="f" x="15.6" y="9.4" width="5.4" height="11.1" rx="1" />
    </svg>
  )
}

export function SettingsIcon() {
  return (
    <svg {...svg}>
      <path d="M3.5 7.4h7.2M16.1 7.4h4.4M3.5 16.6h4.4M13.3 16.6h7.2" />
      <circle className="f" cx="13.4" cy="7.4" r="2.7" />
      <circle className="f" cx="10.6" cy="16.6" r="2.7" />
    </svg>
  )
}
