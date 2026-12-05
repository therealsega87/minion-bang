# Minion! 2.0 – piano grafico e roadmap

Questo file raccoglie le decisioni e le idee sulla nuova grafica di Minion!, così da poter riprendere il lavoro
anche senza la conversazione in cui sono nate. Vale per il branch `dev2.0`.

## Decisioni prese (dicembre 2026)

- **La 2.0 segue la versione "ibrida"**: le finestre restano finestre di Foundry (cornice, carattere Signika,
  colori del core), con dentro le idee nuove: numeri condivisi tra finestra e mappa, barra del danno, posti
  visibili delle bande, spostamento dei minion tra le bande senza pulsanti di scelta.
- **La 2.0 non ha fretta.** Uscirà insieme alla compatibilità con Foundry v15, in un solo aggiornamento.
- **La 2.1 porterà la parte "sulla mappa" della versione "estrema"** (vedi più sotto). L'ibrida resta comunque
  disponibile: l'estrema si aggiunge, non sostituisce.
- **Niente pannelli traslucidi di default.** I pannelli sono pieni; un'impostazione del client regola
  l'opacità (60–100 %, predefinita 100 %).
- **Tema chiaro e scuro** di Foundry, partendo dalle variabili CSS del core e non da colori fissi.
- **Colori delle bande accessibili**: la tavolozza attuale parte da rosso e verde, la coppia peggiore per chi
  non distingue i colori. Le prime due bande diventano blu e arancio, e ogni token di banda porta anche il
  numero della banda. Il colore non deve mai essere l'unica informazione.

## Cosa sappiamo di Foundry v15

A dicembre 2026 la v15 non ha ancora una release di sviluppo. Il team l'ha impegnata su: miglioramenti
dell'esperienza utente, un framework per dispositivi mobili (API per riconoscere i client mobili e fornire
interfacce dedicate), nebbia di guerra manuale, un framework di migrazione lato client, un framework di
traduzione dei compendi e lavoro sulle prestazioni del canvas (tempo di disegno, visione, luci, nebbia).
Il sondaggio Patreon (chiuso il 30 novembre 2026) sceglie una funzione in più fra otto, tra cui oggetti
interattivi e regioni con effetti speciali.

Per Minion! contano soprattutto:
- **prestazioni del canvas**: anelli, segnalini e (nella 2.1) disegni sulla mappa vanno riverificati;
- **framework di migrazione lato client**: utile se la 2.0 deve migrare flag o impostazioni;
- **mobile**: la finestra dell'overkill la usa il giocatore; una versione compatta per mobile va considerata.

Fonte: <https://foundryvtt.com/article/v15-patreon-vote/>. Da ricontrollare quando escono le prime release v15.

## Principi grafici

- Colori dal CSS di Foundry 14 (`foundry2.css`), tema scuro: sfondo finestra `rgba(11,10,19,.9)`, intestazione
  nero al 50 %, bordo `#302831`, testi `#f3f7f7` / `#dee9ed` / `#c2daea`, testo secondario `#899fad`,
  accento `#ee9b3a`, rosso `#c9593f`, blu `#3a9bee`. Tema chiaro: pergamena, testi `#111` / `#222` / `#555`,
  intestazione `#333`. Sul chiaro l'arancio come **testo** non è leggibile: usare `#a85a12`.
- Pulsanti, caselle e campi come quelli del core (angoli da 4 px, bordo `#79849b` sullo scuro).
- Numeri grandi solo per l'informazione principale (es. "×3"); tutto il resto in 13–14 px.
- Ogni elemento cliccabile alto almeno 32–44 px; niente informazioni affidate solo al colore.
- Tutto deve funzionare anche da tastiera.

## 2.0 – versione ibrida

### Finestra dell'overkill
Diventa un **pannello laterale** a destra (accanto alla barra laterale di Foundry), così la mappa resta visibile.
- In alto: **"×N"** (quanti minion in più possono cadere) e una riga con arma, danno totale e danno in eccesso.
- **Barra del danno**: due segmenti, la parte che va al bersaglio (rossa) e quella in overkill (arancio), con
  la didascalia "N in overkill = K minion da P PF".
