/** A long list in the gallery (PAT-40): 14 rows, 8 shown, then «Mostra altri». */
import { List } from "@lifeos/kit";

export function ListSample() {
  return (
    <List label="Pesate">
      {Array.from({ length: 14 }, (_, i) => (
        <p key={i} className="k-infotile">
          {"Pesata " + (i + 1)}
        </p>
      ))}
    </List>
  );
}
