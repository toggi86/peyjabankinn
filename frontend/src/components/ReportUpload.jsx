import { useState } from "react";
import { useTranslation } from "react-i18next";
import api from "../api/client";

/** Staff send IHF's match reports, one or more at a time, to fill in the players' statistics. */
export default function ReportUpload() {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState([]);

  const send = async (event) => {
    const input = event.target;
    const files = [...input.files];
    setBusy(true);
    setResults([]);
    for (const file of files) {
      const body = new FormData();
      body.append("file", file);
      let result;
      try {
        const res = await api.post("match-reports/", body);
        result = { ok: true, text: t("report.saved", res.data) };
      } catch (err) {
        console.error(err.response?.data || err.message);
        const key = `report.${err.response?.data?.error}`;
        result = { ok: false, text: `${file.name}: ${t(i18n.exists(key) ? key : "report.failed")}` };
      }
      setResults((prev) => [...prev, result]);
    }
    input.value = ""; // so that the same file can be chosen again
    setBusy(false);
  };

  return (
    <section className="mt-8 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold text-gray-900">{t("report.title")}</h2>
      <p className="mb-3 text-sm text-gray-600">{t("report.help")}</p>
      <label
        className={`flex min-h-12 items-center justify-center rounded-lg border-2 border-blue-600 px-4 font-semibold text-blue-600 transition focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 ${
          busy ? "opacity-60" : "cursor-pointer hover:bg-blue-50"
        }`}
      >
        {t(busy ? "report.reading" : "report.choose")}
        <input type="file" accept="application/pdf,.pdf" multiple disabled={busy} onChange={send} className="sr-only" />
      </label>
      <ul aria-live="polite" className="mt-3 space-y-1 text-sm">
        {results.map(({ ok, text }, i) => (
          <li key={i} className={`break-words ${ok ? "text-gray-900" : "text-red-700"}`}>
            <span aria-hidden="true">{ok ? "✓" : "✕"}</span> {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
