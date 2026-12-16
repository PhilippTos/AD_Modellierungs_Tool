// Typen für die Typprüfung (tsc --checkJs, siehe tsconfig.json) – werden nicht ausgeliefert.
// Beschreiben das gemeinsame Objekt window.ADM und das Datenmodell 2 (Format ad-mod-model-2, JSON-Schema: docs/schema/ad-mod-model-2.schema.json).

/** Kardinalität: Zahl, "*" (unbegrenzt) oder null (unbekannt, stand in ART-DECOR® nicht im Namen) */
type AdmCard = number | "*" | null;
type AdmConformance = "R" | "M" | "C" | "O" | "NP";
type AdmStatus = "draft" | "new" | "pending" | "final" | "deprecated";
type AdmStrength = "required" | "extensible" | "preferred" | "example";
type AdmObligationLevel = "" | "SHALL" | "SHOULD" | "MAY";

interface AdmText {
  de: string;
  en: string;
}

interface AdmCoding {
  code: string;
  /** OID oder kanonische URL */
  system: string;
  display: string;
}

interface AdmValueSetConcept extends AdmCoding {
  /** L Konzept · A abstrakt · D veraltet · E Ausnahme (nullFlavor) */
  type: "L" | "A" | "D" | "E";
}

interface AdmValueSet {
  /** new = im Modell angelegt, ref = Verweis auf ein vorhandenes ValueSet */
  mode: "new" | "ref";
  name: string;
  displayName: AdmText;
  desc: string;
  status: AdmStatus;
  version: string;
  strength: AdmStrength;
  ref: string;
  concepts: AdmValueSetConcept[];
  /** ganze Codesysteme (OID oder URL) */
  includes: string[];
  note: string;
}

interface AdmFixedValue extends AdmCoding {
  /** fester Wert bei nicht kodierten Datentypen */
  value: string;
}

interface AdmConditionRule {
  /** ID des Bezugselements */
  ref: string;
  /** present = angegeben, absent = nicht angegeben, equals = hat den Wert value */
  op: "present" | "absent" | "equals";
  value: string;
  /** Konformanz, wenn die Regel zutrifft */
  then: "R" | "M" | "NP";
}

interface AdmCondition {
  rules: AdmConditionRule[];
  /** Konformanz, wenn keine Regel zutrifft */
  otherwise: "O" | "NP";
  text: string;
}

/** Wertangaben je Datentyp (wie valueDomain/property in ART-DECOR®) */
interface AdmConstraints {
  /** Zeichenkette, Text, Identifikator */
  minLength: number | null;
  maxLength: number | null;
  /** Datum, Datum/Zeit: Y, YM, YMD, YMDHM, YMDHMS – mit „!“ genau diese Genauigkeit */
  timePrecision: string;
  /** Zahlen: je Einheit ein Bereich (in ART-DECOR® je eine property) */
  ranges: { unit: string; min: number | null; max: number | null; fractionDigits: number | null }[];
  defaultValue: string;
}

interface AdmObligation {
  prod: AdmObligationLevel;
  disp: AdmObligationLevel;
  proc: AdmObligationLevel;
  /** Quelle, bestimmt den Eigenschaftsnamen <src>-Obligation-1 */
  src: string;
}

/** Slicing (FHIR) an einer Gruppe: zerlegt ein wiederholbares Element in benannte Slices */
interface AdmSlicing {
  discriminator: "value" | "pattern" | "type" | "profile" | "exists";
  /** Pfad des Diskriminators, z. B. "system" */
  path: string;
  rules: "open" | "closed" | "openAtEnd";
}

/** ein Slice (Unterelement einer Slice-Gruppe): Slice-Name und Unterscheidungswert am Diskriminator-Pfad */
interface AdmSlice {
  name: string;
  value: string;
}

/** Herkunft eines Knotens: übernommen aus einem Referenzmodell oder eingefügt als Baustein */
interface AdmProvenance {
  kind: "reference" | "block";
  /** z. B. EHDS-1.0.0 bzw. Name des Bausteins */
  source: string;
  /** Schlüssel im Referenzmodell (nur beim obersten übernommenen Knoten) */
  key: string;
  /** Zeitpunkt (ISO 8601) */
  at: string;
  /** fachliche Felder beim Übernehmen – Grundlage der Ansicht „Herkunft“ */
  snapshot: Record<string, string | boolean>;
  /** Text-Felder beim Übernehmen (Name, Beschreibung, Status) */
  textSnapshot: Record<string, string>;
  /** Anzahl der Unterelemente beim Übernehmen */
  childCount: number;
}

interface AdmArtDecorRef {
  id: string;
  effectiveDate?: string;
  lastModifiedDate?: string;
  statusCode?: string;
  ref?: string;
  iddisplay?: string;
  inherit?: Record<string, unknown>;
  contains?: unknown;
  conceptList?: {
    id: string | null;
    ref: string | null;
    concepts: { id: string; name: string; codes: { code: string; codeSystem: string; displayName: string }[] }[];
  };
}

interface AdmNode {
  id: string;
  type: "group" | "item";
  name: AdmText;
  desc: AdmText;
  min: AdmCard;
  max: AdmCard;
  conf: AdmConformance;
  status: AdmStatus;
  /** nur bei Elementen (type = item) */
  dtype?: string | null;
  vs: AdmValueSet | null;
  fixed: AdmFixedValue | null;
  ta: AdmCoding[];
  fhir: string | null;
  props: { name: string; value: string }[];
  condition: AdmCondition | null;
  obl: AdmObligation | null;
  /** vorgesehene Codesysteme; null = kein Satellit */
  cs: string[] | null;
  /** nur bei Elementen; null = keine Angabe */
  constraints: AdmConstraints | null;
  provenance: AdmProvenance | null;
  ad?: AdmArtDecorRef;
  /** nur bei Gruppen */
  children?: AdmNode[];
  choice?: boolean;
  /** Slice-Gruppe (nur Gruppen) */
  slicing?: AdmSlicing | null;
  /** Angaben als Slice (Unterelement einer Slice-Gruppe) */
  slice?: AdmSlice | null;
}

interface AdmModel {
  format: "ad-mod-model-2";
  name: AdmText;
  status: string;
  /** Zielprojekt (Präfix) und Zieldatensatz in ART-DECOR® */
  target: { project: string; dataset: string };
  nodes: AdmNode[];
}

/** Ergebnis der Schema-Prüfung: errors = nicht lesbar (nichts wird geladen), fixes = beim Lesen bereinigt */
interface AdmCheckResult {
  ok: boolean;
  errors: { where: string; text: string }[];
  fixes: { where: string; text: string }[];
  nFix: number;
  [key: string]: unknown;
}

/** Gemeinsames Objekt aller Skripte (window.ADM); die Module hängen sich als Eigenschaft an. */
interface Adm {
  VERSION: string;
  core: any;
  schema: any;
  diff: any;
  outline: any;
  fhirRef: any;
  fhirExport: any;
  docExport: any;
  decorExport: any;
  store: any;
  /** Mapping-Kataloge anderer Systeme (lib/catalog.js) */
  catalog: any;
  /** Oberfläche (app/ui): Funktionen der Module und gemeinsamer Zustand */
  app: { state: Record<string, any>; [name: string]: any };
  /** Zugang für Tests und Fehlersuche */
  debug?: Record<string, any>;
}

interface Window {
  ADM: Adm;
}

/** gemeinsames Objekt aller Module (klassische Skripte) */
declare var ADM: Adm;
