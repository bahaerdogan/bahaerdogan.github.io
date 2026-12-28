# Was sind KI-Agenten oder Agentic AI?

> Ein KI-Agent beantwortet nicht nur Fragen. Er plant, nutzt Werkzeuge und prüft seine eigene Arbeit. Wie Agentic AI funktioniert, wo sie hilft und wo sie scheitert.

- Autor: Baha Erdoğan
- Veröffentlicht: 2025-08-10
- Aktualisiert: 2026-12-28
- Webseite: https://bahaerdogan.com/AgenticAiExplainedDE.html

Bittest du einen Chatbot, einen Besprechungsraum zu buchen, erklärt er dir, wie man einen Besprechungsraum bucht. Bittest du einen Agenten darum, schaut er in den Kalender, findet einen freien Termin, bucht den Raum und verschickt die Einladung. Genau dieser Unterschied zwischen einem Text über eine Aufgabe und der tatsächlich erledigten Aufgabe ist gemeint, wenn von Agentic AI die Rede ist.

Das Sprachmodell dahinter kann in beiden Fällen dasselbe sein. Was sich ändert, ist die Software drumherum: eine Schleife, in der das Modell einen Schritt wählt, ihn ausführt, sich das Ergebnis ansieht und neu entscheidet.

## Was ein KI-Agent eigentlich ist

Ein KI-Agent ist ein Programm, das statt einer einzelnen Frage ein Ziel bekommt. Um es zu erreichen, zerlegt er die Arbeit in Schritte, ruft die Werkzeuge auf, die ihm zur Verfügung stehen (eine Such-API, eine Datenbank, einen Code-Interpreter, ein E-Mail-Programm), und macht weiter, bis das Ziel erreicht ist oder ihm die Möglichkeiten ausgehen.

Ein gewöhnlicher Aufruf eines Sprachmodells ist vorbei, sobald der Text zurückkommt. Ein Agent macht weiter. Aus einer Bitte wie „Fasse die Support-Tickets des letzten Quartals zusammen und markiere alles Dringende“ werden mehrere kleinere Aufgaben: Tickets abrufen, gruppieren, die dringenden lesen, die Zusammenfassung schreiben. Für jede davon ruft der Agent ein Werkzeug auf, und das Ergebnis des einen Aufrufs verändert, was er als Nächstes tut. Schlägt eine Abfrage fehl oder liefert sie nichts Brauchbares, probiert er einen anderen Weg, statt dir einfach die Fehlermeldung zurückzugeben.

## Eine Runde der Schleife

Egal mit welchem Framework sie gebaut sind: Die meisten Agenten folgen heute demselben Grundzyklus. Das Modell liest das Ziel und entscheidet, was zuerst zu tun ist. Manche Systeme schreiben vorab einen vollständigen Plan, andere entscheiden Schritt für Schritt. Dann wählt das Modell ein Werkzeug und füllt dessen Parameter aus. Ausgeführt wird der Aufruf vom umgebenden Code, nicht vom Modell selbst, und für die Sicherheit ist dieses Detail sehr wichtig.

Die Ausgabe des Werkzeugs landet wieder im Kontext des Modells, und das Modell prüft sie: War das zu erwarten, und ist die Aufgabe erledigt? Bei längeren Aufgaben führt der Agent außerdem Notizen darüber, was er versucht hat, was funktioniert hat und was der Nutzer bevorzugt. Dieses Gedächtnis kann ein einfaches Protokoll sein oder eine Vektordatenbank.

Die Schleife läuft, bis das Modell entscheidet, dass es fertig ist. Weil jeder Schritt vom vorherigen abhängt, steht das Verhalten eines Agenten erst zur Laufzeit fest. Man kann den Code nicht lesen und genau wissen, was er tun wird. Ein Großteil der Ingenieursarbeit besteht darin, mit dieser Tatsache umzugehen.

## Wo Agenten heute schon nützlich sind

Die bisher besten Einsatzgebiete haben eines gemeinsam: Die Aufgabe besteht aus vielen kleinen Schritten, und jeder davon lässt sich leicht überprüfen. Am deutlichsten ist das in der Softwareentwicklung. Ein Coding-Agent liest ein Repository, nimmt eine Änderung vor, lässt die Tests laufen und repariert, was dabei kaputtgeht, und die Testsuite sagt ihm, ob es geklappt hat.

Im Betrieb kann ein Agent Metriken überwachen, eine Auffälligkeit bemerken, die passenden Logs einsammeln und für die Rufbereitschaft eine erste Diagnose entwerfen. Auch Analysen passen gut. Ein Data Warehouse abfragen, Zahlen vergleichen und aufschreiben, was sich verändert hat: Für Menschen ist das mühsam, aber die Schlussfolgerungen muss trotzdem jemand prüfen.

## Autonomie braucht Grenzen

Ein Agent, der E-Mails verschicken kann, kann auch die falsche E-Mail verschicken. Sobald ein Modell handeln darf, wiegt ein Fehler schwerer als eine schlechte Antwort, denn wenn du ihn bemerkst, ist er schon passiert. Der Agent sollte deshalb nur die Werkzeuge bekommen, die er wirklich braucht, wo immer möglich nur mit Lesezugriff, und riskanter Code gehört in eine Sandbox. Jeder Werkzeugaufruf wird samt Parametern geloggt, damit später nachvollziehbar ist, warum der Agent so gehandelt hat. Und alles, was Daten löscht, Geld ausgibt oder Kunden anschreibt, wartet, bis jemand zugestimmt hat.

Für viele Agentenaufgaben sind die Modelle schon gut genug. Schwierig ist inzwischen die Technik drumherum: lange Aufgaben auf Kurs halten, Systeme testen, die sich bei jedem Durchlauf anders verhalten, und entscheiden, wie viel Freiheit man ihnen lässt. Es hilft, den Agenten nicht länger für einen schlauen Assistenten zu halten und ihn wie ein verteiltes System zu behandeln, in dem eine Komponente unzuverlässig ist.

**Nächster Teil der Serie:** [Teil 2](https://bahaerdogan.com/AgenticAivsGenAiDE.html) vergleicht Agentic AI mit generativer KI und zeigt, was der Unterschied für Chatbots bedeutet.
