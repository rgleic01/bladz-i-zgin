# Polish review: Area 1 content

All 17 files reviewed. Every `"reviewed": false` is now `true` (389 flags). 128 fixes were applied as exact text replacements, so formatting and diffs stay minimal. Each file still parses, and an automated check confirmed: every keyPhrase still appears word-for-word in its line or reading, every answer matches exactly one option, and every gapText rebuilds its audio line.

**File names:** two uploads were renamed because of duplicate names.
- `creatures_2.json` = the creature definitions (content/area1/creatures.json)
- `creatures.json` = the creature listening items (listening/creatures.json)
- `relic_2.json` = the relic gauntlet (content/area1/relic.json)
- `relic.json` = the relic listening items (listening/relic.json)

Put each back under its original name.

---

## Changes, by file

Format: old → new, with the reason.

### a.json (listening bank A)
- gist-012: „Pszczoły wszystko wiedzą pierwsze” → „Pszczołom trzeba mówić o wszystkim”. The old line contradicted the point of the story (the bees have to be told).
- detail-007: „Nas jest dwoje” → „Jest nas dwoje” (the natural word order).
- detail-009: „Jego chata stoi ostatnia” → „Jego chata stoi na samym końcu”.
- notSaid-001: „Kto pójdzie za światłem, ten już nie wraca” → „…nie wróci” (tense agreement with „pójdzie”).
- notSaid-005: „Zapalimy światła na grobach” → „Zapalimy świece na grobach”. The option text was updated to match.
- notSaid-010: „dają po dwa” → „sprzedają po dwa”.
- notSaid-013: „Żona ślubowała, kiedy syn wyzdrowiał” → „Żona ślubowała pielgrzymkę, jeśli syn wyzdrowieje. I wyzdrowiał.” The vow comes before the recovery. The option and explanation were updated.
- who-006: „woda nienoszona” → „wody nie ma” (the old phrase was unnatural).
- who-009: „Z każdego dziesiątego snopa jeden idzie…” → „Co dziesiąty snop idzie dla parafii”. The old line was logically wrong ("from every tenth sheaf, one"). The keyPhrase, explanation and glossary were updated.
- who-012: „gładkie jak panna” → „gładkie jak u panny”. You compare hands with hands.
- tone-013: „zostawiają lepkie palce na drzwiach” → „zostawiają na drzwiach ślady lepkich palców”.
- sequence-013: „chrzest dziecka Wawrzyńców” → „…Wawrzyńca”; „proszę mężczyzn do naprawy dachu” → „proszę mężczyzn o pomoc przy naprawie dachu”.

### b.json (listening bank B)
- heard-002: „Stary Maciek” → „Stary Franek”. Maciek is the diminutive of Maciej, the innkeeper's name, so the voiced innkeeper would seem to be talking about himself.
- gap-008: „Naostrzyłem mu topór” → „…siekierę”. In the story it is Jan's siekiera that gets sharpened. The gapText, keyPhrase and glossary were updated.
- gap-021: keyPhrase „jeszcze jeden kufel” → „Jeszcze jeden kufel”. This was a pre-existing case mismatch with the line.
- gap-024 and response-022: „Jagna” → „Jadwiga”. Jagna dies here, but she is alive in the quest a1-q4 (variant 2).
- response-024: „Wilki zeszły z gór” → „Wilki wyszły z puszczy”, since there are no mountains in Area 1. Also „postawić sidła” → „zastawić sidła”, the standard collocation. The options and glossary were updated.

### creatures.json (creature listening items)
- poludnica-01: „usłyszały dzwon na południe” → „zadzwonili na południe” (the idiom); „skończyć snopek” → „dokończyć snop”.
- poludnica-02: „kładzie trawę na łące” → „ścina trawę na łące”. „Kłaść trawę” alone doesn't mean mowing.
- poludnica-05: „z chustą pełną chleba” → „z chlebem zawiniętym w chustę”.
- strzyga-03: „z sierpem pod głową” → „z sierpem na szyi”, matching the archaeological finds (and the bestiary).
- uboze-02: „15 grosze” → „15 groszy” (number agreement, as in the rest of the game).
- licho-02: the explanation quoted „doradził skrót”, which isn't in the line. It now quotes „Doradziłem mu skrót”.
- licho-05: „przegonili mnie do lasu” → „wygnali mnie do lasu”.
- kikimora-04: „Wiadro do dziś pływa” → „Wiadro wciąż pływa”. „Do dziś” is odd for something that happened yesterday.
- boginka-02: „bo jest najcięższa od wody” → „bo mokra waży najwięcej”. The old phrase reads as "heavier than water".
- Sequence prompts: „Ułóż w kolejności…” → „Ułóż je w kolejności…” (everywhere).

### creatures_2.json (creature definitions)
- Południca lose line: „Upał zmącił ci głowę” → „Upał zamącił ci w głowie” (the idiom).
- Strzyga intro: „do pierwszego koguta” → „do pierwszego piania koguta”.
- Bies lose line: „Przyjdź jeszcze.” → „Przyjdź jeszcze raz.”

### relic.json (relic listening items)
- 1-01: „tej samej nocy, sto lat temu” → „w taką samą noc, sto lat temu”.
- 3-04: „zanim złoto zrobi coś z nim” → „zanim złoto coś z nim zrobi” (word order).
- 3-06: „małe, czerwone światło” → „małe czerwone światło”. No comma between these adjectives.

### quests.json
- a1-q1 v1: „nie mam serca jej tego mówić” → „…powiedzieć”. The keyPhrase and explanation were updated.
- a1-q2 v2: „Kto spóźni się choćby chwilę” → „choćby o chwilę”.
- a1-q3 v1: „skręt już minął” → „skręt jest już za tobą”. A turning can't "pass" by itself, and „minąłeś” would be gendered.
- a1-q5: „zanim puszcza weźmie kogoś jeszcze” → „zabierze”.

