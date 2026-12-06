/** Rückgängig für Listen-Editoren (EditSheet snapshot): Liste beim Öffnen merken, beim Rückgängig zurückschreiben. */
export const listSnapshot = (list, setList) => () => { const prev = list; return () => setList(() => prev) }