- **Attacco di opportunità**: una casella sola ("Era un attacco di opportunità, niente overkill") invece dei due
  pulsanti di scelta.
- **Righe dei candidati**: casella, **numero** (lo stesso del segnalino sulla mappa), nome, **freccia di
  direzione** rispetto all'attaccante, distanza.
- **Passando con il mouse su una riga, il token si illumina sulla mappa.**
- Pulsante principale con il verbo: **"Abbatti N"**, che si aggiorna con le scelte.
- Sulla mappa, gli anelli dei candidati portano **il numero** della riga.
- Stati da curare: nessun candidato, candidati meno del possibile (shortfall), attacco di opportunità scelto,
  GM che decide al posto del giocatore.

### Finestra Gruppi e bande
- **Colonne per banda** (più "Da soli"), con in testa nome, colore, **i posti della banda** (pallini pieni e
  vuoti), la modalità d'iniziativa e il conteggio. Nome, colore, iniziativa e capitano restano modificabili,
  raccolti nell'intestazione della colonna.
- **Ogni minion è una scheda** dentro la colonna della sua banda: ritratto con anello del colore, nome,
  corona se è il capitano.
- **Come si sposta un minion da una banda all'altra** (tre modi, stessa logica):
  1. **trascinando** la scheda su un'altra colonna;
  2. **selezionando** una o più schede (clic) e scegliendo la destinazione nella barra "N selezionati →
     Sposta in …", che compare in fondo;
  3. con i **tasti numerici** (1–9 per la banda, 0 per "Da soli") sulle schede selezionate.
- **La selezione si sincronizza con la mappa** (idea per la fase 2: oggi il passaggio del mouse evidenzia il
  token; selezionare i token sulla mappa e vederli selezionati nella finestra è da fare).
- Spostare in una banda piena è permesso, come oggi: il conteggio diventa rosso e "Applica" si disattiva
  finché le bande non tornano in ordine. (Idea da valutare: disattivare le destinazioni piene.)

### Messaggio in chat
Da frase a **carta**: titolo "Overkill! Cadono N goblin", arma e danno, elenco dei caduti (bersaglio e overkill
con distanza), barra del danno e un pulsante **"Annulla l'overkill"** direttamente sulla carta (oggi si annulla
solo dalla carta danni di Midi-QOL). Il pulsante è una funzione nuova, non solo grafica.

### Segni sulla mappa
- Anelli delle bande più spessi, con un **quadratino con il numero della banda** sul token.
- Anelli dell'overkill con il **numero del candidato**.

### Impostazioni nuove
- **Opacità dei pannelli** (client): 60–100 %, predefinita 100 %.

## Versione DEV per le prove

Per provare il lavoro in Foundry senza toccare la versione stabile esiste **Minion! DEV**: un modulo separato
(id `minion-bang-dev`) costruito dallo stesso codice del branch `dev2.0`.

- **Manifest da incollare in Foundry**:
  `https://github.com/therealsega87/minion-bang/releases/download/dev/module.json`
- Si installa **accanto** a Minion! stabile, in un'altra cartella. Impostazioni e flag sono separati
  (le bande create con DEV non le vede la stabile e viceversa).
- **In un mondo va attivato solo uno dei due.** Se sono attivi entrambi, DEV si spegne da solo e avvisa il GM.
- **Come si pubblica una nuova DEV**: su GitHub, una release **pre-release** con tag `v2.0.0-dev.N` (N che cresce)
  e destinazione `dev2.0`. Il workflow cambia id e titolo, costruisce lo zip, lo allega alla release e lo copia
  nella release `dev`, quella a cui punta il manifest. Foundry vede l'aggiornamento come per ogni modulo.
- La release `dev` non va cancellata: contiene sempre l'ultima DEV. Pubblicarla non costruisce nulla.

## Stato del lavoro nel branch `dev2.0`

- [x] Roadmap e sorgenti dei mockup nel repository.
- [x] Finestra dell'overkill come pannello laterale a destra: ×N, barra del danno, casella di opportunità,
      numeri, frecce di direzione, evidenziazione del token al passaggio del mouse, pulsante "Abbatti N".
      (`templates/overkill-dialog.hbs`, `scripts/ui/overkill-dialog.js`, `scripts/engine/overkill-view.js`;
      il payload ora porta `damage`, `excess`, `hpEach` e `bearing` di ogni candidato.)
