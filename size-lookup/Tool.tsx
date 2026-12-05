// Ported from Junhua-ele/size-chart at c7afc9e.

import { useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "./strings";
import {
  BRANDS,
  CATEGORIES,
  FLAT_START,
  MARKET_OPTIONS,
  MARKETS,
  findCategory,
  lookupSize,
  type LookupAnswer,
} from "./engine";

/** A funnel event's payload: flat keys, scalar values, nothing nested. */
export type EventParams = Record<string, string | number>;
export type Track = (event: string, params?: EventParams) => void;

/** Categories whose chart is read from a circumference, so a flat width works. */
const FLAT_MEASURES = new Set(["bust", "waist", "hip"]);
// Categories whose answer comes from a measurement the visitor takes, never
// from a size label: a ring (inside diameter or circumference) and a child
// (height or age).
const MEASURED_FIRST = new Set(["ring", "kids-clothing"]);

const SAMPLE = {
  age: "",
  diameter: "",
  category: "Women's tops",
  shopping: "United Kingdom (UK)",
  start: "A size I wear",
  wornSize: "US 8",
  bust: "95",
  waist: "74",
  hip: "101",
  foot: "",
  underband: "",
  height: "",
  finger: "",
  circumference: "",
  flatBust: "",
  flatWaist: "",
  flatHip: "",
  units: "cm",
};

type Fields = typeof SAMPLE;

const MEASURE_FIELD: Record<string, { key: keyof Fields; label: keyof UiStrings }> = {
  underband: { key: "underband", label: "toolUnderband" },
  height: { key: "height", label: "toolHeight" },
  finger: { key: "finger", label: "toolFinger" },
};

/** Parameter values are lowercase snake_case so they group in reporting. */
const slug = (value: string) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** The starting point as the funnel reads it, not as the form labels it. */
const START_PARAM: Record<string, string> = {
  "A size I wear": "worn_size",
  "My measurements": "measurements",
  [FLAT_START]: "flat_garment",
};

const noopTrack: Track = () => {};

export function SizeLookupTool({ t, track }: { t: UiStrings; track?: Track }) {
  const emit = track ?? noopTrack;
  const [fields, setFields] = useState<Fields>(SAMPLE);
  const [answer, setAnswer] = useState<LookupAnswer | null>(() =>
    lookupSize(SAMPLE, { cm: "cm", in: "in" }) as LookupAnswer,
  );
  const [error, setError] = useState<keyof UiStrings | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [isSample, setIsSample] = useState(true);
  const [state, setState] = useState<"success" | "error">("success");
  // The lookup is quick, but the press still answers with a working moment:
  // the visitor sees the job named and a bar before the answer lands.
  const [working, setWorking] = useState(false);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [phone, setPhone] = useState(false);
  const copyRef = useRef<HTMLButtonElement | null>(null);
  const [stickyOn, setStickyOn] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 520px)");
    const sync = () => setPhone(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  // The phone's sticky copy bar only appears once the result's own button has
  // scrolled out of view, so it never sits over the form the visitor is using.
  useEffect(() => {
    const node = copyRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setStickyOn(!entries[0].isIntersecting && entries[0].boundingClientRect.bottom <= 0),
      { rootMargin: "0px 0px -8px 0px", threshold: 0.9 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [answer, working]);

  const category = findCategory(fields.category) ?? CATEGORIES[0];
  const extraField = category.measure in MEASURE_FIELD ? MEASURE_FIELD[category.measure] : null;
  const edited = JSON.stringify(fields) !== JSON.stringify(SAMPLE);

  function set<K extends keyof Fields>(key: K, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function resetToSample() {
    // A press that is still working must not land on top of the sample the
    // visitor just asked for: the pending lookup is dropped with it.
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setWorking(false);
    setActionMessage("");
    setIsSample(true);
    setFields(SAMPLE);
    const result = lookupSize(SAMPLE, { cm: "cm", in: "in" });
    setAnswer(result.ok ? result : null);
    setError(null);
    setState("success");
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setWorking(true);
    setActionMessage("");
    setIsSample(false);
    setError(null);
    const given: Fields = { ...fields };
    if (category.id === "ring" && !given.diameter.trim()) given.finger = given.circumference;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      finishLookup(given);
    }, 0);
  }

  // The two funnel steps a page view cannot show: the tool being used, then the
  // size it returned. Only the shape of the answer travels — category, start
  // point, destination and the resulting label — never a typed measurement.
  function reportLookup(given: Fields, result: LookupAnswer) {
    const used = findCategory(given.category);
    const usedTool = {
      tool: "size_lookup",
      category: used ? slug(used.id) : "unknown",
      start_point: START_PARAM[given.start] ?? "unknown",
      units: given.units === "in" ? "in" : "cm",
      destination: result.brand ? "brand" : "country",
      destination_value: slug(result.brand ? result.brand.name : given.shopping),
    };
    emit("tool_used", usedTool);
    emit("tool_result", {
      ...usedTool,
      result_size: slug(result.size),
      result_market: result.market.toLowerCase(),
      result_label: result.sizeLabel ? slug(result.sizeLabel) : "none",
    });
  }

  function finishLookup(given: Fields) {
    const result = lookupSize(given, { cm: "cm", in: "in" });
    setWorking(false);
    if (result.ok) {
      setAnswer(result);
      setError(null);
      setState("success");
      reportLookup(given, result);
      if (window.matchMedia("(max-width: 520px)").matches) {
        window.requestAnimationFrame(() => {
          outputRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        });
      }
    } else {
      setError(
        result.error === "category"
          ? "toolErrorCategory"
          : result.error === "out-of-range"
            ? "toolErrorRange"
            : "toolErrorNoInput",
      );
      // A failed press leaves no stale answer behind it.
      setAnswer(null);
      setState("error");
    }
  }

  async function copyResult() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer.plain);
      setActionMessage(t.toolCopied);
    } catch {
      const area = document.createElement("textarea");
      area.value = answer.plain;
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      setActionMessage(copied ? t.toolCopied : "Copy was unavailable. You can save the result as a PDF.");
    }
  }

  async function savePdf() {
    if (!answer) return;
    try {
      await downloadResult(answer);
    } catch {
      setActionMessage("The PDF could not be created. Try again or use Print.");
    }
  }

  async function downloadResult(answer: LookupAnswer) {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const clean = (value: string) =>
      value
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2013\u2014\u00b7]/g, "-")
        .replace(/[^\x00-\xff]/g, "")
        .trim();
    const margin = 48;
    let y = 64;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("Size on Me", margin, y);
    y += 32;
    doc.setFontSize(26);
    doc.text(clean(answer.size), margin, y);
    y += 30;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    for (const raw of answer.plain.split("\n")) {
      const lines = doc.splitTextToSize(clean(raw).length > 0 ? clean(raw) : " ", 500);
      for (const line of lines) {
        if (y > 780) {
          doc.addPage();
          y = 64;
        }
        doc.text(line, margin, y);
        y += 16;
      }
      y += 4;
    }
    doc.save(`size-chart-${clean(answer.size).replace(/\s+/g, "-").toLowerCase()}.pdf`);
  }

  const regionCells = useMemo(() => {
    if (!answer) return [];
    const row = answer.regions;
    return MARKETS.map((market) => {
      const entry = row.find((r) => r.market === market);
      return { market, label: entry ? entry.label : "—", current: market === answer.market };
    });
  }, [answer]);

  return (
    <div className="tool-wrap">
    <section
      className="tool"
      data-capability="size-lookup"
      data-operation="lookup"
      data-state={working ? "working" : state}
      aria-busy={working}
      aria-labelledby="tool-title"
    >
      <div className="tool-head">
        <h2 id="tool-title">{t.toolTitle}</h2>
      </div>

      <div className="tool-body">
        <form className="tool-form" onSubmit={submit} noValidate>
          <div className="field-grid">
            <label className="field">
              <span className="field-label">{t.toolCategory}</span>
              <span className="select-wrap">
                <select
                  name="category"
                  data-tool-input="category"
                  value={fields.category}
                  onChange={(e) => {
                    const next = e.target.value;
                    set("category", next);
                    // A flat garment only reads against a circumference chart:
                    // shoes and rings fall back to the body measurement.
                    const nextCategory = findCategory(next);
                    if (fields.start === FLAT_START && nextCategory && !FLAT_MEASURES.has(nextCategory.measure)) {
                      set("start", "My measurements");
                    }
                    // A ring and a child are read from a measurement, not from a
                    // label the visitor already wears: the inputs that answer
                    // them (inside diameter, circumference, height, age) are the
                    // ones the page promises, so choosing either category opens
                    // them straight away.
                    if (nextCategory && MEASURED_FIRST.has(nextCategory.id) && fields.start !== "My measurements") {
                      set("start", "My measurements");
                    }
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label className="field">
              <span className="field-label">{t.toolShopping}</span>
              <span className="select-wrap">
                <select
                  name="shopping"
                  data-tool-input="shopping"
                  value={fields.shopping}
                  onChange={(e) => set("shopping", e.target.value)}
                >
                  <optgroup label="Countries">
                    {MARKET_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Brands">
                    {BRANDS.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </span>
            </label>

            <label className="field">
              <span className="field-label">{t.toolStart}</span>
              <span className="select-wrap">
                <select
                  name="start"
                  data-tool-input="start"
                  value={fields.start}
                  onChange={(e) => set("start", e.target.value)}
                >
                  <option value="A size I wear">{t.toolStartWorn}</option>
                  <option value="My measurements">{t.toolStartMeasure}</option>
                  {FLAT_MEASURES.has(category.measure) ? (
                    <option value={FLAT_START}>{t.toolStartFlat}</option>
                  ) : null}
                </select>
              </span>
            </label>

            <label className="field">
              <span className="field-label">{t.toolUnits}</span>
              <span className="select-wrap">
                <select
                  name="units"
                  data-tool-input="units"
                  value={fields.units}
                  disabled={category.id === "ring"}
                  onChange={(e) => set("units", e.target.value)}
                >
                  <option value="cm">cm</option>
                  <option value="in">in</option>
                </select>
              </span>
            </label>

            {fields.start === "A size I wear" ? (
            <label className="field">
                <span className="field-label">{t.toolWornSize}</span>
                <input
                  name="wornsize"
                  data-tool-input="wornsize"
                  type="text"
                  inputMode="text"
                  placeholder="US 8"
                  value={fields.wornSize}
                  onChange={(e) => set("wornSize", e.target.value)}
                />
              </label>
            ) : null}


            {fields.start === FLAT_START ? (
              <>
                {category.measure === "bust" ? <label className="field">
                  <span className="field-label">{t.toolFlatBust}</span>
                  <input
                    name="flatbust"
                    data-tool-input="flatbust"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={fields.flatBust}
                    onChange={(e) => set("flatBust", e.target.value)}
                  />
                </label> : null}
                {category.extras.includes("waist") || category.measure === "waist" ? (
                  <label className="field">
                    <span className="field-label">{t.toolFlatWaist}</span>
                    <input
                      name="flatwaist"
                      data-tool-input="flatwaist"
                      type="number"
                      inputMode="decimal"
                      min={1}
                      value={fields.flatWaist}
                      onChange={(e) => set("flatWaist", e.target.value)}
                    />
                  </label>
                ) : null}
                {category.extras.includes("hip") ? (
                  <label className="field">
                    <span className="field-label">{t.toolFlatHip}</span>
                    <input
                      name="flathip"
                      data-tool-input="flathip"
                      type="number"
                      inputMode="decimal"
                      min={1}
                      value={fields.flatHip}
                      onChange={(e) => set("flatHip", e.target.value)}
                    />
                  </label>
                ) : null}
                <p className="tool-hint">{t.toolFlatHint}</p>
              </>
            ) : null}

            {fields.start === "My measurements" ? (
              <>
            {category.measure === "bust" || category.measure === "underband" ? (
              <label className="field">
                <span className="field-label">{category.id === "mens-tops" ? "Chest circumference" : t.toolBust}</span>
                <input
                  name="bust"
                  data-tool-input="bust"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={fields.bust}
                  onChange={(e) => set("bust", e.target.value)}
                />
              </label>
            ) : null}

            {category.measure === "waist" || category.extras.includes("waist") ? (
              <label className="field">
                <span className="field-label">{t.toolWaist}</span>
                <input
                  name="waist"
                  data-tool-input="waist"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={fields.waist}
                  onChange={(e) => set("waist", e.target.value)}
                />
              </label>
            ) : null}

            {category.extras.includes("hip") ? (
              <label className="field">
                <span className="field-label">{t.toolHip}</span>
                <input
                  name="hip"
                  data-tool-input="hip"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={fields.hip}
                  onChange={(e) => set("hip", e.target.value)}
                />
              </label>
            ) : null}

            {category.measure === "foot" ? (
              <label className="field">
                <span className="field-label">{t.toolFoot}</span>
                <input
                  name="footlength"
                  data-tool-input="footlength"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={fields.foot}
                  onChange={(e) => set("foot", e.target.value)}
                />
              </label>
            ) : null}

            {category.measure === "height" ? (
              <label className="field">
                <span className="field-label">{t.toolHeight}</span>
                <input name="height" data-tool-input="height" type="number" inputMode="decimal" min={1} value={fields.height} onChange={(e) => set("height", e.target.value)} />
              </label>
            ) : null}

            {category.id === "ring" ? (
              <>
                <label className="field">
                  <span className="field-label">{t.toolRingDiameter}</span>
                  <input name="diameter" data-tool-input="diameter" type="number" inputMode="decimal" min={1} value={fields.diameter} onChange={(e) => set("diameter", e.target.value)} />
                </label>
                <label className="field">
                  <span className="field-label">Inside circumference (mm)</span>
                  <input name="circumference" data-tool-input="circumference" type="number" inputMode="decimal" min={1} value={fields.circumference} onChange={(e) => set("circumference", e.target.value)} />
                </label>
                <p className="field-hint">Either measure works: across the inside of the ring for the diameter, or a strip of paper round the inside for the circumference.</p>
              </>
            ) : null}

            {category.id === "kids-clothing" ? (
              <label className="field">
                <span className="field-label">{t.toolChildAge}</span>
                <input name="age" data-tool-input="age" type="number" inputMode="decimal" min={0} value={fields.age} onChange={(e) => set("age", e.target.value)} />
              </label>
            ) : null}

            {extraField ? (
              <label className="field">
                <span className="field-label">{t[extraField.label]}</span>
                <input
                  name={extraField.key}
                  data-tool-input={extraField.key}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={fields[extraField.key]}
                  onChange={(e) => set(extraField.key, e.target.value)}
                />
              </label>
            ) : null}
              </>
            ) : null}
          </div>

          <div className="tool-actions">
            <button
              disabled={working}
              aria-busy={working} type="submit" className="btn btn-primary" data-jtbd-action="lookup">
              {working ? t.toolWorking : t.toolStartAction}
            </button>
            <button
              type="button"
              className="btn-quiet"
              data-shipsite-example
              onClick={resetToSample}
            >
              {edited ? t.toolBackToSample : t.toolLoadSample}
            </button>
          </div>

          <p className="tool-credit" data-shipsite-example-credit>
            {t.toolSampleCredit}
          </p>
        </form>

        <div className="tool-answer" data-tool-output ref={outputRef} aria-live="polite">
        {working ? (
          <div
            className="tool-working"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t.toolWorking}
            aria-valuetext={t.toolWorking}
            data-tool-working
          >
            <p className="tool-working-text">{t.toolWorking}</p>
            <span className="tool-working-bar" />
          </div>
        ) : null}
          {error && !working ? (
            <div className="answer-error" role="alert">
              <p className="answer-error-text">{t[error]}</p>
              <p className="answer-error-fix">{t.toolFixIt}</p>
            </div>
          ) : null}

          {answer && !working ? (
            <>
              <div className="answer-top">
                <p className="answer-eyebrow">{t.toolYourSize}</p>
                <p className="answer-size" data-answer-size>
                  {answer.size}
                </p>
                <p className="answer-chips">
                  {answer.sizeLabel ? <span className="answer-label">{answer.sizeLabel}</span> : null}
                  {isSample ? <span className="chip chip-sample">Sample</span> : null}
                </p>
              </div>

              <ul className="answer-conclusions">
                {answer.conclusions.map((c) => (
                  <li key={c.label} className={c.emphasis ? "is-emphasis" : undefined}>
                    {c.text}
                  </li>
                ))}
              </ul>

              <div className="answer-regions" aria-label={t.toolRegions}>
                {regionCells.map((cell) => (
                  <div key={cell.market} className={cell.current ? "region is-current" : "region"}>
                    <span className="region-market">{cell.market}</span>
                    <span className="region-value">{cell.label}</span>
                  </div>
                ))}
              </div>

              <table className="answer-chart">
                <caption>{answer.chart.heading}</caption>
                <thead>
                  <tr>
                    {answer.chart.columns.map((c) => (
                      <th key={c} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {answer.chart.rows.map((row, index) => (
                    <tr key={index} className={row.match ? "is-match" : undefined}>
                      {row.cells.map((cell, i) =>
                        i === 0 ? (
                          <th key={i} scope="row">
                            {cell}
                          </th>
                        ) : (
                          <td key={i}>{cell}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              {answer.brand ? (
                <div className="answer-brand">
                  <p className="answer-brand-title">{t.toolBrand}</p>
                  <p>{answer.brand.note}</p>
                  <p className="answer-source">
                    <a href={answer.brand.sourceUrl} rel="noopener noreferrer">
                      {answer.brand.sourceLabel}
                    </a>
                    , read {answer.brand.checkedAt}
                  </p>
                </div>
              ) : null}

              <div className="answer-method">
                <p className="answer-brand-title">{t.toolMethod}</p>
                <ul>
                  {answer.method.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>

              <div className="answer-actions">
                <button ref={copyRef} type="button" className="btn btn-secondary" onClick={copyResult}>
                  {t.toolCopy}
                </button>
                <button type="button" className="btn-quiet" onClick={savePdf}>
                  {t.toolPdf}
                </button>
                <button type="button" className="btn-quiet" onClick={() => window.print()}>
                  {t.toolPrint}
                </button>
                <span className="lookup-action-status" role="status">{actionMessage}</span>
              </div>
            </>
          ) : (
            <p className="answer-empty">{t.toolResultEmpty}</p>
          )}
        </div>
      </div>

      {answer && !working && phone && stickyOn ? (
        <div className="tool-sticky" data-tool-sticky>
          <span className="tool-sticky-size">
            <span className="tool-sticky-label">{t.toolYourSize}</span>
            <span data-sticky-size>{answer.size}</span>
          </span>
          <button type="button" className="btn btn-secondary" onClick={copyResult}>
            {t.toolCopy}
          </button>
        </div>
      ) : null}
    </section>
    <p className="tool-note">
      {t.toolLede} {t.toolMeasureHint}
    </p>
    </div>
  );
}

export default SizeLookupTool;
