# Arten von Agentic AI und wie du deinen ersten Agenten baust

> Die fünf gängigen Arten von KI-Agenten, wofür sie taugen und wo sie scheitern, dazu ein praktischer Weg zu deinem ersten eigenen Agenten.

- Autor: Baha Erdoğan
- Veröffentlicht: 2025-08-10
- Aktualisiert: 2026-12-28
- Webseite: https://bahaerdogan.com/TypesOfAgenticAiDE.html

Das ist der letzte Teil der Serie. In den ersten drei ging es darum, was Agenten sind, wie sie sich von generativer KI unterscheiden und wie sie im Inneren funktionieren. Dieser Teil ist praktisch: Welche Arten von Agenten gibt es, wofür taugt jede, wo scheitert sie typischerweise, und wie gehst du beim Bau deines ersten Agenten vor?

## Fünf Arten von Agenten

Eine offizielle Einteilung gibt es nicht. Die meisten Agenten, denen du begegnest, fallen aber in eine von fünf Gruppen, je nachdem, wie viel Freiheit sie haben und wie viele von ihnen zusammenarbeiten.

### 1. Aufgabenagenten

Die einfachste Sorte. Ein Aufgabenagent erledigt genau eine klar umrissene Aufgabe: ein Dokument zusammenfassen, die wichtigen Felder aus einer E-Mail ziehen, einen Wochenbericht erstellen. Er hält kaum oder gar keinen Zustand und hat wenig Autonomie. Meist besteht er aus einer Prompt-Vorlage, ein paar Funktionsaufrufen und vielleicht einer Suche (RAG) über einen Dokumentenbestand. Aufgabenagenten passen gut zu engen, wiederholbaren Abläufen wie Compliance-Berichten. Sie scheitern, wenn die Eingaben aus dem Rahmen fallen, den der Prompt vorgesehen hat. Prüfe ihre Ausgaben also, statt ihnen blind zu vertrauen.

### 2. Schnittstellenagenten

Schnittstellenagenten haben mit Menschen zu tun: virtuelle Assistenten, Support-Chatbots, Verkaufsberater. Sie müssen sich an das Gespräch erinnern, neben Text oft auch Bilder oder Sprache verarbeiten und entscheiden, wann sie handeln und wann sie nachfragen. Ein typischer Aufbau besteht aus einem Sprachmodell, etwas Gedächtnis und einem Frontend, sei es React, Streamlit oder einfach Slack. Ihre Schwachstelle ist Mehrdeutigkeit. Menschen sagen selten genau, was sie meinen, und ein Schnittstellenagent, der auf eine falsche Vermutung hin handelt, ist schlechter als einer, der kurz nachfragt.

### 3. Reflexionsagenten

Ein Reflexionsagent prüft Arbeit, seine eigene oder die eines anderen Agenten. Code-Reviewer, Bewerter von Antworten und Sicherheitsprüfer gehören hierher. Das übliche Muster ist ein Generator und ein Kritiker, entweder als zwei verkettete Prompts oder als zwei getrennte Agenten, manchmal unterstützt durch ein Belohnungsmodell. Reflexion verbessert die Qualität spürbar, aber nur, wenn der Kritiker etwas weiß, das der Generator nicht wusste, etwa Testergebnisse oder ein Bewertungsschema. Ein Modell, das seine eigene Ausgabe ohne neue Informationen bewertet, winkt sie meistens durch.

### 4. Planungsagenten

Planungsagenten nehmen ein Ziel mit vielen Schritten und legen den Weg fest: ein Projekt koordinieren, Anfragen an den passenden Ablauf weiterleiten, eine Reise organisieren. Sie wählen ihren Weg zur Laufzeit und setzen meist auf ein Framework mit guter Werkzeugunterstützung wie LangGraph oder AutoGen. Ihre Schwäche sind lange Pläne: Was bei Schritt eins vernünftig aussieht, kann bei Schritt sechs unmöglich sein. Planungsagenten brauchen deshalb Kontrollpunkte, an denen der Plan neu bewertet wird.

### 5. Multi-Agenten-Systeme

Hier arbeiten mehrere Agenten mit unterschiedlichen Rollen zusammen und stimmen sich über Nachrichten oder einen gemeinsamen Speicher ab. Denk an ein Rechercheteam, in dem ein Agent sucht, einer liest und einer schreibt, oder an eine Gruppe von Coding-Agenten, die ein Feature unter sich aufteilen. CrewAI und AutoGen sind die üblichen Einstiegspunkte. Das skaliert gut für große Aufgaben, doch dann wird die Koordination selbst zum schwierigen Teil. Ohne klare Rollen und eine Regel, wann Schluss ist, drehen sich Agenten im Kreis, machen doppelte Arbeit oder entfernen sich vom ursprünglichen Ziel.

