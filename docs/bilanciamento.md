# Bilanciamento — banco di prova (2026-12-05)

Rapporto generato da `npm run balance:report` (`src/balance/`) sui dati del Database. Ogni lotta usa il motore reale:
iniziativa, ordine dei round, stati, usi delle mosse, cure, KO e livelli guadagnati in battaglia. Il JSON con tutti i numeri è accanto a questo file.

## Metodo

- 240 lotte per stima, seme 20261129; bersaglio del livello consigliato: 70% di vittorie.
- Ordine di viaggio: ogni cespuglio e ogni allenatore è una tappa, in ordine di livello (il giocatore torna indietro quando serve, per cui una palestra si affronta quando il suo livello è in linea con il resto). A pari livello prima i cespugli, poi NPC, PvP e Capopalestra; la Lega chiude il viaggio. La tabella dei luoghi segue l'ordine della prima visita.
- Giocatore modello (giocatore 1, starter Vyrath; il rivale ha Darklaw): in ogni cespuglio cattura se la squadra ha posto e resta nella fascia di 10 livelli, sostituisce il membro più basso con una cattura più forte, altrimenti sconfigge il selvatico. Ogni KO dà un livello al membro più basso (allenamento bilanciato).
- Due scenari. **Completo**: affronta ogni allenatore del luogo, prima gli NPC e i PvP, poi il Capopalestra. **Essenziale**: solo cespugli, Capipalestra e Lega. Nella Lega affronta i Superquattro con id più basso (giocatore 1) e il Campione.
- «Vittoria»: la squadra stimata in quel momento contro la squadra reale dell'allenatore. «Livello consigliato»: livello uniforme minimo di una squadra della stessa taglia (starter più specie catturabili fino a lì) che vince almeno il bersaglio. «Margine» = consigliato − livello massimo dell'allenatore: sopra +2 la squadra è forte per il suo livello.
- Semplificazioni: il giocatore sceglie le mosse con la stessa IA dell'avversario e non usa Suprema, oggetti o Boost; i PvP sono giocati dall'IA; nessuna evoluzione a metà lotta; ogni cattura riesce. Ogni lotta parte a HP pieni, come da regola di fine battaglia. Le vittorie sono quindi prudenti: un giocatore attento fa meglio.
- Giudizio: 🔴 muro sotto il 40% · 🟠 duro 40–64% · 🟢 equo 65–96% · ⚪ facile dal 97%.

## In sintesi

- Scenario completo: 136 sfide; muri 1, dure 0, eque 0, facili 135.
- Scenario essenziale: 13 sfide; muri 9, dure 1, eque 0, facili 3.
- Palestre e Lega: quota dei KO opzionali (allenatori fuori dalle palestre) che serve per arrivare al livello consigliato. Oltre il 100% nemmeno battendo tutti si arriva al livello consigliato; vicino allo 0% bastano cespugli e palestre.
  - Pelle (Venezia, Lv 10): consigliato Lv 5; servono 0%; vittoria nello scenario completo 100%.
  - Dimitri (Milano, Lv 18–19): consigliato Lv 17; servono 60%; vittoria nello scenario completo 100%.
  - Asso (Torino, Lv 25–26): consigliato Lv 20; servono 0%; vittoria nello scenario completo 100%.
  - Sara (Grosseto, Lv 30–31): consigliato Lv 26; servono 0%; vittoria nello scenario completo 100%.
  - Andrea (Cagliari, Lv 36–37): consigliato Lv 36; servono 0%; vittoria nello scenario completo 100%.
  - Vik (Palermo, Lv 40): consigliato Lv 42; servono 49%; vittoria nello scenario completo 100%.
  - Falsh (Foggia, Lv 55): consigliato Lv 60; servono 37%; vittoria nello scenario completo 100%.
  - Med (Napoli, Lv 60): consigliato Lv 64; servono 33%; vittoria nello scenario completo 100%.
  - Damiano (Lega, Lv 80–81): consigliato Lv 88; servono 61%; vittoria nello scenario completo 100%.
  - Ceccio (Lega, Lv 82–83): consigliato Lv 96; servono 87%; vittoria nello scenario completo 100%.
  - Anime e Topi (Lega, Lv 84–85): consigliato Lv 96; servono 86%; vittoria nello scenario completo 100%.
  - Massmediologo (Lega, Lv 86–87): consigliato Lv 98; servono 93%; vittoria nello scenario completo 100%.
  - Rivale (Lega, Lv 89–90): consigliato Lv >100; servono 104%; vittoria nello scenario completo 29%.
