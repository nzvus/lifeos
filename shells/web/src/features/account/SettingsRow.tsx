/**
 * A row of Impostazioni (VIS-111, VIS-40): the Library's row, its head in tiles (icon, name,
 * value), and under it what the row says, each a tile. A row with a page is one link.
 */
import { Box, InfoTile, type BoxEntry } from "@lifeos/kit";

export function SettingsRow({
  entry,
  note,
}: {
  entry: Omit<BoxEntry, "meta" | "pills">;
  note: string;
}) {
  return (
    <Box density="row" rail={false} bands drawing={false} entry={entry}>
      <div className="k-zones">
        <InfoTile text={note} />
      </div>
    </Box>
  );
}