## Die Bausteine eines minimalen Agenten

Egal welche Art du baust, es tauchen immer dieselben Bausteine auf. Die Tabelle zeigt sie mit einigen verbreiteten Optionen; das sind Beispiele, keine Empfehlungen.

| Baustein | Aufgabe | Verbreitete Optionen |
| --- | --- | --- |
| **Sprachmodell** | Schlussfolgern und Text erzeugen | Modelle von OpenAI, Anthropic, Google oder Mistral oder Open-Weight-Modelle, die du selbst betreibst |
| **Planer** | Macht aus einem Ziel einzelne Schritte | LangGraph, LangChain-Agenten oder eine eigene Schleife im ReAct-Stil |
| **Werkzeuge** | Lassen den Agenten in der Welt handeln | Function Calling, eigene APIs, Browser-Automatisierung wie Playwright oder Selenium |
| **Gedächtnis** | Hält Kontext innerhalb von und zwischen Sitzungen | Redis, Pinecone, Qdrant, Weaviate |
| **Ausführung** | Wo Aktionen tatsächlich laufen | Serverless-Funktionen, Container, eine Sandbox für Code |
| **Schnittstelle** | Wie Menschen oder Systeme den Agenten erreichen | Eine Chat-Oberfläche, eine REST-API (zum Beispiel mit FastAPI), Slack |

## Ein erstes Projekt: ein Reiseassistent

Ein Reiseassistent ist ein guter erster Agent, weil er alle Bausteine braucht und trotzdem überschaubar bleibt. Angenommen, das Ziel lautet: „Plane eine Reise von Istanbul nach Berlin im nächsten Monat, innerhalb meines Budgets und passend zu meinem Kalender.“

Zuerst muss er die Anfrage in Schritte aufteilen: Visabestimmungen prüfen, Termine finden, Flüge und Hotels suchen, eine Route vorschlagen. Dafür braucht er eine Flugsuch-API, den Kalender und E-Mail für Bestätigungen. Er sollte sich merken, welche Airlines du bevorzugst, wie viel du ausgeben willst und welchen Reisepass du hast. Und bevor er dir etwas zeigt, muss er prüfen, ob der Plan wirklich zu Budget und Kalender passt, und mit Problemen wie einem inzwischen ausverkauften Tarif umgehen.

```text
Anfrage → Plan → Schritte → Werkzeugaufrufe → Vorschlag
             ↑                       │
        Gedächtnis ← Ergebnis prüfen, anpassen
```

Fang damit an, dass der Agent nur einen Plan vorschlägt und ein Mensch bucht. Sobald die Vorschläge durchgehend stimmen, darf er selbst buchen, mit einem Bestätigungsschritt vor jeder Zahlung.

## Bevor er echte Systeme anfasst

Lass den Agenten zuerst gegen nachgebildete Werkzeuge und aufgezeichnete Szenarien laufen. Gib jedem Werkzeug ausdrückliche Berechtigungen, logge jeden Aufruf und sorge dafür, dass ein Mensch den Agenten jederzeit pausieren oder übersteuern kann. Planung, Werkzeugnutzung und Validierung gehören in getrennte Komponenten, denn die lassen sich viel leichter debuggen als ein Agent, der alles macht.

Auch das Gedächtnis braucht Pflege. Räumst du es nie auf, lenken irgendwann veraltete und falsche Informationen die Entscheidungen.

## Framework oder eigener Code?

Früher oder später musst du entscheiden, ob du bei einem High-Level-Framework wie LangChain oder AutoGen bleibst oder die Schicht für das Werkzeug-Routing selbst schreibst. Beides ist vernünftig, es kostet nur unterschiedliche Dinge.

|  | Framework | Eigener Router |
| --- | --- | --- |
| **Einstieg** | Schnell; die meisten Wrapper gibt es schon | Langsamer; Zustandsverwaltung und Schemas schreibst du selbst |
| **Transparenz** | Interner Zustand und Prompts sind oft schwer einzusehen | Du siehst und steuerst jeden Prompt und jeden Zustand |
| **Fehler** | Fehler können tief in Ketten verschwinden | Fehler und Wiederholungen sind explizit |
| **Token-Overhead** | Oft höher, weil Kontext mehrfach eingefügt wird | Geringer; jeder Aufruf enthält nur, was er braucht |

Meine Faustregel: Nimm ein Framework, um zu experimentieren und schnell einen Prototyp vor echte Nutzer zu bringen. Wenn der Agent für das Geschäft wichtig wird, lohnt es sich, die entscheidenden Teile durch einen kleinen eigenen Router zu ersetzen, mit strenger Schema-Validierung, lesbaren Stacktraces und direkter Kontrolle über die Modell-API. Du verzichtest auf etwas Komfort und siehst dafür, was dein System tatsächlich tut.