- Sfide sotto il 65% nello scenario completo:
  - Rivale (Lega, Campione, 6 × Lv 89–90): 29% con squadra media Lv 100; consigliato Lv >100.
- Squadre forti per il loro livello (margine ≥ +3):
  - Massicande (Pescara): Lv 65, consigliato 82 (+17).
  - Caverna di Platone (Pescara): Lv 65, consigliato 82 (+17).
  - Giornalista Simone (Percorso 14): Lv 62, consigliato 77 (+15).
  - Veterana Azzurra (Percorso 14): Lv 62, consigliato 76 (+14).
  - Ceccio (Lega): Lv 82–83, consigliato 96 (+13).
  - Anime e Topi (Lega): Lv 84–85, consigliato 96 (+11).
  - Massmediologo (Lega): Lv 86–87, consigliato 98 (+11).
  - Rivale (Lega): Lv 89–90, consigliato >100 (+11).
  - Sfidante Giacomo (Percorso 13): Lv 59, consigliato 69 (+10).
  - Avventuriera Noemi (Percorso 13): Lv 59, consigliato 69 (+10).
  - Il Re (Pescara): Lv 64, consigliato 74 (+10).
  - Rob McQuack (Pescara): Lv 64, consigliato 73 (+9).
  - Sommobuta (Pescara): Lv 67, consigliato 75 (+8).
  - Viaggiatore Davide (Percorso 13): Lv 60, consigliato 67 (+7).
  - Vulcanologa Elisa (Percorso 13): Lv 60, consigliato 67 (+7).
  - Abitante di Namek (Pescara): Lv 67, consigliato 74 (+7).
  - Damiano (Lega): Lv 80–81, consigliato 88 (+7).
  - Luca (Nascondiglio): Lv 49–50, consigliato 55 (+5).
  - Matteo (Nascondiglio): Lv 49–50, consigliato 55 (+5).
  - Falsh (Foggia): Lv 55, consigliato 60 (+5).
  - Med (Napoli): Lv 60, consigliato 64 (+4).
  - Fattore Ciro (Percorso 10): Lv 49–50, consigliato 53 (+3).
  - Lempo (Roma): Lv 77–78, consigliato 81 (+3).
  - Carmen (Roma): Lv 77–78, consigliato 81 (+3).
- Nello scenario completo la squadra arriva a Lv 100 già a Percorso 15: 1 KO = 1 livello e la somma dei KO disponibili (623) supera di molto quella che serve.

## Curva dei livelli per luogo