- [x] Numeri sugli anelli dei candidati sulla mappa (`scripts/ui/token-ring.js`, `scripts/ui/map-highlight.js`).
- [x] Finestra Gruppi e bande a colonne: posti visibili, schede trascinabili, selezione multipla con barra
      "Sposta in", tasti 1–9 e 0, pallini sulle schede come scorciatoia (sono i vecchi pulsanti di scelta,
      quindi la logica e i test del modello non cambiano). Le impostazioni della banda stanno in un riquadro
      richiudibile nella colonna. La scheda "bande già in combattimento" è rimasta come prima.
- [x] Impostazione **Opacità dei pannelli** (client) e colori per il tema chiaro.
- [x] Nuova tavolozza delle bande: blu `#3a9bee` e arancio `#ee9b3a` per prime, rosso e verde più avanti e mai
      vicini. Vale solo per le bande nuove; quelle esistenti tengono il loro colore.
- [ ] **Verifica in Foundry** (non ancora fatta: le finestre sono state controllate solo con un'anteprima
      statica fuori da Foundry). Da controllare: posizione del pannello accanto alla barra laterale, caselle e
      frecce (icone Font Awesome), etichetta del pulsante "Abbatti N" che si aggiorna, numeri sugli anelli
      (testo PIXI), trascinamento tra colonne, tasti numerici, tema chiaro, opacità.
- [ ] Numero della banda sui token (quadratino), oltre all'anello colorato.
- [ ] Carta della chat con elenco dei caduti e pulsante "Annulla l'overkill".
- [ ] Sincronizzazione tra selezione sulla mappa e selezione nella finestra delle bande.
- [ ] Restyling della scheda "bande già in combattimento" con lo stesso stile a colonne.
- [ ] Testi definitivi, guida aggiornata, anteprime nuove, voce nel CHANGELOG.
- [ ] Compatibilità con Foundry v15 (quando esce).

(Le caselle si aggiornano a mano a ogni passo.)

## Punti deboli analizzati

### Della versione ibrida (e come li abbiamo risolti)
1. La finestra al centro copriva proprio l'azione → pannello laterale riducibile.
2. Collegare riga e token costava fatica → numeri condivisi, frecce di direzione, evidenziazione al passaggio.
3. Le schede delle bande che andavano a capo si leggevano male, la scelta dell'iniziativa occupava spazio →
   colonne per banda, impostazioni nell'intestazione della colonna.
4. Si spostava un minion alla volta → selezione multipla e barra "Sposta in".
5. Rischio rimasto: con molte bande (5+) le colonne diventano strette → prevedere lo scorrimento orizzontale
   o colonne a larghezza minima.

### Della versione estrema
1. Chi sceglie l'overkill è il giocatore, non sempre il GM → pastiglia "Marco sceglie…" con "Decido io" per il GM.
2. Token fuori schermo o coperti da altri → fila di gettoni numerati nella barra, che porta la vista sul token.
3. Il clic sulla mappa si confonde con la selezione normale → "modalità overkill": la scena si scurisce fuori
   dalla portata e i clic sui token servono solo a includere o escludere.
4. Tastiera → 1–9 per i candidati, Invio per abbattere, Esc per annullare.
5. Segni sopra i token che si sovrappongono → segnalino piccolo a dimensione fissa in basso a destra del token.
6. Le sagome delle bande non funzionano quando le bande si mescolano sulla mappa → la sagoma si disegna solo
   per bande raggruppate; altrimenti anello + quadratino con il numero di banda.
7. Mancavano le impostazioni della banda → pannello che si apre dalla barra (nome, iniziativa, colore, capitano).
8. Traslucenza poco leggibile, soprattutto sul tema chiaro → pannelli pieni con opacità regolabile.

## 2.1 – la parte "sulla mappa" della versione estrema

**Obiettivo**: scegliere i minion dell'overkill (e, più avanti, organizzare le bande) direttamente sulla mappa,
dove il giocatore sta già guardando. È la cosa che l'estrema fa meglio dell'ibrida: meno salti con gli occhi,
meno errori sul goblin sbagliato.

