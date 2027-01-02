# La nuova app di lifeos

Per chi ha già l'app. Due minuti, solo con il telefono. Per la smartband, dopo: «La giornata sulla smartband», qui sotto.

1. Apri **Archivio** → **Memoria interna** → **Syncthing** → **Notes** → **phone** → tocca **lifeos.apk** →
   **Aggiorna**. **Sopra quella che c'è: non disinstallarla.** Resti dentro. Se la riga **Smartband** dice
   «nessun file scelto», sceglilo di nuovo: è l'unica cosa che non ho potuto provare.
2. Apri lifeos con la rete → la **rotellina** in alto a destra → scendi fino a **I tuoi dati**, riga **Oggi su questo telefono** → **Acceso**.
   Si apre Oggi: lascialo aperto un minuto, la prima volta scarica i tuoi dati.
3. Prova: modalità aereo, chiudi lifeos, riaprilo. Oggi c'è, e puoi scriverci.

## Cosa cambia

- **Oggi si apre dal telefono**, anche senza rete. Quello che scrivi resta lì e parte quando la rete torna, con lifeos aperto.
- **La fine della pausa in palestra suona anche a schermo spento.** Alla prima pausa Android chiede se lifeos può
  mandarti notifiche: tocca **Consenti**. Se durante la pausa esci dalla palestra, in alto compare il segno della sveglia: è lei.
  Toccando l'avviso torni alla tua sessione.
- **Solo Oggi funziona senza rete.** La palestra, l'Elenco, il Piano e le altre pagine la vogliono ancora.
- **Gli aggiornamenti arrivano da soli:** le pagine si rinnovano quando apri lifeos con la rete. Un file nuovo da
  installare serve solo se l'app impara una cosa nuova del telefono; è raro, e te lo dico io.

## La giornata sulla smartband

Quando esci da lifeos, la giornata va all'app di lifeos sulla smartband. Spento finché non lo accendi tu. Provato su un
telefono simulato; su una smartband vera non ancora.

1. Installa l'app nuova (sopra) e accendi **Oggi su questo telefono**.
2. Segui la guida **lifeos sul bracciale**, un passo alla volta: dice come salvare i dati, provare la via d'uscita e mettere
   sulla smartband l'app **lifeos-oggi.rpk**. Finché in cima c'è **STOP**, fai solo i passi 1 e 2.
3. Al passo 4 della guida, non prima: **Gadgetbridge** → impostazioni della smartband → **Impostazioni sviluppatore** →
   **API Intenti** → accendi **Allow messages to watch apps** (è in inglese).
4. **lifeos** → la **rotellina** → **Giornata sulla smartband** → **Accendi**. Deve dire **Acceso**; se resta
   Spento, la scritta sotto dice che cosa manca.
5. Esci da lifeos. Sulla smartband l'app si apre un momento da sola. Aprila tu: in fondo c'è l'**ora dei dati**, deve
   essere quella di adesso. La prima sera spegnila, come dice la guida.

Parte solo se hai cambiato qualcosa, a 10 minuti almeno dall'ultima volta, 12 volte al giorno al massimo, mai dalle 23
alle 7.

**Per fermare tutto:** **Giornata sulla smartband** → **Spegni**. Da quel momento non parte più niente.
Sulla smartband resta l'ultima giornata; per togliere l'app: Gadgetbridge → i nove puntini sul riquadro della
smartband → **lifeos** → **Cancella**.

## Tornare indietro

- La **rotellina** → **Oggi su questo telefono** → **Spento**, con la rete. Aspetta la scritta **«Spento: tutto è inviato»**:
  da lì tutto è come prima.
- **Non disinstallare lifeos** prima di aver letto quella scritta: togliere l'app cancella quello che non è ancora
  partito. Se è già partito, è al sicuro sul server.

---

# Mettere lifeos sul telefono la prima volta

Una volta sola, circa 10 minuti, **solo con il telefono**: niente cavo, niente PC, niente Debug USB.

1. Apri **Archivio** (la cartella gialla di Samsung) → **Memoria interna** → **Syncthing** → **Notes** →
   **phone** → tocca **lifeos.apk**. (Se non c'è ancora, apri Syncthing e aspetta che finisca.)
2. Il telefono dice che non può installare da questa origine: **Impostazioni** → accendi **Consenti da questa
   origine** → indietro → **Installa**. Se Play Protect chiede qualcosa: **Installa comunque**.
3. **Solo se dice che è bloccato:** Impostazioni → **Sicurezza e privacy** → **Blocco automatico** → spegni.
   Rifai il passo 1, poi riaccendilo.
4. **Apri lifeos** (icona verde con la L) ed entra con la tua email. Una volta sola.
5. **Gadgetbridge**, quattro interruttori: menu → **Impostazioni** → **Opzioni sviluppatore** → **API Intenti**:
   - **Consenti sincronizzazione attività**
   - **Trasferisci al termine della sincronizzazione delle attività**
   - **Consenti esportazione database**
   - **Trasmetti sull'esportazione database** (scorri un po' in giù)

   Poi **Impostazioni** → **Automazioni** → **Esportazione automatica del database**: deve restare accesa, con
   la sua posizione. Senza, lifeos non può chiedere il file.

6. **lifeos**, una volta sola: in **Oggi** la tile **«Smartband: nessun file scelto»** → **Scegli** → le tre
   righe in alto a sinistra → il nome del telefono → **Syncthing** → **Band** → **Gadgetbridge.db**. Lo stesso
   tasto è in **Impostazioni** → riga **Smartband**, che poi dice quanti **giorni** sono **salvati** e fino a
   che ora. Da lì lifeos guarda il file ogni volta che lo apri, e se è nuovo lo salva subito. La tile torna solo
   se il file non si legge, e dice perché.
7. Tocca **Passi** o **Sonno** nella riga: si apre la loro riga in Oggi.

## Cosa non va ancora

- **Battito, stress e ossigeno** sono salvati ma non hanno ancora una riga in Oggi: prima vedi il disegno.
  Lo stesso per i passi ora per ora e le fasi del sonno.
- **Quello che hai scritto tu non cambia mai.** Se hai scritto una notte e la smartband ne ha un'altra, vale la
  tua quando le due sono diverse.
- **Senza internet**, con **Oggi su questo telefono** spento, non si apre niente: compare una riga con «Riprova».
- **«Esporta»** si apre in Chrome, dove devi essere già dentro.
- **Il codice a barre dal vivo** non è mai stato provato qui. Da una foto funziona.
- È la prima volta su un telefono vero: finora è stata provata solo su un Android simulato.

## Dopo

- **Le pagine sono sempre le ultime**, senza installare niente. Per una versione nuova dell'app, rara: rifai i
  passi 1, 2 e 3 sopra quella che c'è, senza toglierla. Resti dentro e il file resta scelto.
- **Per toglierla:** prima **Oggi su questo telefono** → **Spento** e la scritta «Spento: tutto è inviato»; poi tieni
  premuta l'icona → Disinstalla.