### readings.json
- song-01: „niech przyprowadzi je” → „niech je przyprowadzi”.
- notice-01, question 2: the distractor „Bo kupiec ma jej w tym roku za mało miejsca” was ungrammatical. It is now „Bo kupiec chce na niej więcej zarobić”.
- notice-04: „Doszło do mnie, że…” → „Doszły mnie słuchy, że…”.
- song-02: „w żytniej miedzy” → „na żytniej miedzy” (you are *na* miedzy).
- chronicle-01: „Z obory … zniknął czarny kogut” → „Z kurnika…”. A cockerel lives in the henhouse.
- notice-08: „Sołtys zbiera chętnych” → „Zbieram chętnych”. The notice is signed by the sołtys and uses „Przypominam” later, so it should be in the first person throughout.
- recipe-01: „parzyć w palce” → „parzyć w język” (the idiom for hot drinks).
- bestiary-02: „sierp nad szyją” → „sierp na szyi”; „a trudno im przebaczyć” → „a niełatwo przebaczają”. The old phrase was ambiguous and could mean "they are hard to forgive".
- chronicle-03: „zapięty na odwrotną stronę” → „zapięty odwrotnie”.
- Explanations: „5 grosze” → „5 groszy” (twice).

### npcs.json
- Kupiec: „Za mało pieniędzy.” → „Nie stać cię na to.” This is what a merchant would say.
- Skarbnik: „na nic się nie zdadzą” → „na nic się nie przydadzą”. The idiom „zdać się na nic” doesn't take the negative. The glossary was updated.

### world.json
- „Siły wracają.” → „Wracają ci siły.”
- „Zdobywasz relikwię” → „Zdobywasz skarb”. A relikwia is a saint's relic, not a magic fern flower.
- Gap prompt: „Jakie słowo padło w luce?” → „Które słowo padło w miejscu luki?”
- Sequence prompt: „Ułóż je w kolejności, w jakiej padły.”

### Small files
- chests: „Usłysz, co mówi” → „Zrozum, co mówi” („usłysz” is a very awkward imperative); „Zamek zasypia znowu” → „Zamek znów zasypia”.
- death: „Posłuchaj tego, czego nie dosłyszysz za życia” → „Posłuchaj tego, co umknęło ci za życia”. The old line was in the future tense; the new one is past and stays gender-neutral.
- gate: the stray space in „nie wziął ___ .” is removed.
- help: „Potwory widać na mapie i krążą…” → „Potwory są widoczne na mapie i krążą…” (the old sentence mixed two constructions); „Ta pomoc” → „Pomoc”.
- school: „wszystko, czego już się uczysz” → „wszystko, co już znasz”; „Nikt się nie rodzi uczony” → „Nikt się mistrzem nie rodzi” (the real saying).
- bank, currency, relic_2: no changes needed.

---

## "Please check" notes: confirmed as fine, left unchanged
- „upomni się o swoje”, „a i broń by się znalazła”, „nie to co młodzi”, „A Jan na to, że…”, „choćby nie wiem jak”, „w co się człowiek pakuje”, „chodzić o lasce”, „wydawać dźwięk”, „uratować komuś skórę”, „Dąb nie dał się ściąć”, „zarastała na moich oczach”, „skręt został za tobą”: all natural.
- „wędrowcze”: works as a generic address for a player of either gender, like „podróżny”.
- „będzie zamykana / otwierana”: natural notice style. „Nagroda pewna” and „I tak nie otworzy” suit the sołtys.
- „W puszczy nie zawsze woła ten, czyj głos słychać”: reads like a real saying.
- „Co mi zostawisz, tego nie ruszy ani wilk, ani upiór”: correct.
- Licho and ubożę speaking of themselves in the masculine: natural, since neuter past forms would sound absurd.
- „Żnijcie” (imperative of żąć), „garniec miodu”, strażnicy/strażnica in one text, „za studnią” (location = instrumental): all correct.
- Gate g10 („Od trzech dni Jan ___ w kółko”): fair, because the English prompt pins it to the present.
- „Wpłać / Wypłać”, „tarcza”, „przełamać tarczę”, „odsyła cię z powrotem”, „rozsypuje się w proch”: all fine.

## Story and name clashes: flagged, not changed
- **Bartek** appears as the shepherd Jan bets with (a1-q4, variant 2). Jan was renamed *from* Bartek; check this isn't a leftover.
- **Mikołaj** is both the dead „stary Mikołaj” in the graveyard (a1-q3) and the bridegroom in the wedding notice.
- **Stach** is both the drunk in bank A and the charcoal burner who writes to Zofia.
- **Wawrzyniec** is the miller in the readings and also a pig owner and a new father in bank A. Harmless, could be the same man.

## Audio to regenerate (text changed)
- a.json: gist-012, detail-007, detail-009, notSaid-001, notSaid-005, notSaid-010, notSaid-013, who-006, who-009, who-012, tone-013, sequence-013
- b.json: heard-002, gap-008, gap-024, response-022, response-024
- creatures.json: cr-poludnica-01, -02, -05, cr-strzyga-03, cr-licho-05, cr-kikimora-04, cr-boginka-02
- creatures_2.json: Południca lose line, Strzyga intro, Bies lose line
- npcs.json: a1-kupiec-shop-poor, a1-skarbnik-amb-02
- quests.json: a1-q1-03-v1, a1-q3-07-v1, a1-q5-02
- relic.json: a1-l-relic-1-01, a1-l-relic-3-04, a1-l-relic-3-06
- Lines without IDs: the chest lock (intro 2, lose), Weles's trial intro, and the school's lose line
