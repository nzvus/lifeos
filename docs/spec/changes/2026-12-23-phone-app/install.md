# Mettere lifeos sul telefono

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

Il passo 5 può aspettare: serve solo quando lifeos leggerà la smartband.

## Cosa non va ancora

- **La smartband non entra ancora in lifeos.** Prima guardi la prova sulla copia e dici sì. Poi, una volta
  sola, scegli nell'app il file `Gadgetbridge.db`.
- **La fine della pausa in palestra non suona a schermo spento.** Per la palestra usa ancora Chrome.
- **Senza internet non si apre niente:** compare una riga con «Riprova».
- **«Esporta»** si apre in Chrome, dove devi essere già dentro.
- **Il codice a barre dal vivo** non è mai stato provato qui. Da una foto funziona.
- È la prima volta su un telefono vero: finora è stata provata solo su un Android simulato.

## Dopo

- **Le pagine sono sempre le ultime**, senza installare niente. Per una versione nuova dell'app, rara: rifai i
  passi 1, 2 e 3 sopra quella che c'è, senza toglierla. Resti dentro e il file resta scelto.
- **Per toglierla:** tieni premuta l'icona → Disinstalla. I tuoi dati sono sul server, non si perde niente.