### Cosa porta
- **Modalità overkill sulla mappa**: alla conferma dell'overkill la scena si scurisce fuori dalla portata
  dell'arma (cerchio per la mischia, corridoio per gli attacchi a distanza); i candidati hanno il segnalino
  numerato; **clic sul token = includi/escludi**. Il pannello dell'ibrida resta aperto e sincronizzato
  (oppure si riduce a una barra in basso con ×N, barra del danno, interruttore di opportunità, gettoni
  numerati, Annulla/Abbatti).
- **Tasti**: 1–9 candidati, Invio abbatti, Esc annulla. Valgono in entrambe le interfacce.
- **Stato condiviso per il GM**: quando decide un giocatore, il GM vede "Marco sceglie i goblin" con
  "Decido io" (la funzione esiste già, cambia la presentazione).
- **Bande sulla mappa (facoltativo, ultimo)**: anelli con il numero di banda sempre; sagoma colorata attorno
  alle bande raggruppate; barra in basso con le bande e i loro posti; trascinare un token su una sagoma per
  cambiargli banda; tasti 1–9 / 0 sui token selezionati.
- **Impostazione** "Interfaccia dell'overkill: pannello / mappa" (o entrambe), per chi preferisce la finestra.

### Come farla (note tecniche)
- Lo scurimento e i cerchi di portata: un contenitore PIXI sul livello dell'interfaccia del canvas, ridisegnato
  a ogni spostamento o zoom (`canvasPan`), da distruggere sempre alla chiusura (`canvasTearDown`).
- Il clic sui token: intercettarlo **solo** durante la modalità overkill e solo sui candidati, senza toccare la
  selezione e i bersagli di Foundry. Va provato con Midi-QOL, Token Action HUD e altri moduli che usano i clic.
- I segnalini: a dimensione fissa sullo schermo (compensare lo zoom), in basso a destra del token per non
  coprire i vicini e gli effetti di stato.
- Il giocatore che decide è su un altro client: la modalità mappa si apre sul **suo** client, con la stessa
  richiesta socket di oggi.
- Le sagome delle bande: inviluppo convesso dei centri dei token, arrotondato, solo se la banda è compatta;
  da ricalcolare quando i token si muovono.

### Rischi
- Conflitti con altri moduli che disegnano o intercettano i clic sulla mappa.
- Manutenzione a ogni versione importante di Foundry (il canvas cambia più spesso delle finestre).
- Prestazioni con molte decine di minion.

### Primo passo consigliato
Un **prototipo tecnico di un giorno**: solo "clic sul token per includerlo/escluderlo" durante l'overkill,
con i segnalini numerati, in un mondo con Midi-QOL e qualche modulo popolare attivo. Se regge, si costruisce il
resto; se no, la 2.1 si limita ai segnalini e ai tasti.

## Funzionalità già pianificate (dalla roadmap della guida)

Queste idee erano già nella pagina Roadmap della guida (`docs/project/roadmap.md` nel branch `docs`). Le riporto
qui per tenere tutto in un posto, con il legame con la nuova grafica.

**Prossimo passo**
- **Stato delle bande nel tracker**: accanto a ogni banda, quanti membri sono ancora in piedi.
  *Con la 2.0*: stessi pallini dei posti della finestra Gruppi e bande (pieni = in piedi, vuoti = caduti).
- **Versioni nuove di dnd5e e Midi-QOL**, dopo averle provate (fatto per la 1.7 con dnd5e 6.1 e Midi-QOL 14.7.2).

**Versione 2.0**
- **Bande di qualsiasi dimensione**: pulsante "Aggiungi banda" nella finestra Gruppi e bande, bande grandi quanto
  si vuole, con un avviso quando la dimensione va contro la tabella delle dimensioni.
  *Con la 2.0*: una colonna "+ Nuova banda" in fondo alla finestra; i posti visibili mostrano subito quando una
  banda supera la dimensione della tabella (posti in più disegnati in un altro modo, conteggio in rosso).
  Oggi il numero e la dimensione delle bande li decide la proposta automatica (`band-split.js`): andrà resa
  modificabile nel modello della finestra (`band-window-model.js`).
