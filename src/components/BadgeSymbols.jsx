// The symbols share a 40 × 40 grid with the pin, quill and tier ornaments.
export function Earth() {
  return <g>
    <path fill="var(--edge)" d="M13 10h8v1h3v2h2v3h1v9h-2v3h-3v2H12v-1H9v-3H7V15h2v-3h4z"/>
    <path fill="#285587" d="M13 11h8v1h3v2h1v2h1v8h-2v3h-3v2h-8v-1h-3v-3H8v-9h2v-3h3z"/>
    <path fill="#449fce" d="M13 11h7v1h3v3h1v7h-3v3h-4v1h-6v-2H9v-9h2v-2h2z"/>
    <path fill="#8ade99" d="M11 13h8v2h-3v2h-2v2h-2v2h-2v-2H8v-3h2v-2h1zM12 20h5v1h3v3h-2v2h-2v2h-2v-4h-2zM21 13h2v2h-2v2h-3v-2h3z"/>
    <path fill="#d6ffb1" d="M11 14h4v1h-3v2h-2v-2h1zM13 21h3v1h-3z"/>
    <path fill="var(--metal)" d="M13 10h8v1h3v1h-4v-1h-7zM8 15h1v-2h2v-2h3v1h-2v2h-2v2H9v5H8zM10 26h2v2h8v1h-8v-1h-2z"/>
    <path fill="#ebffff" d="M13 11h4v1h-4zM9 15h2v2H9z"/>
  </g>;
}

export function Capitol() {
  return <g>
    <path fill="var(--edge)" d="M15 10h4v3h3v2h2v3h3v4h-2v4h2v4H7v-4h2v-5H7v-3h3v-3h2v-2h3z"/>
    <path fill="var(--shade)" d="M10 18h14v10H10z"/>
    <path fill="var(--metal)" d="M16 9h2v4h3v1h2v2h1v2H10v-2h1v-2h2v-1h3zM8 19h18v2H8zM9 26h16v1H9zM8 28h18v2H8z"/>
    <path fill="var(--light)" d="M14 13h3v1h-2v1h-1v3h-3v-2h1v-2h2zM8 19h15v1H8zM10 21h2v5h-2zM15 21h2v5h-2zM20 21h2v5h-2zM8 28h12v1H8z"/>
    <path fill="#ff8961" d="M18 9h5v3h-5z"/>
  </g>;
}

export function Liberty() {
  return <g>
    {/* Raised arm and draped robe */}
    <path fill="#185059" d="M8 12h4v4h2v2h3v2h5v2h2v7h-2v2H11v-4h1v-5h-2v-3H9v-4H8z"/>
    <path fill="#51b9a2" d="M9 12h2v4h1v2h2v2h3v1h5v7h-2v2h-8v-3h1v-6h-2v-3h-1v-3H9z"/>
    <path fill="#a2f5ce" d="M9 12h1v4H9zM11 17h1v2h2v2h-2v-2h-1zM14 21h2v2h-1v3h-1v3h-2v-2h1v-4h1zM16 27h1v3h-1z"/>
    <path fill="#257574" d="M20 21h2v2h-2v2h-2v2h-2v-2h1v-2h2v-1h1zM19 26h1v4h-2v-2h1z"/>
    {/* Face, diadem and seven rays */}
    <path fill="#194e53" d="M15 14h7v6h-2v2h-4v-2h-1z"/>
    <path fill="#7ad9b6" d="M16 16h5v4h-2v1h-2v-1h-1z"/>
    <path fill="#d1ffdc" d="M16 16h3v3h-2v-1h-1z"/>
    <path fill="#194e53" d="M16 17h1v1h-1zM19 17h1v1h-1z"/>
    <path fill="#8deac3" d="M18 9h1v4h-1zM14 10h1v1h1v2h1v1h-2v-2h-1zM22 10h1v2h-1v2h-2v-1h1v-2h1zM12 12h1v1h2v2h-1v-1h-2zM24 12h1v2h-2v1h-1v-2h2zM12 15h3v1h-3zM22 15h3v1h-3z"/>
    <path fill="#389988" d="M15 14h1v-1h5v1h1v2h-7z"/>
    <path fill="#cdffe1" d="M15 15h2v-1h3v1h2v1h-7z"/>
    {/* Torch */}
    <path fill="#ff862e" d="M9 4h1v2h2v3h-1v1H8V9H7V7h1V6h1z"/>
    <path fill="#ffe976" d="M9 5h1v2h1v2h-1v1H8V8h1z"/>
    <path fill="#fff9cd" d="M9 8h1v2H9z"/>
    <path fill="#20585b" d="M7 10h5v2h-1v2H8v-2H7z"/>
    <path fill="var(--metal)" d="M7 10h5v1H7zM9 11h1v2H9zM11 30h11v1H11z"/>
  </g>;
}
