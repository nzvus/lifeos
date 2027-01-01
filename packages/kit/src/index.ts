/**
 * @lifeos/kit — one stylesheet (`styles/kit.css` + `styles/tokens.css`),
 * one icon registry, one formatter and the components every v2 screen is
 * made of (docs/spec/patterns.md). It mirrors the design boards one to one.
 */
export { F, MET, PART, type Level, type State } from "./format";
export { addDays, monthOf, weekOf } from "./calendar";
export { dragShift, lockAxis, type Drag } from "./swipe-axis";
export { resolveGlyph, type GlyphOf, type IconRegistry } from "./glyph";
export { ICONS } from "./icons.generated";
export { Glyph, type GlyphSize } from "./Glyph";
export { saveTyped, useWaits } from "./waits";
export {
  Box,
  MiniScore,
  RowScore,
  type BoxAct,
  type RailKey,
  type BoxBand,
  type BoxDoor,
  type BoxEntry,
} from "./Box";
export { MealBox } from "./MealBox";
export { ShutBox, SHUT_ROW, ThingBox, type ThingBoxPlace } from "./ThingBox";
export {
  ActionRow,
  PlanBox,
  slotDoor,
  type PlanMeasures,
  type PlanAction,
  type PlanHalves,
  type PlanSlot,
  type PlanBand,
  type PlanInstrument,
  type LiveGround,
  type PlanVariant,
} from "./PlanBox";
export { ChipRow, type ChipItem } from "./ChipRow";
export {
  VariantChip,
  VariantRow,
  type VariantFace,
  type VariantTile,
} from "./VariantRow";
export { FactRow, type Fact } from "./FactRow";
export {
  Dock,
  StepTiles,
  type DockChip,
  type DockEdit,
  type DockAdd,
  type DockStepTile,
  type DockThing,
} from "./Dock";
export { BarcodeBand, type BarcodeState } from "./BarcodeBand";
export { Preview, type PreviewMark } from "./Preview";
export { DrawnTile, InfoTile, type InfoTileData } from "./InfoTile";
export { withSource, type NumberSource, type SourceFor } from "./number-source";
export { AboutTile, AboutWords, useAbout, type AboutText } from "./About";
export type { Term } from "./terms";
export { ListHead } from "./ListHead";
export { AddTile, addResults, type AddResult } from "./AddTile";
export { MergeInPlace, PickInPlace } from "./MergeInPlace";
export { IngredientTable, type IngredientRow } from "./IngredientTable";
export { Verdict } from "./Verdict";
export { FitLine } from "./FitLine";
export { fitScale, FIT_FLOOR } from "./fit";
export { PartsBand } from "./PartsBand";
export { MacroRings } from "./MacroRings";
export { EnergyBars, BarPiece } from "./EnergyBars";
export { RingBar } from "./RingBar";
export { DayHours, type DayHoursData, type DayLane } from "./DayHours";
export { SaidTile } from "./SaidTile";
export { SmallFacts, SleepDial, type SmallFactData, type FactDraw } from "./SmallFact";
export { DayCard, type DayCardData } from "./DayCard";
export { WeatherTile } from "./WeatherTile";
export {
  balanceTone,
  energyGeo,
  eatenParts,
  spentParts,
  eatenStrip,
  spendStrip,
  type EnergyData,
  type EnergyMeal,
} from "./energy";
export { PageSwipe } from "./PageSwipe";
export { type BoxDetails } from "./meal-doors";
export { PageHeader } from "./PageHeader";
export { Page, Section, Group, type Flow, type Holds, type Send } from "./Frame";
export { Say, type SayAs } from "./Say";
export { Key, Choices, type KeyRank, type Option } from "./Press";
export { BareField } from "./BareField";
export { Slider } from "./Slider";
export { Skyline } from "./Skyline";
export { Weather, type WeatherData } from "./Weather";
export { LineCells } from "./LineCells";
export { CameraView } from "./CameraView";
export { ScreenAsk } from "./ScreenAsk";
export { Drop } from "./Drop";
export { Stats } from "./Stats";
export { SwipeRow } from "./SwipeRow";
export { SHELL_LOOK } from "./shell-look";
export { OnRail } from "./OnRail";
export { dockTop, onDock } from "./found";
export { tint, type Tint } from "./tint";
export { NavBar, AreaFilter, PLACES, type Area, type Place } from "./NavBar";
export { DateNav, type DayBars, type Rhythm } from "./DateNav";
export { levelsFrom, useLevel, nextLevel, readLevel } from "./levels";
export { useHeld, HeldKeep, heldHere, heldStore, NO_HELD, type Held } from "./held";
export { HELD_COOKIE } from "./held-name";
export { DayPart, EmptyTime, type DayPartName } from "./DayPart";
export { DayTotal, type DayPulled, type DaySaid } from "./DayTotal";
export { DayHero, type DayHeroData } from "./DayHero";
export { skyAt, skyStyle } from "./sky";
export { RangeNav, type RangePreset } from "./RangeNav";
export { Swipe } from "./Swipe";
export { Go, isHere, useGo, useGoLinks, useGoNew } from "./go";
export { List, useNext } from "./List";
export { useInside } from "./inside-late";
export { Time, type TimeLevel } from "./Time";
export { type TimeDay, type TimeDays } from "./time-days";
export { focusBack, focusOnDay, type OnDay } from "./time-focus";
export { listWindow, LIST_WINDOW } from "./list";
export { Chart, chartGeometry, type ChartData } from "./Chart";
export { Progress, type ProgressData } from "./Progress";
export {
  Cube,
  firstCut,
  type CubeData,
  type CubePart,
  type CubeSet,
  type CubeGroup,
  type CubeHands,
} from "./Cube";
export { Field, FormError, type FieldOption, type FieldProps } from "./Field";
export { KCAL, MICRO, Nutrients } from "./Nutrients";
export { OwnNutrients } from "./OwnNutrients";
export { MicroSky } from "./MicroSky";
export { Score, ScoreBars, type CriteriaData, type CriteriaFilter } from "./Score";
export { Trend, type TrendData } from "./Trend";
export { energyL1 } from "./energy-rows";
export { ChartHead, type ChartHeadValue } from "./ChartHead";
export { Forms, type FormItem, type FormLook } from "./Forms";
export { MeasureTree, MeasureDays, type MNode } from "./MeasureTree";
export { MeasureView, measureLabel, type MeasureViewSpec } from "./MeasureView";
export { DoneCells, DoneDay, type DoneState } from "./Done";
export {
  energyStrip,
  nutrientsL1,
  heatLevel,
  HEAT_WORDS,
  KIND_UNKNOWN,
  KINDS as MACRO_KINDS,
  type HeatLevel,
  type HeatZone,
  type LimitKey,
  type MacroKey,
  type NutrientsData,
} from "./nutrient-rows";
export { WORDS } from "./words";
export { fold, find, matchScore, distance, usesAtHour, type Findable } from "./find";
export {
  collect,
  compareOn,
  matchOf,
  capOf,
  firstWay,
  NOW,
  USE,
  NAME,
  FAV,
  SIDE_WINDOW,
  SIDE_STEP,
  type CollectionRow,
  type Way,
} from "./collection";
export {
  ChoiceList,
  choiceRows,
  CHOICE_SEARCH_FROM,
  type ChoiceOption,
  type ChoiceSort,
} from "./ChoiceList";
export {
  Collection,
  pickChip,
  pickSort,
  type CollectionItem,
  type CollectionChip,
  type CollectionPick,
} from "./Collection";
export { Find, type FindItem } from "./Find";
export { TOAST_MS, toastReducer, type ToastData } from "./toast";
export { KeyToast, PageSaid, sayPage, Toast, useToast } from "./Toast";
export { Keys, useUndos } from "./keys";
export { MADE, stored, storedOnce } from "./saving";
export { useTapSave } from "./SavedForm";
export { ToastSlot } from "./ToastSlot";
export { Sheet, SheetInline } from "./Sheet";
export { useLeave, useOpenMove } from "./leave";
export { Confirm } from "./Confirm";
export { EmptyState } from "./EmptyState";
export { Banner } from "./Banner";
export { SortChips } from "./SortChips";
export { splitActions, type ObjectVerb } from "./actions";
export { ObjectActions } from "./ObjectActions";
export { ObjectPage } from "./ObjectPage";
export { EntryHeader, type EntryStatus } from "./EntryHeader";
export { formFields, readForm, type FormFieldSpec, type FormValue } from "./form";
export { ObjectForm } from "./ObjectForm";
export { Recurrence } from "./Recurrence";
export { Repeat, RepeatWait, WeekDots, type RepeatAt, type RepeatDraft } from "./Repeat";
export {
  RECURRENCE_KINDS,
  readRecurrence,
  recurrenceText,
  startOf,
  type Recurrence as RecurrenceValue,
  type RecurrenceKind,
} from "./recurrence";
export {
  Stepper,
  StepEnds,
  readTyped,
  stepBy,
  type StepEnd,
  type StepEndsProps,
} from "./Stepper";
export { groupedField, groupedNeed, typedNumber, ungrouped } from "./typed-number";
export { InPlace } from "./InPlace";
export { MergeSheet } from "./MergeSheet";
export { Library, type LibraryRow, type LibrarySection } from "./Library";
export { Composer, type ComposerLine } from "./Composer";
export { Timer } from "./Timer";
export { ClockKey, LiveFoot, LiveStrip } from "./Live";
export { LiveHead } from "./LiveHead";
export type { LiveLeft, LivePart, LiveStripData } from "./Live";
export {
  LiveChips,
  LiveSet,
  LiveSteps,
  LiveViews,
  type Judged,
  type LiveBar,
  type LiveHalf,
  type LiveChip,
  type LiveVerb,
  type LiveMark,
  type LiveStep,
  type LiveAdviceData,
} from "./LiveRun";
export {
  BandRows,
  BlockHead,
  LiveCard,
  PairTiles,
  StackCells,
  type LiveCardData,
} from "./LiveCard";
export { timerClock, type TimerClock, type TimerPhase } from "./timer";
export { Capture, captureIdle, type CaptureItem } from "./Capture";
export { Band, BandBar, Judge, scoreBand, type BandRuler } from "./Band";
export { ContextLine } from "./ContextLine";
export {
  addLine,
  moveLine,
  readLines,
  readOrder,
  removeLine,
  setQuantity,
} from "./composer";
export { inPlaceCommit, type InPlaceCommit } from "./inplace";
export { whySections, isUnknown, unknownWords, type WhyDeclaration } from "./why";
export { Why } from "./Why";
export { Unknown } from "./Unknown";
export { TimeField } from "./TimeInput";
export {
  ClockPicker,
  advisedRuns,
  clockDay,
  parseClock,
  typedClock,
  type ClockSpan,
  type ClockWords,
} from "./ClockPicker";
export { brandTint } from "./brand-tint";
export { PrepTiles, type PrepOption, type PrepTouch } from "./PrepTiles";
export { factorsBy } from "./prep-factors";
