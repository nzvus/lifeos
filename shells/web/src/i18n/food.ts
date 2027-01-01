/**
 * The words of a food's and a meal's sections on the generic object page (PAT-04, PAT-30;
 * change 2026-11-07-food-meal) and of their create forms. PAT-81, PAT-93.
 */
import { saidSource } from "@lifeos/core/food/source";
import { F } from "@lifeos/kit";

/** «×1,25»: made once, a new one at each call took 28 ms of a day's change on a slow phone. */
const TIMES = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2 });

export const food = {
  per100: (unit: string) => `valori per 100 ${unit}`,
  uses: (n: number) =>
    n > 0
      ? "usato " + F.plural(n, "volta", "volte") + " in 90 giorni"
      : "non usato negli ultimi 90 giorni",
  score: {
    title: "Voto per 100 kcal",
    meta: "tocca per le parti: densità di nutrienti e limiti, sugli obiettivi di oggi",
  },
  look: {
    title: "Così appare",
    meta: (unit: string) => `100 ${unit}: macro, tipi, vitamine e minerali`,
    micros: (unit: string) => `stime · in 100 ${unit}, su quanto serve al giorno`,
  },
  /** A food or a meal made in place in the Library (his §226–§228, K2). */
  make: {
    cibo: "Nuovo ingrediente",
    assunzione: "Nuova assunzione",
    pasto: "Nuovo pasto",
    foodName: "Nome, o codice a barre",
    mealName: "Nome del pasto",
    first: "Il suo primo ingrediente",
    scan: "Dal codice a barre",
    fromCode: "Crea da qui",
    twin: (name: string) =>
      "Esiste già «" +
      name +
      "»: se è una sua marca, aggiungila nel suo box. Se è un’altra cosa, premi di nuovo Invio.",
    taken: "Hai già un ingrediente con questo nome.",
    /** No answer from the server. */
    lost: "Non è stato salvato. Riprova.",
    noName: "Open Food Facts non dà un nome: scrivilo tu.",
    /** An assunzione is made with its dose: «+» asks both in one line (W-42). */
    intakeName: "Nome e dose (3 g)",
    noDose: "Scrivi anche quanto pesa una dose, in g o ml: per esempio «Magnesio 3 g».",
    foodGone: "Questo ingrediente non c’è più: scegline un altro.",
  },
  /** «Nell'Elenco» on a food voce (W-56, Q-263 (a)): its key, and its toast by what it did. */
  library: {
    key: "Nell’Elenco",
    /** A saved meal changed on the day: which ricetta takes its lines (Q-568 (a)). */
    which: { label: "Quale ricetta", this: "Questa ricetta", new: "Nuova ricetta" },
    made: (n: string) => "«" + n + "» salvato nell’Elenco",
    updated: (n: string) => "«" + n + "» aggiornato nell’Elenco",
    same: (n: string) => "«" + n + "» è già così nell’Elenco",
    taken: (n: string) => "Hai già un pasto «" + n + "» nell’Elenco",
    empty: "Nessun ingrediente da salvare nell’Elenco",
    /** A kept meal's name on a day's food (W-56): its dish drawn with it as one more ricetta. */
    offer: { yes: "Aggiungi come ricetta", no: "Resta solo in questo giorno" },
    /** Which ricetta of the dish took the day's foods (2026-12-24-recipe-rough). */
    way: {
      made: (dish: string, way: string) => dish + " · nuova ricetta: " + way,
      updated: (dish: string, way: string) => dish + " · ricetta aggiornata: " + way,
      same: (dish: string, way: string) => dish + " · è già la ricetta: " + way,
    },
  },
  brands: {
    title: "Marche",
    /** A food's micro columns lit by one prep (Q-336 (a)): «Patate · Lessato», per 100 g as bought. */
    stati: {
      asEaten: (name: string, prep: string) => name + " · " + prep,
      /** Beside the fibre's «amido resistente» (Q-337 (a)): the share of the starch moved. */
      ofStarch: (pct: number) => pct.toLocaleString("it-IT") + " % dell'amido",
    },
    none: "Nessuna marca: si registra l’ingrediente.",
    /** A field of a food its brands hold, typed on the food (ADR-0068): refused, why. */
    held: "È la media delle marche: si cambia su una marca.",
    list: "Le marche",
    add: "+ Marca",
    /** «+» on the box's brands row (§197): its field, and why it was refused. */
    newName: "Nome della marca",
    /** A brand's tile held (his §311): its field's name. */
    rename: "Nuovo nome della marca",
    /** Its key takes the pick off: the food's own numbers. */
    all: "La media di tutte le marche",
    /** The same with one marca only; and a confezione's: its marca's own (Q-194 (a)). */
    food: "I valori del cibo",
    own: "I valori della marca",
    /** A food's or brand's other values as tiles in its box (his §218), and its halves. */
    /** Where a number comes from, said in its open tile (MOD-12). */
    source: {
      label: "Da dove viene",
      of: {
        label: { label: "etichetta" },
        table: { label: "tabella" },
        estimate: { label: "stima" },
      },
    },
    facts: {
      row: "Valori",
      sugars: "Zuccheri",
      sat: "Saturi",
      salt: "Sale",
      nova: "NOVA",
      /** A rough food's, typed (W-56). */
      weight: "Peso",
      price: "€/kg",
      /** The share eaten of what he weighs (FD-09): «Parte edibile 77 %». */
      edible: "Parte edibile",
      packs: "Confezioni",
      pack: "Confezione",
      /** A pack's price tile (his Q-52 (a)): «Prezzo 500 g». */
      packPrice: (pack: string) => "Prezzo " + pack,
      packNoPrice: "— €",
      /** A pack's «Valore per euro» (his Q-55 (a)): «Valore 250 g», «72 su 100». */
      packValue: (pack: string) => "Valore " + pack,
      outOf100: (n: number) => n + " su 100",
      newPack: "+ Confezione",
      /** The packs's row (W-40 zone 1): its «+» field, and what a new one needs. */
      packSize: "Grammi della confezione",
      packNeedsSize: "Scrivi i grammi, per esempio 500.",
      group: "Gruppo",
      /** Where the food comes from (FD-94), after its group. */
      origin: "Origine",
      origins: { plant: "vegetale", animal: "animale", mixed: "misto" },
      /** A cooked dish as an ingrediente (Q-693 (a)): its ricetta, its weight, its raw foods'. */
      dish: {
        make: "Fanne un ingrediente",
        from: "Ricetta",
        weight: "Peso cotto",
        raw: (grams: string) => "da crudo " + grams,
        changed: "cambiata",
      },
      /** A typed pasto or an ingrediente (W-56): its tile, and why it cannot change. */
      turn: "Tipo",
      turns: { recipe: "Pasto", food: "Ingrediente" },
      turned: { recipe: " tra i pasti", food: " tra gli ingredienti" },
      notTurned: {
        gone: "Non c'è più",
        taken: "Esiste già con questo nome",
        weight: "Controlla il peso",
        unsaid: "Mancano dei valori",
        ways: "Ha più ricette",
        brands: "Ha una marca",
        preps: "Ha una preparazione",
        intake: "È un'assunzione",
        values: "Ha valori che un pasto non tiene",
        amount: (name: string) => `In «${name}» non è una porzione`,
      },
      /** «Di solito» (PAT-107): his usual quantity; the tile's small label says its source. */
      usual: "Di solito",
      mine: "Di solito · tuo",
      /** An assunzione's dose (FD-64): what it is called, what one carries. */
      doseName: "Nome della dose",
      inDose: { caffeine: "Caffeina in una dose", creatine: "Creatina in una dose" },
      roles: {
        breakfast: "Colazione",
        lunch: "Pranzo",
        snack: "Spuntino",
        dinner: "Cena",
      },
    },
    /** Values that cannot sit together (FD-08, his §227 (2)): saved, marked, said why. */
    doubt: {
      title: "Da controllare",
      sugars: "più zuccheri che carboidrati",
      saturated: "più grassi saturi che grassi",
      over100: (total: string) => `${total} in 100 g`,
      kcal: (expected: string) => `le kcal non tornano con i macro (≈ ${expected})`,
      micro: (name: string, times: number) => `${name} ${times} volte il limite massimo`,
      kinds: (names: string, total: string, grams: string, macro: string) =>
        `${names} ${total} su ${grams} di ${macro}`,
      /** After a toast's «salvato». */
      saved: (why: string) => `, da controllare: ${why}`,
      macros: {
        protein: "proteine",
        carbs: "carboidrati",
        fat: "grassi",
        fibre: "fibre",
      } as Record<string, string>,
    },
    halves: {
      made: "Nutrienti",
      parts: "Usato in",
      none: "Non è in nessun pasto salvato.",
    },
    taken: "Questo ingrediente ha già questa marca.",
    gone: "Questo ingrediente non c’è più.",
    packBad: "Scrivi quanti grammi ha la confezione.",
    /** A size this brand already has (his §317). */
    packTaken: "Questa confezione c'è già.",
    /** A pack's price that is not one (his Q-52 (a)). */
    priceBad: "Scrivi il prezzo in euro, per esempio 1,29.",
    estimateBad: "Scrivi un numero, 0 o più.",
    // Q-550 (a): sodium is read from the label's salt, never stored
    sodium: "Il sodio si legge dal sale: cambia il sale.",
    codeGone: "Open Food Facts non lo dà più: riprova tra poco.",
    /** The barcode band (his §226). */
    code: {
      field: "Codice a barre",
      camera: "Fotocamera",
      photo: "Da una foto",
      mine: (name: string) => "È «" + name + "»",
      open: "Apri",
      found: (name: string) => "Su Open Food Facts: «" + name + "»",
      add: "Aggiungi come marca",
      /** A barcode's preview (Q-464 (P1), his W-163 (10) «un tasto conferma»). */
      confirm: "Conferma",
      leave: "Lascia com'era",
      missing: "Non trovato",
      error: "Open Food Facts non risponde: riprova",
      bad: "Il codice non torna: controlla le cifre (8, 12 o 13)",
      photoNone: "Nella foto non leggo un codice",
      added: "Marca aggiunta",
      onBrand: (brand: string) => "Codice aggiunto a «" + brand + "»",
      aim: "Inquadra il codice; tocca per mettere a fuoco",
    },
    uses: (n: number) => F.plural(n, "volta", "volte") + " in 90 giorni",
    mean: (count: number, spread: string) =>
      `Media di ${count} marche, pesata su quanto mangi ciascuna${spread}.`,
    uncertain: " Le marche sono molto diverse: nei pasti conviene scegliere quella vera.",
  },
  home: {
    title: "In casa",
    box: "Dispensa",
    open: "Apri la dispensa",
    hint: "Segna quando lo compri: quello che mangi lo toglie la dispensa da sola.",
    bought: "Comprato",
    boughtNow: "Comprato adesso",
    counted: "Ne ho…",
    save: "Salva",
    quantity: "Quanto in tutto",
    packages: "Confezioni",
    price: "Prezzo",
    shop: "Negozio",
    left: "Quanto ne hai adesso",
    leftHelp: "Da adesso conta questo: utile se hai buttato o dimenticato qualcosa.",
    errors: {
      quantity: "Quanto hai comprato, per esempio 1000.",
      packages: "Le confezioni, per esempio 2.",
      price: "Il prezzo in euro, per esempio 3,98.",
      left: "Quanto ne hai, per esempio 500 (0 se è finito).",
    } as Record<string, string>,
  },
  usedIn: {
    list: "I pasti salvati con questo ingrediente",
    none: "In nessun pasto salvato.",
  },
  meal: {
    // The «Ingredienti» band (his §169) and the two halves' words.
    views: { foods: "Ingredienti", kinds: "Nutrienti" },
    /** A dish's ricette, its row of chips (MOD-21). */
    ways: {
      row: (name: string) => "Ricette di " + name,
      add: "Nuova ricetta",
      name: "Nome della nuova ricetta",
      rename: "Nome della ricetta",
      all: "Nessuna ricetta scelta",
      /** Two saved meals as one dish (2026-12-24-recipe-rough): for a reader, and the toast. */
      join: {
        key: "Unisci a un altro pasto",
        find: "Cerca un pasto",
        do: "Unisci",
        leave: "Lascia com’era",
        one: (dish: string) => dish + " · uniti in uno",
        two: (dish: string, n: number) => dish + " · ora ha " + n + " ricette",
      },
    },
    ingredients: {
      add: "Aggiungi un ingrediente",
      /** The numbers typed by eye that the foods took the place of (W-56), for a reader. */
      aside: (name: string) => "Rimetti i numeri scritti di " + name,
      back: "Numeri scritti",
      find: "Cerca un ingrediente",
      less: (name: string) => "Meno " + name,
      more: (name: string) => "Più " + name,
      remove: (name: string) => "Togli " + name,
      edit: (name: string) => "Quanto " + name,
      swipe: "Togli",
      open: (name: string) => "Apri " + name,
      /** A line's brand held (his §311, Q-51 (a)): its field's name, and «none». */
      brand: (name: string) => "Marca di " + name,
      noBrand: "Nessuna marca",
      /** The brand drop-down's band (Q-292 (a)). */
      brandSorts: { perKg: "€/kg", voto: "Voto" },
      /** A line's preps (change 2026-12-04-stato §3b, round 3): the row's name, each prep's name
       *  and «cos'è» by its drawing key (the part edibile named by its refuse, Q-325 (a)), the micros. */
      stati: {
        label: (name: string) => "Stato di " + name,
        /** The toast when the last prep is cleared. */
        none: "come comprato",
        names: {
          lessato: "Lessato",
          inUmido: "In umido",
          alVapore: "Al vapore",
          alForno: "Al forno",
          inPadella: "In padella",
          fritto: "Fritto",
          allaGriglia: "Alla griglia",
          scaldato: "Scaldato",
          inFrigo: "In frigo",
          inFreezer: "In freezer",
          sbucciato: "Sbucciato",
          senzaOsso: "Senza osso",
        },
        /** The start as bought, the chain's first tile when it is not raw (W-141 M2). */
        starts: { secco: "Secco", surgelato: "Surgelato", giàCotto: "Già cotto" },
        /** What a food is when bought, the lock's chips (W-166; Q-456 (a)). */
        buyTitle: "Come lo compri",
        startRaw: "È come lo compri: crudo.",
        /** A food with no group (a barcode's, W-165). */
        noGroup: "Senza gruppo",
        noGroupWhat:
          "Manca il gruppo. Scegli «Gruppo» tra i valori qui sotto e compaiono le sue cotture.",
        /** A prep he turned off for this food (W-141 M3), before its own words. */
        offWhat: "Spento per questo cibo: nei pasti non compare finché è spento.",
        startWhat: {
          secco: "È come lo compri: non si toglie. I valori sono del cibo secco.",
          surgelato: "È come lo compri: non si toglie. I valori sono già del surgelato.",
          giàCotto: "È come lo compri: non si toglie. Non si cuoce di nuovo.",
        },
        /** A keeping or a warming no study has a number for, on this group (Q-416 (a)). */
        noData:
          "Nessun dato: non cambia nulla. Nessuno studio ha un numero per questo gruppo; il tuo fattore si scrive nel cibo, in Elenco.",
        what: {
          lessato:
            "Cotto in acqua e scolato: parte di vitamine e minerali resta nell'acqua.",
          inUmido:
            "Cotto nel suo liquido, che mangi: ragù, porridge, zuppa, risotto. I minerali restano.",
          alVapore: "Cotto nel vapore, senza toccare l'acqua.",
          alForno: "Cotto in forno, a calore secco.",
          inPadella: "Cotto in padella, saltato.",
          fritto: "Cotto nell'olio caldo, senza impanatura.",
          allaGriglia: "Cotto alla griglia, vicino alla fiamma.",
          scaldato: "Riscaldato: già cotto, o cotto e poi tenuto in frigo o in freezer.",
          inFrigo:
            "Cotto, poi tenuto in frigo almeno un giorno: parte dell'amido diventa resistente, conta come fibra.",
          inFreezer:
            "Cotto, poi congelato: parte dell'amido diventa resistente, conta come fibra.",
          sbucciato: "Pesato con la buccia, mangiato senza.",
          senzaOsso: "Pesato con l'osso, mangiato senza.",
        },
        /** What it changes on this food, per 100 g as bought. */
        changes: (parts: readonly string[]) =>
          parts.length
            ? "Cambia, su 100 g come comprato: " + parts.join(", ") + "."
            : "Non cambia i valori che conosciamo.",
        share: (pct: number) =>
          "Conta solo la parte edibile: " + pct + " % di quel che pesi, in ogni valore.",
        resistant: (pct: number) =>
          "amido resistente: il " +
          pct.toLocaleString("it-IT") +
          " % dell'amido passa dai carboidrati alla fibra (−2 kcal a grammo)",
        resistantKept: (pct: number) =>
          "dell'amido resistente nato al freddo ne resta il " + pct + " %",
        water: (g: number) => "acqua " + (g > 0 ? "+" : "−") + Math.abs(g) + " g",
        /** A factor in the micro columns (Q-334 A, stato §24): «×0,75», the studies' band. */
        factor: {
          /** «×0,75». */
          times: (kept: number) => "×" + TIMES.format(kept / 100),
          /** The studies' band, lowest–highest («0,25–0,75», «4,3–7 %»); one value: how many foods gave it. */
          band: (lo: string, hi: string, unit: string, n?: number) =>
            lo !== hi
              ? lo + "–" + hi + unit
              : n === undefined
                ? lo + unit
                : n + (n === 1 ? " cibo" : " cibi"),
        },
        micro: {
          vitA: "A",
          vitC: "C",
          folate: "Folati",
          b12: "B12",
          ca: "Ca",
          fe: "Fe",
          mg: "Mg",
          k: "K",
          na: "Na",
        },
      },
    },
    // Kinship rows (PAT-103, his §157).
    eaten: (n: number) => "mangiato " + F.plural(n, "volta", "volte"),
    log: "Registra",
    compose: "Cambia gli ingredienti",
    composeEstimate: "Cambia la stima",
    serving: "Una porzione",
    whole: "Il pasto",
    estimate: "Una stima a mano: registrandolo conta come stima, con questi totali.",
    foods: "Ingredienti",
    open: "Apri",
  },
} as const;

/** Where a food's number comes from, in his words (his §224): the source it was stored with. */
const ORIGIN: Record<string, string> = {
  typed: "tuo",
  cooked: "ricetta",
  off: "etichetta",
  label: "etichetta",
  table: "tabella",
  ciqual: "CIQUAL",
  usda: "USDA",
  crea: "CREA",
  v1: "v1",
};
export const originWord = (source: string): string => {
  const s = saidSource(source).toLowerCase();
  // an estimate names its tables but is a guess or a nearest match: «stima» (VIS-23, his Q-54)
  if (s.startsWith("estimate")) return "stima";
  // a food's field read from n of its brands (ADR-0068, Q-512 (a))
  if (s.startsWith("brands:")) return "media di " + s.slice(7) + " marche";
  // a label read by its barcode (`offSource`)
  if (s.startsWith("open food facts")) return ORIGIN["off"]!;
  return ORIGIN[s] ?? (s.includes("usda") ? "USDA" : "stima");
};