| Luogo | Allenatori Lv | Selvatici Lv | Cespugli | Completo: KO cumulati | Completo: squadra all'arrivo → partenza | Essenziale: KO cumulati | Essenziale: squadra all'arrivo → partenza |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Venezia | 5–10 | 5–6 | 2 | 4 | 1 × 5 → 6 × 10–11 | 2 | 1 × 5 → 6 × 9–10 |
| Percorso 1 | 5–6 | 5–6 | 4 | 9 | 3 × 5 → 6 × 6–7 | 1 | 3 × 5 → 6 × 5–6 |
| Percorso 2 | 10–12 | 9–10 | 4 | 12 | 6 × 6–7 → 6 × 13–14 | 0 | 6 × 5–6 → 6 × 9–11 |
| Percorso 3 | — | 9–10 | 2 | 0 | 6 × 7–10 → 6 × 9–10 | 0 | 6 × 5–10 → 6 × 9–10 |
| Piacenza | 9–10 | — | 0 | 8 | 6 × 9–10 → 6 × 10–11 | 0 | 6 × 9–10 → 6 × 9–10 |
| Milano | 13–19 | 11–12 | 2 | 17 | 6 × 10–11 → 6 × 17–19 | 3 | 6 × 9–10 → 6 × 14–19 |
| Percorso 4 | 18–20 | 13–14 | 2 | 10 | 6 × 13–14 → 6 × 18–19 | 0 | 6 × 9–11 → 6 × 14–19 |
| Percorso 6 | 21–23 | 16–17 | 2 | 10 | 6 × 15–16 → 6 × 22–23 | 0 | 6 × 10–13 → 6 × 19–21 |
| Torino | 22–26 | 19–20 | 2 | 15 | 6 × 15–16 → 6 × 27–28 | 3 | 6 × 11–16 → 6 × 25–26 |
| Percorso 5 | 23–24 | 21–22 | 4 | 16 | 6 × 18–19 → 6 × 26–27 | 0 | 6 × 14–19 → 6 × 21–24 |
| Grosseto | 26–31 | 24–25 | 2 | 14 | 6 × 25–26 → 6 × 33–34 | 4 | 6 × 19–21 → 6 × 28–30 |
| Percorso 7 | 30–31 | 26–27 | 4 | 16 | 6 × 26–27 → 6 × 33–34 | 0 | 6 × 21–24 → 6 × 26–30 |
| Civitavecchia | 28–29 | — | 0 | 8 | 6 × 29–30 → 6 × 30–31 | 0 | 6 × 25–26 → 6 × 25–26 |
| Cagliari | 32–37 | 30–31 | 4 | 27 | 6 × 30–31 → 6 × 42 | 5 | 6 × 25–26 → 6 × 37–38 |
| Percorso 8 | — | 32–33 | 2 | 2 | 6 × 33–34 → 6 × 34–35 | 0 | 6 × 28–30 → 6 × 30–32 |
| Palermo | 34–40 | 34–35 | 4 | 25 | 6 × 37–38 → 6 × 47–48 | 5 | 6 × 30–32 → 6 × 38 |
| Percorso 9 | 38–40 | 37–38 | 4 | 34 | 6 × 40–41 → 6 × 47 | 0 | 6 × 32–35 → 6 × 37–38 |
| Percorso 10 | 48–50 | 41–42 | 4 | 32 | 6 × 47–48 → 6 × 63–64 | 0 | 6 × 38 → 6 × 45–48 |
| ReggioCalabria | 42–43 | — | 0 | 10 | 6 × 48–49 → 6 × 50–51 | 0 | 6 × 38–42 → 6 × 38–42 |
| Nascondiglio | 44–50 | — | 0 | 60 | 6 × 50–51 → 6 × 65–66 | 0 | 6 × 38–42 → 6 × 45–48 |
| Percorso 11 | — | 45–46 | 2 | 2 | 6 × 52–53 → 6 × 52–53 | 0 | 6 × 38–42 → 6 × 41–45 |
| Foggia | 51–55 | 48–49 | 4 | 34 | 6 × 56–57 → 6 × 73–74 | 6 | 6 × 41–45 → 6 × 54 |
| Percorso 12 | 54–56 | 51–52 | 4 | 16 | 6 × 65–66 → 6 × 74–75 | 0 | 6 × 45–48 → 6 × 54–56 |
| Napoli | 56–60 | 54–55 | 4 | 26 | 6 × 70–71 → 6 × 83–84 | 6 | 6 × 48–51 → 6 × 55–56 |
| Percorso 13 | 58–60 | 56–57 | 2 | 36 | 6 × 73–74 → 6 × 82–83 | 0 | 6 × 54 → 6 × 54–56 |
| Percorso 14 | 61–62 | 62–63 | 2 | 24 | 6 × 83–84 → 6 × 87–88 | 0 | 6 × 55–56 → 6 × 56–62 |
| Pescara | 64–67 | 64–65 | 4 | 40 | 6 × 87–88 → 6 × 95–96 | 0 | 6 × 56–62 → 6 × 67–68 |
| Percorso 15 | 70–76 | 67–70 | 16 | 74 | 6 × 92–93 → 6 × 100 | 7 | 6 × 62–64 → 6 × 69–70 |
| Roma | 77–78 | — | 0 | 12 | 6 × 100 → 6 × 100 | 0 | 6 × 69–70 → 6 × 69–70 |
| Lega | 80–90 | — | 0 | 30 | 6 × 100 → 6 × 100 | 30 | 6 × 69–70 → 6 × 74–75 |

## Allenatori

