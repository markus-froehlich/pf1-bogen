/** Link auf eine externe Seite (prd.5footstep.de, GitHub Gist, …). Öffnet immer in neuem Tab bzw.
 * (iOS-Homescreen-App) im eingeblendeten Fenster; die App bleibt offen.
 * Die frühere Einstellung „Links öffnen: App | Browser | Safari“ ist entfernt (2026-12-06): „Browser“ öffnete
 * aus der Homescreen-App nicht Safari, am Desktop ersetzte es die App im selben Tab; das inoffizielle
 * Schema x-safari-https:// meldete am iPhone „Adresse ungültig“. */
export function RefLink({ href, className, title, children, onClick }) {
  return (
    <a
      className={className}
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
      onClick={e => { e.stopPropagation(); onClick?.(e) }}
    >
      {children}
    </a>
  )
}
