# One shape for every information tile (PAT-51, VIS-111; the user's 26 Dec)

## `DrawnTile`
- Kind: Fact
- Asked: «put a drawing alone in the tile of the same ground»; «a tile that is only read, nothing on a tap»
- Found: InfoTile passed over: it says words, its name and its text on one line, and a drawing is neither; it lives in the same file, so the class is written once;
  Unknown used: it stands in it (`tile`); AboutTile passed over: it asks for a text by its key; AboutWords passed over: the texts, no tile;
  FactRow, EditTile and MeasureNumber passed over: a value with its label, edited in place; GroundSlot passed over: a session's chips and card;
  Trend passed over: lines over time on its own ground; Cube passed over: levels to tap; Progress passed over: the tile is the instrument itself;
  WeatherCard and WeatherTile passed over: the day's weather only; DayCard passed over: a whole day;
  PrepTilesWaiting passed over: a row still being read, shimmering; LineAddRead passed over: a food's search; useValueEdit passed over: a hook that edits a value
- Goes: six `<div className="k-infotile">` written by hand: `Unknown`, the gallery's four states and its engine views; a test keeps the class in this one file
- For: the ground under a drawing that stands alone (a value not known in a page's own section); read, never touched
- Shows: the drawing given to it, nothing of its own
- Grows: no
- States: every state is the drawing's own; empty never, its caller always gives one; it holds no data and makes no change
- Also: no other place: every hand-made tile of this class is moved in this change
- Behind: nothing