- **Bande che si uniscono**: all'inizio di un round, le bande che hanno perso membri possono fondersi in una
  sola, che agisce con l'iniziativa più bassa tra le loro.
  *Da decidere*: chiede conferma al GM o è automatico? Quale colore e quale nome tiene la banda unita? Chi è il
  capitano? Va spiegato in chat cosa è successo.

**Più avanti**
- **Una vista delle bande per i giocatori** (sola lettura: chi è in quale banda, quanti ne restano).
- **Minion che reggono più di un colpo**. *Nota*: rientra nelle "regole libere" qui sotto (numero di colpi
  necessari per far cadere un minion).
- **Un solo tiro salvezza per un'intera banda**. *Da decidere*: chi tira (il capitano, il primo, il GM), cosa
  succede con i bonus diversi tra i membri, come lo mostra Midi-QOL.

## Idea: regole libere per far cadere i minion

### L'idea in una frase
Oggi Minion! applica le regole dei minion di *Flee, Mortals!* in modo fisso. L'idea è rendere **ogni regola
una scelta del GM**: quando un minion cade, quali danni contano, quando c'è l'overkill e chi può colpire.
Le regole di *Flee, Mortals!* restano la scelta predefinita; chi vuole, le cambia.

### Perché ha senso
- Ogni tavolo gioca i minion a modo suo: c'è chi vuole che anche gli incantesimi facciano overkill, chi vuole
  minion che reggono due colpi, chi vuole che qualsiasi danno li faccia cadere.
- Molte richieste future ("anche gli incantesimi", "anche gli attacchi di opportunità", "minion più robusti")
  diventano **impostazioni**, non funzioni nuove da scrivere una per volta.
- Il cuore delle regole è già separato dal resto del codice (`scripts/engine/minion-trait.js`,
  `scripts/engine/overkill.js`): sono funzioni pure, che si possono far dipendere da un insieme di regole.

