# Mettere lifeos sul telefono

Una volta sola, circa 10 minuti. Telefono, cavo, il PC fisso acceso.

1. **Telefono:** Impostazioni → Opzioni sviluppatore → accendi **Debug USB**. (Se «Opzioni sviluppatore» non
   c'è: Info sul telefono → Informazioni software → tocca 7 volte «Numero di serie build».)
2. **Cavo** tra telefono e PC fisso. Sul telefono compare «Consentire debug USB?»: **Consenti**.
3. **Sul PC fisso**, nel terminale:

   ```
   ~/Android/Sdk/platform-tools/adb install -r ~/.cache/lifeos-phone/out/lifeos.apk
   ```

   Deve dire `Success`. Se Samsung lo blocca: Impostazioni → Sicurezza e privacy → **Blocco automatico** →
   spegni, ripeti, riaccendi.
4. **Apri lifeos** sul telefono (icona verde con la L) ed entra con la tua email. Una volta sola.
5. **Gadgetbridge**, quattro interruttori: menu → **Impostazioni** → **Opzioni sviluppatore** → **API Intenti**:
   - **Consenti sincronizzazione attività**
   - **Trasferisci al termine della sincronizzazione delle attività**
   - **Consenti esportazione database**
   - **Trasmetti sull'esportazione database** (scorri un po' in giù)

   Poi **Impostazioni** → **Automazioni** → **Esportazione automatica del database**: deve restare accesa, con
   la sua posizione. Senza, lifeos non può chiedere il file.
6. **Scegli il file**, quando lifeos ha la pagina della banda: tocca «scegli il file» e prendi
   `Gadgetbridge.db`, quello che Gadgetbridge scrive già (la cartella è in «Posizione di esportazione»;
   se non la vedi, apri il menu ☰ e scegli il nome del telefono). Una
   volta sola.
7. Stacca il cavo e spegni **Debug USB**.

**Da sapere.** Per la palestra usa ancora Chrome: nell'app la fine della pausa non suona a schermo spento.
Per una versione nuova: rifai i passi 1, 2, 3 e 7; resti dentro e il file resta scelto.

**Per toglierla:** tieni premuta l'icona → Disinstalla. I tuoi dati sono sul server, non si perde niente.
Poi, se vuoi, spegni i quattro interruttori di Gadgetbridge.
