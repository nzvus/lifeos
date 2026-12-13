/** A long list in the gallery (PAT-40): 14 weighIns, eight shown then «Mostra altri». */
import { List } from "@lifeos/kit";

export function ListSection() {
  return (
    <section className="k-section g2" id="lista" aria-label="Un elenco lungo">
      <h2>Un elenco lungo (PAT-40)</h2>
      <List label="Pesate">
        {Array.from({ length: 14 }, (_, i) => (
          <p key={i} className="k-infotile">
            {"Pesata " + (i + 1)}
          </p>
        ))}
      </List>
    </section>
  );
}