| Luogo | Allenatore | Tipo | Squadra | Consigliato (margine) | Completo | Essenziale |
| --- | --- | --- | --- | --- | --- | --- |
| Venezia | Mascherato 1 (201) | NPC | 1 × Lv 5 | 5 (0) | 6 × Lv 5–6 · 100% ⚪ facile | — |
| Venezia | Mascherato 2 (202) | NPC | 1 × Lv 5 | 5 (0) | 6 × Lv 5–6 · 100% ⚪ facile | — |
| Percorso 1 | Alvise seguace (204) | NPC | 2 × Lv 5 | 5 (0) | 6 × Lv 5–6 · 100% ⚪ facile | — |
| Percorso 1 | Bianca seguace (205) | NPC | 2 × Lv 5 | 5 (0) | 6 × Lv 5–6 · 100% ⚪ facile | — |
| Percorso 1 | Veronica seguace (206) | NPC | 2 × Lv 6 | 5 (-1) | 6 × Lv 6–7 · 100% ⚪ facile | — |
| Percorso 1 | Daniele seguace (207) | NPC | 2 × Lv 6 | 5 (-1) | 6 × Lv 6–7 · 100% ⚪ facile | — |
| Piacenza | Antonino operaio (208) | NPC | 2 × Lv 9 | 5 (-4) | 6 × Lv 9–10 · 100% ⚪ facile | — |
| Piacenza | Giustina la vecchietta (209) | NPC | 2 × Lv 9 | 5 (-4) | 6 × Lv 9–10 · 100% ⚪ facile | — |
| Piacenza | Fausto il vecchietto (210) | NPC | 2 × Lv 10 | 5 (-5) | 6 × Lv 9–10 · 100% ⚪ facile | — |
| Piacenza | Eleonora volantini (211) | NPC | 2 × Lv 10 | 5 (-5) | 6 × Lv 10–11 · 100% ⚪ facile | — |
| Venezia | Pelle (203) | Capopalestra | 2 × Lv 10 | 5 (-5) | 6 × Lv 10–11 · 100% ⚪ facile | 6 × Lv 9–10 · 100% ⚪ facile |
| Percorso 2 | Alberto lavoratore (212) | NPC | 3 × Lv 10–11 | 5 (-6) | 6 × Lv 11–12 · 100% ⚪ facile | — |
| Percorso 2 | Francesca manager (213) | NPC | 3 × Lv 10–11 | 5 (-6) | 6 × Lv 11–12 · 100% ⚪ facile | — |
| Percorso 2 | Rosa fioraia (214) | NPC | 3 × Lv 11–12 | 7 (-5) | 6 × Lv 12–13 · 100% ⚪ facile | — |
| Percorso 2 | Angelo studente (215) | NPC | 3 × Lv 11–12 | 8 (-4) | 6 × Lv 12–13 · 100% ⚪ facile | — |
| Milano | Salvatore turista maleducato (216) | NPC | 3 × Lv 13–14 | 10 (-4) | 6 × Lv 13–14 · 100% ⚪ facile | — |
| Milano | Valeria guida turistica (217) | NPC | 3 × Lv 13–14 | 10 (-4) | 6 × Lv 14 · 100% ⚪ facile | — |
| Milano | Luca (218) | PVP | 3 × Lv 14–15 | 10 (-5) | 6 × Lv 14–15 · 100% ⚪ facile | — |
| Milano | Matteo (219) | PVP | 3 × Lv 14–15 | 10 (-5) | 6 × Lv 15 · 100% ⚪ facile | — |
| Percorso 4 | Erwin Rudolf (221) | NPC | 2 × Lv 18–19 | 12 (-7) | 6 × Lv 16–19 · 100% ⚪ facile | — |
| Percorso 4 | Josef Alexander (222) | NPC | 2 × Lv 18–19 | 12 (-7) | 6 × Lv 16–19 · 100% ⚪ facile | — |
| Milano | Dimitri (220) | Capopalestra | 3 × Lv 18–19 | 17 (-2) | 6 × Lv 17–19 · 100% ⚪ facile | 6 × Lv 13–19 · 52% 🟠 duro |
| Percorso 4 | Enrico studioso (223) | NPC | 2 × Lv 19–20 | 12 (-8) | 6 × Lv 17–19 · 100% ⚪ facile | — |
| Percorso 4 | Amalia trekkinista (224) | NPC | 2 × Lv 19–20 | 12 (-8) | 6 × Lv 18–19 · 100% ⚪ facile | — |
| Percorso 6 | Amedeo vinellista (225) | NPC | 2 × Lv 21–22 | 15 (-7) | 6 × Lv 19–21 · 100% ⚪ facile | — |
| Percorso 6 | Camilla escursionista (226) | NPC | 2 × Lv 21–22 | 15 (-7) | 6 × Lv 20–21 · 100% ⚪ facile | — |
| Torino | Michela (229) | NPC | 3 × Lv 22 | 15 (-7) | 6 × Lv 21 · 100% ⚪ facile | — |
| Torino | Martina (230) | NPC | 3 × Lv 22 | 15 (-7) | 6 × Lv 21–22 · 100% ⚪ facile | — |
| Percorso 6 | Pablo spazzino (227) | NPC | 2 × Lv 22–23 | 12 (-11) | 6 × Lv 22 · 100% ⚪ facile | — |
| Percorso 6 | Danilo culturista (228) | NPC | 2 × Lv 22–23 | 12 (-11) | 6 × Lv 22–23 · 100% ⚪ facile | — |
| Percorso 5 | Mauro Tirchio (234) | NPC | 2 × Lv 23 | 12 (-11) | 6 × Lv 22–23 · 100% ⚪ facile | — |
| Percorso 5 | Sofia Tirchia (235) | NPC | 2 × Lv 23 | 12 (-11) | 6 × Lv 23 · 100% ⚪ facile | — |
| Percorso 5 | Dante Scrittore (236) | NPC | 3 × Lv 23 | 18 (-5) | 6 × Lv 23–24 · 100% ⚪ facile | — |
| Percorso 5 | Beatrice Musa (237) | NPC | 3 × Lv 23 | 18 (-5) | 6 × Lv 23–24 · 100% ⚪ facile | — |
| Torino | Tabernacolo (Eddy) (231) | PVP | 3 × Lv 23 | 15 (-8) | 6 × Lv 24–25 · 100% ⚪ facile | — |
| Torino | Bradipop (Paz) (232) | PVP | 3 × Lv 23 | 17 (-6) | 6 × Lv 24–25 · 100% ⚪ facile | — |
| Percorso 5 | Leonardo Inventore (238) | NPC | 3 × Lv 24 | 19 (-5) | 6 × Lv 25–26 · 100% ⚪ facile | — |
| Percorso 5 | Massimiliano Esperto Ippico (239) | NPC | 3 × Lv 24 | 19 (-5) | 6 × Lv 26–27 · 100% ⚪ facile | — |
| Torino | Asso (233) | Capopalestra | 3 × Lv 25–26 | 20 (-6) | 6 × Lv 27–28 · 100% ⚪ facile | 6 × Lv 24–26 · 100% ⚪ facile |
| Grosseto | Matteo Politico (240) | NPC | 4 × Lv 26–27 | 19 (-8) | 6 × Lv 27–28 · 100% ⚪ facile | — |
| Grosseto | Margherita Astrofisica (241) | NPC | 4 × Lv 26–27 | 21 (-6) | 6 × Lv 28–29 · 100% ⚪ facile | — |
| Civitavecchia | Trono (243) | PVP | 4 × Lv 28–29 | 24 (-5) | 6 × Lv 29–30 · 100% ⚪ facile | — |
| Civitavecchia | Veronica (244) | PVP | 4 × Lv 28–29 | 23 (-6) | 6 × Lv 29–30 · 100% ⚪ facile | — |
| Percorso 7 | Marinaio Sisinnio (245) | NPC | 3 × Lv 30 | 22 (-8) | 6 × Lv 31–32 · 100% ⚪ facile | — |
| Percorso 7 | Pastore Antonio (246) | NPC | 3 × Lv 30 | 22 (-8) | 6 × Lv 31–32 · 100% ⚪ facile | — |
| Percorso 7 | Studiosa Minca (247) | NPC | 3 × Lv 31 | 25 (-6) | 6 × Lv 32–33 · 100% ⚪ facile | — |
| Percorso 7 | Montanaro Pasquale (248) | NPC | 3 × Lv 31 | 25 (-6) | 6 × Lv 32–33 · 100% ⚪ facile | — |
| Grosseto | Sara (242) | Capopalestra | 4 × Lv 30–31 | 26 (-5) | 6 × Lv 33–34 · 100% ⚪ facile | 6 × Lv 26–30 · 0% 🔴 muro |
| Cagliari | Volontaria Maddalena (249) | NPC | 4 × Lv 32 | 25 (-7) | 6 × Lv 34–35 · 100% ⚪ facile | — |
| Cagliari | Programmatore Gavino (250) | NPC | 4 × Lv 32 | 25 (-7) | 6 × Lv 34–35 · 100% ⚪ facile | — |
| Cagliari | Ettore (251) | PVP | 5 × Lv 32–33 | 30 (-3) | 6 × Lv 35–36 · 100% ⚪ facile | — |
| Cagliari | Marco Cugia (252) | PVP | 5 × Lv 32–33 | 29 (-4) | 6 × Lv 36–37 · 100% ⚪ facile | — |
| Palermo | Carmine (254) | NPC | 4 × Lv 34 | 27 (-7) | 6 × Lv 37–38 · 100% ⚪ facile | — |
| Palermo | Mhanz (255) | NPC | 4 × Lv 34 | 27 (-7) | 6 × Lv 38–39 · 100% ⚪ facile | — |
| Palermo | Edo (256) | PVP | 4 × Lv 35 | 29 (-6) | 6 × Lv 39–40 · 100% ⚪ facile | — |
| Palermo | Luchino (257) | PVP | 4 × Lv 35 | 30 (-5) | 6 × Lv 39–40 · 100% ⚪ facile | — |
| Cagliari | Andrea (253) | Capopalestra | 5 × Lv 36–37 | 36 (-1) | 6 × Lv 41–42 · 100% ⚪ facile | 6 × Lv 34–38 · 100% ⚪ facile |
| Percorso 9 | Escursionista Dario (259) | NPC | 5 × Lv 38 | 34 (-4) | 6 × Lv 42 · 100% ⚪ facile | — |
| Percorso 9 | Geologa Giulia (260) | NPC | 5 × Lv 38 | 35 (-3) | 6 × Lv 42–43 · 100% ⚪ facile | — |
| Percorso 9 | Camionista Rocco (261) | NPC | 5 × Lv 39 | 38 (-1) | 6 × Lv 43–44 · 100% ⚪ facile | — |
| Percorso 9 | Fotografa Chiara (262) | NPC | 5 × Lv 39 | 38 (-1) | 6 × Lv 44–45 · 100% ⚪ facile | — |
| Percorso 9 | Allenatore Saverio (263) | NPC | 5 × Lv 40 | 36 (-4) | 6 × Lv 45–46 · 100% ⚪ facile | — |
| Percorso 9 | Anziano Peppino (264) | NPC | 5 × Lv 40 | 35 (-5) | 6 × Lv 46–47 · 100% ⚪ facile | — |
| Palermo | Vik (258) | Capopalestra | 5 × Lv 40 | 42 (+2) | 6 × Lv 47 · 100% ⚪ facile | 6 × Lv 37–38 · 27% 🔴 muro |
| ReggioCalabria | Ettore (265) | PVP | 5 × Lv 42–43 | 38 (-5) | 6 × Lv 48–49 · 100% ⚪ facile | — |
| ReggioCalabria | Marco Cugia (266) | PVP | 5 × Lv 42–43 | 35 (-8) | 6 × Lv 49–50 · 100% ⚪ facile | — |
| Nascondiglio | Ingiustamente (267) | PVP | 6 × Lv 44 | 45 (+1) | 6 × Lv 50–51 · 100% ⚪ facile | — |
| Nascondiglio | Bluedryze (268) | PVP | 6 × Lv 44 | 45 (+1) | 6 × Lv 51–52 · 100% ⚪ facile | — |
| Nascondiglio | Bradipop (Paz) (269) | PVP | 6 × Lv 45 | 46 (+1) | 6 × Lv 52–53 · 100% ⚪ facile | — |
| Nascondiglio | Tabernacolo (Eddy) (270) | PVP | 6 × Lv 45 | 46 (+1) | 6 × Lv 53–54 · 100% ⚪ facile | — |
| Nascondiglio | Elena (271) | PVP | 6 × Lv 46 | 46 (0) | 6 × Lv 54–55 · 100% ⚪ facile | — |
| Nascondiglio | Concetto (272) | PVP | 6 × Lv 46 | 46 (0) | 6 × Lv 55–56 · 100% ⚪ facile | — |
| Percorso 10 | Elettricista Gennaro (277) | NPC | 4 × Lv 48 | 40 (-8) | 6 × Lv 57–58 · 100% ⚪ facile | — |
| Percorso 10 | Marinaia Serena (278) | NPC | 4 × Lv 48 | 41 (-7) | 6 × Lv 57–58 · 100% ⚪ facile | — |
| Nascondiglio | Sara (273) | PVP | 6 × Lv 47–48 | 48 (0) | 6 × Lv 58–59 · 100% ⚪ facile | — |
| Nascondiglio | Marta (274) | PVP | 6 × Lv 47–48 | 47 (-1) | 6 × Lv 59–60 · 100% ⚪ facile | — |
| Percorso 10 | Allenatore Lorenzo (279) | NPC | 4 × Lv 49 | 41 (-8) | 6 × Lv 60–61 · 100% ⚪ facile | — |
| Percorso 10 | Agricoltore Nicola (280) | NPC | 4 × Lv 49 | 41 (-8) | 6 × Lv 61–62 · 100% ⚪ facile | — |
| Percorso 10 | Esploratrice Nadia (281) | NPC | 6 × Lv 49–50 | 52 (+2) | 6 × Lv 61–62 · 100% ⚪ facile | — |
| Percorso 10 | Fattore Ciro (282) | NPC | 6 × Lv 49–50 | 53 (+3) | 6 × Lv 62–63 · 100% ⚪ facile | — |
| Nascondiglio | Luca (275) | PVP | 6 × Lv 49–50 | 55 (+5) | 6 × Lv 63–64 · 100% ⚪ facile | — |
| Nascondiglio | Matteo (276) | PVP | 6 × Lv 49–50 | 55 (+5) | 6 × Lv 64–65 · 100% ⚪ facile | — |
| Foggia | Allenatore Nicola (283) | NPC | 6 × Lv 51–52 | 52 (0) | 6 × Lv 66–67 · 100% ⚪ facile | — |
| Foggia | Violinista Stefania (284) | NPC | 6 × Lv 51–52 | 52 (0) | 6 × Lv 67–68 · 100% ⚪ facile | — |
| Foggia | Fruttivendola Antonia (285) | NPC | 6 × Lv 52–53 | 55 (+2) | 6 × Lv 68–69 · 100% ⚪ facile | — |
| Foggia | Tifoso Pio (286) | NPC | 6 × Lv 52–53 | 55 (+2) | 6 × Lv 69–70 · 100% ⚪ facile | — |
| Percorso 12 | Allenatore Valerio (288) | NPC | 3 × Lv 54–55 | 42 (-13) | 6 × Lv 71–72 · 100% ⚪ facile | — |
| Percorso 12 | Stratega Claudia (289) | NPC | 3 × Lv 54–55 | 43 (-12) | 6 × Lv 71–72 · 100% ⚪ facile | — |
| Foggia | Falsh (287) | Capopalestra | 6 × Lv 55 | 60 (+5) | 6 × Lv 72–73 · 100% ⚪ facile | 6 × Lv 51–54 · 1% 🔴 muro |
| Percorso 12 | Ricercatrice Irene (290) | NPC | 3 × Lv 55–56 | 41 (-15) | 6 × Lv 73–74 · 100% ⚪ facile | — |
| Percorso 12 | Osservatore Raffaele (291) | NPC | 3 × Lv 55–56 | 41 (-15) | 6 × Lv 74 · 100% ⚪ facile | — |
| Napoli | Allenatrice Assunta (292) | NPC | 4 × Lv 56 | 52 (-4) | 6 × Lv 74–75 · 100% ⚪ facile | — |
| Napoli | Allenatore Aniello (293) | NPC | 4 × Lv 56 | 53 (-3) | 6 × Lv 75–76 · 100% ⚪ facile | — |
| Napoli | Tifoso Gennaro (294) | NPC | 4 × Lv 56 | 56 (0) | 6 × Lv 75–76 · 100% ⚪ facile | — |
| Napoli | Compare Gaetano (295) | NPC | 4 × Lv 56 | 56 (0) | 6 × Lv 76–77 · 100% ⚪ facile | — |
| Percorso 13 | Collezionsta Mattia (297) | NPC | 5 × Lv 58 | 58 (0) | 6 × Lv 77–78 · 100% ⚪ facile | — |
| Percorso 13 | Allenatore Samuele (298) | NPC | 5 × Lv 58 | 58 (0) | 6 × Lv 78 · 100% ⚪ facile | — |
| Percorso 13 | Sfidante Giacomo (299) | NPC | 6 × Lv 59 | 69 (+10) | 6 × Lv 78–79 · 100% ⚪ facile | — |
| Percorso 13 | Avventuriera Noemi (300) | NPC | 6 × Lv 59 | 69 (+10) | 6 × Lv 79–80 · 100% ⚪ facile | — |
| Percorso 13 | Viaggiatore Davide (301) | NPC | 6 × Lv 60 | 67 (+7) | 6 × Lv 80–81 · 100% ⚪ facile | — |
| Percorso 13 | Vulcanologa Elisa (302) | NPC | 6 × Lv 60 | 67 (+7) | 6 × Lv 81–82 · 100% ⚪ facile | — |
| Napoli | Med (296) | Capopalestra | 6 × Lv 60 | 64 (+4) | 6 × Lv 82–83 · 100% ⚪ facile | 6 × Lv 54–56 · 0% 🔴 muro |
| Percorso 14 | Sfidante Alessio (303) | NPC | 5 × Lv 61 | 61 (0) | 6 × Lv 83–84 · 100% ⚪ facile | — |
| Percorso 14 | Acrobata Greta (304) | NPC | 5 × Lv 61 | 61 (0) | 6 × Lv 84–85 · 100% ⚪ facile | — |
| Percorso 14 | Giornalista Simone (305) | NPC | 6 × Lv 62 | 77 (+15) | 6 × Lv 85–86 · 100% ⚪ facile | — |
| Percorso 14 | Veterana Azzurra (306) | NPC | 6 × Lv 62 | 76 (+14) | 6 × Lv 86–87 · 100% ⚪ facile | — |
| Pescara | Rob McQuack (307) | NPC | 6 × Lv 64 | 73 (+9) | 6 × Lv 88–89 · 100% ⚪ facile | — |
| Pescara | Il Re (308) | NPC | 6 × Lv 64 | 74 (+10) | 6 × Lv 89–90 · 100% ⚪ facile | — |
| Pescara | Massicande (309) | NPC | 6 × Lv 65 | 82 (+17) | 6 × Lv 90–91 · 100% ⚪ facile | — |
| Pescara | Caverna di Platone (310) | NPC | 6 × Lv 65 | 82 (+17) | 6 × Lv 91–92 · 100% ⚪ facile | — |
| Pescara | Abitante di Namek (311) | NPC | 6 × Lv 67 | 74 (+7) | 6 × Lv 93–94 · 100% ⚪ facile | — |
| Pescara | Sommobuta (312) | NPC | 6 × Lv 67 | 75 (+8) | 6 × Lv 94–95 · 100% ⚪ facile | — |
| Percorso 15 | Allenatore Claudio (314) | NPC | 3 × Lv 70 | 61 (-9) | 6 × Lv 97–98 · 100% ⚪ facile | — |
| Percorso 15 | Studiosa Lavinia (315) | NPC | 3 × Lv 70 | 61 (-9) | 6 × Lv 97–98 · 100% ⚪ facile | — |
| Percorso 15 | Veterano Ruggero (316) | NPC | 3 × Lv 70 | 61 (-9) | 6 × Lv 98–99 · 100% ⚪ facile | — |
| Percorso 15 | Astronomo Niccolò (317) | NPC | 3 × Lv 70 | 61 (-9) | 6 × Lv 98–99 · 100% ⚪ facile | — |
| Percorso 15 | Tattico Gregorio (318) | NPC | 3 × Lv 71 | 63 (-8) | 6 × Lv 99–100 · 100% ⚪ facile | — |
| Percorso 15 | Erborista Viola (319) | NPC | 3 × Lv 71 | 62 (-9) | 6 × Lv 99–100 · 100% ⚪ facile | — |
| Percorso 15 | Illusionista Riccardo (320) | NPC | 3 × Lv 71 | 67 (-4) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Arbitro Maurizio (321) | NPC | 3 × Lv 71 | 67 (-4) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Rivale (313) | PVP | 6 × Lv 70–71 | 72 (+1) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Sfiduciato Manuel (322) | NPC | 3 × Lv 73 | 62 (-11) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Allenatore Mirko (323) | NPC | 3 × Lv 73 | 63 (-10) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Fotoreporter Gaia (324) | NPC | 3 × Lv 73 | 65 (-8) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Analista Filippo (325) | NPC | 3 × Lv 73 | 64 (-9) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Ranger Flavio (326) | NPC | 4 × Lv 75–76 | 75 (-1) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Guardiano Silvano (327) | NPC | 4 × Lv 75–76 | 75 (-1) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Istruttore Corrado (328) | NPC | 4 × Lv 75–76 | 75 (-1) | 6 × Lv 100 · 100% ⚪ facile | — |
| Percorso 15 | Araldo Ottavio (329) | NPC | 4 × Lv 75–76 | 71 (-5) | 6 × Lv 100 · 100% ⚪ facile | — |
| Roma | Lempo (330) | NPC | 6 × Lv 77–78 | 81 (+3) | 6 × Lv 100 · 100% ⚪ facile | — |
| Roma | Carmen (331) | NPC | 6 × Lv 77–78 | 81 (+3) | 6 × Lv 100 · 100% ⚪ facile | — |
| Lega | Damiano (332) | Superquattro | 6 × Lv 80–81 | 88 (+7) | 6 × Lv 100 · 100% ⚪ facile | 6 × Lv 69–70 · 0% 🔴 muro |
| Lega | Ceccio (334) | Superquattro | 6 × Lv 82–83 | 96 (+13) | 6 × Lv 100 · 100% ⚪ facile | 6 × Lv 70–71 · 0% 🔴 muro |
| Lega | Anime e Topi (336) | Superquattro | 6 × Lv 84–85 | 96 (+11) | 6 × Lv 100 · 100% ⚪ facile | 6 × Lv 71–72 · 0% 🔴 muro |
| Lega | Massmediologo (338) | Superquattro | 6 × Lv 86–87 | 98 (+11) | 6 × Lv 100 · 100% ⚪ facile | 6 × Lv 72–73 · 0% 🔴 muro |
| Lega | Rivale (340) | Campione | 6 × Lv 89–90 | >100 (+11) | 6 × Lv 100 · 29% 🔴 muro | 6 × Lv 73–74 · 0% 🔴 muro |