### Le regole che oggi sono fisse (stato della 1.7.1)
Quando un minion prende danni (`minion-trait.js`, origine decisa in `damage-context.js`):
1. **Colpito da un attacco** (c'è un tiro per colpire): cade sempre, qualunque sia il danno.
2. **Fallisce un tiro salvezza**: cade sempre.
3. **Supera un tiro salvezza** e prende comunque danni: cade solo se il danno raggiunge i suoi punti ferita
   massimi, altrimenti non prende danni.
4. **Qualsiasi altro danno** (es. *dardo incantato*, aure, danni continui): come il punto 3.
5. **Resistenze e immunità** si applicano prima: un minion immune non cade.
6. Chi cade riceve lo stato "morto" e, in combattimento, il segno di sconfitto.

Quando c'è l'overkill (`damage-context.js`, `overkill.js`):
7. **Solo con gli attacchi con arma**, in mischia o a distanza (anche con armi magiche). Gli attacchi con
   incantesimo applicano il punto 1 ma non danno overkill. Nemmeno i tiri salvezza danno overkill.
8. **Solo sui minion dello stesso tipo** del colpito (stessa scheda/stat block).
9. **Portata**: in mischia, la portata dell'arma; a distanza, una linea oltre il bersaglio fino alla gittata
   corta dell'arma.
10. **Quanti**: danno in eccesso diviso i punti ferita di un minion, arrotondato per eccesso.
11. **Attacchi di opportunità**: niente overkill (la finestra lo chiede quando l'attacco è fuori dal turno).
12. **Chi sceglie**: il giocatore che ha attaccato, con i più vicini già proposti; il GM può decidere al suo posto.

### Cosa diventerebbe una scelta
Ogni punto qui sopra diventa un'opzione, con il valore di oggi come predefinito. Esempi:

| Regola | Predefinito (*Flee, Mortals!*) | Alternative possibili |
|---|---|---|
| Colpito da un attacco | cade sempre | danni normali; cade solo con almeno N danni |
| Tiro salvezza fallito | cade sempre | danni normali |
| Tiro salvezza superato | cade se danno ≥ PF massimi | sempre illeso; cade sempre; danni normali |
| Altri danni | cade se danno ≥ PF massimi | illeso; cade sempre; danni normali |
| Colpi per cadere | 1 | 2, 3… (i "minion che reggono più di un colpo") |
| Resistenze e immunità | contano prima | non contano |
| Tipi di danno | tutti | escludere alcuni tipi (es. psichico, veleno) |
| Cosa dà overkill | attacchi con arma (mischia e distanza) | + attacchi con incantesimo; + incantesimi con tiro salvezza; solo mischia |
| Su chi passa l'overkill | stesso tipo | qualsiasi minion; stessa banda; qualsiasi creatura nemica |
| Portata dell'overkill | portata/gittata corta dell'arma | entro N metri dal bersaglio; entro la portata dell'attaccante; illimitata |
| Quanti ne cadono | eccesso ÷ PF, per eccesso | per difetto; sempre 1; tutti quelli a portata |
| Attacchi di opportunità | niente overkill | overkill normale |
| Chi sceglie | il giocatore | il GM; automatico (i più vicini) |

### Come potrebbe funzionare
- **Profili di regole**: un "profilo" è l'insieme di tutte le scelte. Minion! ne avrebbe alcuni già pronti:
  - **Flee, Mortals!** (predefinito, come oggi);
  - **Generoso** (anche gli incantesimi danno overkill, anche gli attacchi di opportunità);
  - **Minion robusti** (servono 2 colpi, l'overkill passa solo con la mischia);
  - **Personalizzato**: il GM cambia le singole voci.
- **Dove si sceglie**: un sottomenu nelle impostazioni del modulo ("Regole dei minion"), con il profilo in alto e
  le singole voci sotto, ognuna con una spiegazione breve e un esempio.
- **Eccezioni per creatura** (fase successiva): una scheda di minion può avere un profilo diverso da quello del
  mondo (es. i "boss dei minion" che reggono due colpi).
- **Nel codice**: il profilo diventa un oggetto passato alle funzioni pure (`resolveMinionTrait`,
  `computeOverkill`, la scelta dei candidati). Le funzioni non leggono più costanti fisse ma il profilo.
  Il profilo predefinito deve riprodurre esattamente il comportamento di oggi: i test attuali diventano i test
  del profilo *Flee, Mortals!*.
- **Spiegare cosa è successo**: con regole diverse da quelle note, il messaggio in chat dovrebbe dire quale
  regola ha deciso ("cade: colpito da un attacco", "illeso: tiro salvezza superato, 4 danni su 7 PF").

### Rischi e cose da decidere
- **Combinazioni**: più opzioni vuol dire molte più situazioni da provare. Servono test per ogni voce e qualche
  combinazione tipica, non tutte.
- **Chiarezza**: le opzioni devono restare comprensibili. Meglio pochi profili chiari e un "Personalizzato" per
  chi sa cosa vuole, che dieci menu aperti a tutti.
- **Colpi per cadere**: richiede di tenere il conto dei colpi presi da ogni minion (un flag sul token), mostrarlo
  sulla mappa e azzerarlo a fine combattimento.
- **Cambiare profilo a combattimento in corso**: si applica dal colpo successivo; va detto chiaramente.
- **Hook `minion-bang.minionKill`** (usato da Combat Stats): il campo `cause` deve restare coerente anche con le
  regole nuove (es. una nuova causa "regola personalizzata" va aggiunta senza rompere la versione 1 dei dati).
- **Nome**: con regole libere Minion! non è più solo "le regole di *Flee, Mortals!*": la guida e la pagina del
  pacchetto dovranno dirlo.

### Quando farla
Non è grafica: è logica delle regole. Ha senso dopo la grafica della 2.0, oppure come pezzo centrale di una
versione a sé (es. 2.2). Il primo passo utile e piccolo: trasformare le regole di oggi in un **profilo interno**
senza cambiare nulla per l'utente. Fatto quello, aggiungere le opzioni diventa lavoro incrementale.

## Idea: danni senza un attacco riconosciuto ("workflow simulato")

### Da dove viene
Discord, 5 dicembre 2026, utente **Blaze** (nel gruppo di Midi-QOL, quindi lo usa). I suoi giocatori non usano
bene i bersagli di Foundry: tirano l'attacco e i danni dalla scheda in chat, e poi è **il GM** che applica i
danni dalla scheda (pulsante o clic destro "Applica danni") ai token selezionati. Ha chiesto se Minion!
funziona così. Il proprietario aggiunge che capita anche, più raramente, di applicare danni ai nemici senza
passare da Midi-QOL, o di **modificare a mano i PF** di un minion.

### Cosa succede oggi (dal codice della 1.7.1, da verificare in Foundry)
- Minion! sa *chi* ha attaccato e *con cosa* solo dal flusso di Midi-QOL: `damage-capture.js` legge
  `midi-qol.DamageRollComplete`, che elenca i **bersagli** dell'attacco. Se l'attacco non aveva bersagli, per
  quel token non c'è nessun attacco registrato.
- Danni senza i dati di Midi-QOL (applicazione di dnd5e, modifica a mano dei PF): `applyMinionDamage`
  **ignora del tutto** il minion, che prende i danni normali ("hit point change without Midi-QOL damage data").
- Danni da Midi-QOL ma senza un attacco registrato per quel token: l'origine diventa "altro danno", il minion
  cade solo se il danno raggiunge i suoi PF massimi e **non c'è overkill**.
- Per il tavolo di Blaze: un colpo di spada da 5 danni su un minion da 7 PF **non** lo fa cadere, mentre per
  *Flee, Mortals!* dovrebbe.

### L'idea
Il cuore del modulo non dipende da Midi-QOL: Midi-QOL serve solo a **raccogliere** tre cose (chi ha colpito,
con che tipo di colpo, quanti danni). Se mancano, Minion! le **chiede al GM** con una finestra, costruisce gli
stessi dati "a mano" e li fa passare per il percorso di sempre (regola del minion, overkill, finestra al
giocatore, annulla). È un **workflow simulato** che parte dal punto dei danni.

### Quando si apre la finestra
Solo se il token che perde PF è un **minion** (un PG o un nemico normale: non succede nulla) e i PF
**scendono** (cure e annullamenti non contano). Tre casi:
1. danni applicati senza Midi-QOL (applicazione di dnd5e dalla scheda in chat, HUD del token);
2. danni passati da Midi-QOL ma senza un attacco registrato per quel token (il caso di Blaze);
3. **modifica a mano dei PF** del minion (scheda, HUD).

### La finestra (al GM)
- **Chi ha colpito**: i token dei personaggi nello scontro, con preselezionato quello di cui è il turno.
- **Che colpo era**: attacco con arma / attacco con incantesimo / tiro salvezza fallito / tiro salvezza
  superato / altro. Default sensato (attacco con arma).
- **Danni**: già compilati con la differenza di PF.
- **Annulla**: applica la modifica così com'è, come oggi (una correzione dei PF che non è un colpo).
- Con la conferma: il minion cade secondo le regole e, se è un attacco con arma, l'overkill si apre al
  giocatore scelto (il GM può sempre scegliere al suo posto, come oggi).

### Come farla (note tecniche)
- **Due punti di ingresso**: `dnd5e.preApplyDamage` (casi 1 e 2) e `preUpdateActor` sulla diminuzione di
  `system.attributes.hp.value` (caso 3). Va verificato quali modifiche passano da dove: in dnd5e anche il
  campo PF dell'HUD del token potrebbe passare da `applyDamage`.
- **Il blocco non può aspettare la finestra**: gli hook devono rispondere subito. Si **blocca** la modifica
  (`return false`), si apre la finestra, poi si applica il risultato con un aggiornamento separato marcato da
  un'opzione di Minion! (per non riaprire la finestra su sé stesso). Se il GM annulla o chiude, si riapplica
  la modifica originale, sempre marcata.
- **Più minion insieme** (es. *palla di fuoco* dalla scheda su 5 token): dnd5e li applica uno per volta.
  Raccogliere le applicazioni arrivate insieme (stesso momento / stesso messaggio) e aprire **una** finestra
  per tutto il gruppo, con l'elenco dei minion colpiti.
- I dati costruiti devono avere la stessa forma di quelli di `damage-capture.js` (`damage`, `attack` con
  `attackerTokenUuid`, `hasAttackRoll`, `hasSavingThrow`, `actionType`…), così il resto del codice non cambia.
- Overkill: serve il token dell'attaccante sulla scena; scegliendo tra i token dello scontro c'è per forza.
  Per la portata serve anche l'arma: senza, si usa la portata in mischia standard o si chiede l'arma.
- Un colpo applicato due volte (doppio clic) non deve far cadere due volte né aprire due finestre.

### Fasi
1. **Finestra semplice** (funziona sempre): chi, che colpo, danni, Annulla.
2. **Proposta automatica**: Minion! precompila dall'ultimo messaggio d'attacco in chat (chi l'ha tirato,
   arma o incantesimo, quale arma) e il GM conferma soltanto.

### Impostazioni (sottomenu "Danni senza attacco", del mondo)

| Impostazione | Scelte | Predefinito |
|---|---|---|
| **Quando**: i casi, ognuno acceso o spento | danni dalla scheda senza Midi-QOL · danni Midi-QOL senza bersaglio · modifica a mano dei PF | i primi due accesi, il terzo **spento** |
| **Quando**: in che momento | solo in combattimento · sempre | solo in combattimento |
| **Come**: cosa fa Minion! | chiede al GM (finestra) · decide da solo con la proposta automatica (fase 2) · non fa nulla | chiede al GM |
| **Come**: se il GM chiude la finestra o la funzione non interviene | danni normali (come oggi) · "altro danno" (cade solo se danno ≥ PF massimi) | danni normali |
| Colpo preselezionato nella finestra | attacco con arma · attacco con incantesimo · tiro salvezza fallito · tiro salvezza superato · altro | attacco con arma |

- Il **"perché"** (che colpo era) resta **nella finestra**, non nelle impostazioni: cambia da colpo a colpo, un
  valore fisso sbaglierebbe spesso. Le impostazioni scelgono solo il valore preselezionato.
- La **modifica a mano dei PF** è spenta di default: è il caso che fa più rumore (correzioni, errori di
  battitura, moduli che cambiano i PF da soli). Chi aggiorna il modulo non deve trovarsi finestre nuove.
- **Poche voci**: questo sottomenu resta piccolo. Le regole libere aggiungeranno già molte opzioni; dieci voci
  qui porterebbero segnalazioni "non funziona" che in realtà sono impostazioni sbagliate.

### Rischi
- **Fastidio**: se si apre troppo spesso la disattivano tutti. Per questo: solo minion, solo PF che scendono,
  Annulla sempre a portata, impostazioni per i casi.
- Altri moduli che modificano i PF (rigenerazione, danni continui automatici) aprirebbero la finestra:
  riconoscerli dove possibile, altrimenti "Annulla" e l'impostazione.

### Legame con le "regole libere"
Diventa una voce delle regole: **"Danni senza attacco riconosciuto"**: ignora (oggi) / chiedi al GM /
tratta come "altro danno".

### Quando farla
Prima delle regole libere: è un problema reale di un utente, riusa tutto il motore ed è più piccola.
Subito dopo la grafica della 2.0.

## Idee scartate o rimandate
- **Pannelli traslucidi / effetto vetro** come predefinito: poco leggibili, soprattutto sul tema chiaro.
- **Tessere grandi** per i candidati (versione "contemporanea"): belle ma la finestra diventa lunga con 10+ candidati.
- **Un'unica finestra con tutto** sulla mappa senza alternativa: troppo rischioso come unica interfaccia.
- **Sagome delle bande sempre visibili**: illeggibili quando le bande si mescolano.

## Mockup

- Tela di progettazione (privata, del proprietario del repository):
  <https://claude.ai/artifact/P4WcXJ31uwSF4BFSMCgjq8>. Pagine: Prima bozza, Conservativa, Contemporanea, Ibrida,
  Estrema, Tema chiaro, **Estrema v2**, **Ibrida v2**.
- Copie dei sorgenti in [`mockups/`](mockups/): sono file `.dc.html` dello strumento di progettazione; aperti
  da soli nel browser non si vedono come sulla tela, ma contengono struttura, colori e testi di ogni tavola.
  I file `Ibr2-*` ed `Est2-*` sono le versioni di riferimento; hanno le varianti scuro/chiaro e l'opacità tra
  le loro proprietà.
