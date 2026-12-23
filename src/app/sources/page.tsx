import metrics from "../../../public/data/metrics.json";

export default function SourcesPage() {
  const pbs = metrics.inventory.pbs;
  const wfp = metrics.inventory.wfp;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Sources and method</h1>
        <p className="mt-2 max-w-3xl text-[var(--muted)]">
          Every price in the app comes from a file downloaded for this project. Derived
          figures — percent changes, z-scores, and forecast errors — are computed from
          those prices.
        </p>
      </div>

      <section className="card space-y-3 p-5 leading-7">
        <h2 className="font-serif text-2xl">Pakistan Bureau of Statistics SPI</h2>
        <p>
          Source:{" "}
          <a className="underline" href="https://www.pbs.gov.pk/price-statistics/">
            PBS Price Statistics
          </a>
          . Weekly annexure Excel files named in <code>data/raw/pbs-spi/MANIFEST.json</code>.
        </p>
        <p>
          Licence: PBS data dissemination policy treats aggregate price tables as open
          government data. Reuse requires attribution, a note that figures were rearranged,
          and no claim of official endorsement. See{" "}
          <a className="underline" href="https://www.pbs.gov.pk/data-dissemination/">
            pbs.gov.pk/data-dissemination
          </a>
          .
        </p>
        <p>
          Parsed coverage: {pbs.weeks} weekly annexures from {pbs.first_week} to{" "}
          {pbs.last_week}, {pbs.items} items, 17 cities plus the published national
          average, {pbs.parsed_rows.toLocaleString("en-PK")} city-item rows, of which{" "}
          {pbs.rows_with_average_price.toLocaleString("en-PK")} have an average price.
        </p>
      </section>

      <section className="card space-y-3 p-5 leading-7">
        <h2 className="font-serif text-2xl">WFP food prices on HDX</h2>
        <p>
          Source:{" "}
          <a className="underline" href="https://data.humdata.org/dataset/wfp-food-prices-for-pakistan">
            Pakistan — Food Prices
          </a>
          . Licence: Creative Commons Attribution for Intergovernmental Organisations (CC
          BY-IGO).
        </p>
        <p>
          Downloaded price rows: {wfp.source_price_rows.toLocaleString("en-PK")}. Food
          retail rows used on the long-run page:{" "}
          {wfp.food_retail_rows_with_price.toLocaleString("en-PK")}. Dates run from{" "}
          {wfp.first_date} to {wfp.last_date}.
        </p>
      </section>

      <section className="card space-y-3 p-5 leading-7">
        <h2 className="font-serif text-2xl">What this app does not do</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>It does not fill missing weeks or missing city prices.</li>
          <li>It does not present the spike rule as a PBS statistic.</li>
          <li>It does not claim the forecast beat a naive baseline on the held-out slice.</li>
          <li>It is not an official publication of PBS or WFP.</li>
        </ul>
      </section>
    </div>
  );
}
