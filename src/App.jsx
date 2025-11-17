import React, { useEffect, useState, useMemo } from "react";

// TripExpenseManager
// Single-file React component (default export) built with Tailwind CSS utility classes.
// Features:
// - Add/Edit/Delete expenses
// - Categories (travel, rent, medical, groceries, other)
// - Amount in INR (displayed with ₹)
// - Tabs: Log, Dashboard, Categories, Export
// - Interconnected pages and editable entries
// - Persistent in localStorage
// - Simple charts using recharts

import {
  PieChart,
  Pie,
  Cell,
  Tooltip as ReTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

const STORAGE_KEY = "trip_expenses_v1";
const CATEGORIES = [
  { id: "travel", name: "Travel" },
  { id: "rent", name: "Rent" },
  { id: "medical", name: "Medical" },
  { id: "grocery", name: "Groceries" },
  { id: "other", name: "Other" },
];
const COLORS = ["#4F46E5", "#06B6D4", "#10B981", "#F59E0B", "#EF4444"];

function formatINR(n) {
  if (n == null || isNaN(n)) return "₹0";
  // Simple INR formatting
  return (
    "₹" +
    Number(n)
      .toFixed(0)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  );
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export default function TripExpenseManager() {
  const [tab, setTab] = useState("log");
  const [expenses, setExpenses] = useState([]);
  const [filterMonth, setFilterMonth] = useState("all");
  const [query, setQuery] = useState("");

  // Form state
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: "travel",
    amount: "",
    note: "",
    tags: "",
  });

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setExpenses(JSON.parse(raw));
      } catch (e) {
        console.error("Failed parse storage", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }, [expenses]);

  function resetForm() {
    setForm({ date: new Date().toISOString().slice(0, 10), category: "travel", amount: "", note: "", tags: "" });
    setEditing(null);
  }

  function handleAddOrUpdate(e) {
    e.preventDefault();
    const amt = parseFloat(String(form.amount).replace(/[^0-9.-]+/g, ""));
    if (isNaN(amt) || amt <= 0) {
      alert("Please enter a valid amount greater than 0");
      return;
    }
    const entry = {
      id: editing ? editing.id : uid(),
      date: form.date,
      category: form.category,
      amount: Math.round(amt),
      note: form.note || "",
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setExpenses((s) => {
      if (editing) {
        return s.map((x) => (x.id === editing.id ? entry : x));
      }
      return [entry, ...s];
    });
    resetForm();
    setTab("log");
  }

  function handleEdit(entry) {
    setEditing(entry);
    setForm({ date: entry.date, category: entry.category, amount: String(entry.amount), note: entry.note, tags: (entry.tags || []).join(", ") });
    setTab("log");
    // scroll to form
    setTimeout(() => {
      const el = document.getElementById("expense-form");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }, 200);
  }

  function handleDelete(id) {
    if (!confirm("Delete this entry?")) return;
    setExpenses((s) => s.filter((e) => e.id !== id));
  }

  function importJSON(text) {
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("Expected an array of entries");
      // basic validation
      const mapped = parsed.map((p) => ({ ...p, id: p.id || uid() }));
      setExpenses((s) => [...mapped, ...s]);
      alert("Imported " + mapped.length + " entries");
    } catch (e) {
      alert("Import failed: " + e.message);
    }
  }

  const months = useMemo(() => {
    const set = new Set();
    expenses.forEach((e) => set.add(e.date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [expenses]);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (filterMonth !== "all" && e.date.slice(0, 7) !== filterMonth) return false;
      if (query) {
        const q = query.toLowerCase();
        if (!e.note.toLowerCase().includes(q) && !(e.tags || []).join(",").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [expenses, filterMonth, query]);

  const totals = useMemo(() => {
    const total = filtered.reduce((s, e) => s + (e.amount || 0), 0);
    const byCat = {};
    CATEGORIES.forEach((c) => (byCat[c.id] = 0));
    filtered.forEach((e) => {
      if (!byCat[e.category]) byCat[e.category] = 0;
      byCat[e.category] += e.amount || 0;
    });
    return { total, byCat };
  }, [filtered]);

  const pieData = useMemo(() => {
    return Object.entries(totals.byCat).map(([k, v], i) => ({ name: (CATEGORIES.find((c) => c.id === k) || { name: k }).name, value: v, color: COLORS[i % COLORS.length] }));
  }, [totals]);

  const monthlySeries = useMemo(() => {
    const map = {};
    expenses.forEach((e) => {
      const m = e.date.slice(0, 7);
      map[m] = (map[m] || 0) + (e.amount || 0);
    });
    return Object.entries(map).map(([k, v]) => ({ month: k, amount: v })).sort((a, b) => a.month.localeCompare(b.month));
  }, [expenses]);

  function exportCSV() {
    const header = ["id,date,category,amount,note,tags,createdAt,updatedAt"].join("\n");
    const rows = expenses.map((e) => `${e.id},${e.date},${e.category},${e.amount},"${(e.note || "").replace(/\"/g, '""')}","${(e.tags||[]).join(";")}",${e.createdAt},${e.updatedAt}`);
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trip_expenses.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Trip Expense Manager</h1>
            <p className="text-sm text-gray-600">INR-ready, editable entries, dashboard & connected pages</p>
          </div>
          <nav className="space-x-2">
            <button onClick={() => setTab("log")} className={`px-3 py-1 rounded ${tab === "log" ? "bg-indigo-600 text-white" : "bg-white border"}`}>Log</button>
            <button onClick={() => setTab("dashboard")} className={`px-3 py-1 rounded ${tab === "dashboard" ? "bg-indigo-600 text-white" : "bg-white border"}`}>Dashboard</button>
            <button onClick={() => setTab("categories")} className={`px-3 py-1 rounded ${tab === "categories" ? "bg-indigo-600 text-white" : "bg-white border"}`}>Categories</button>
            <button onClick={() => setTab("export")} className={`px-3 py-1 rounded ${tab === "export" ? "bg-indigo-600 text-white" : "bg-white border"}`}>Export</button>
          </nav>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2">
            {tab === "log" && (
              <div>
                <form id="expense-form" className="bg-white p-4 rounded shadow mb-4" onSubmit={handleAddOrUpdate}>
                  <div className="flex gap-3 flex-wrap">
                    <div className="flex-1 min-w-[160px]">
                      <label className="block text-sm font-medium text-gray-700">Date</label>
                      <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className="mt-1 block w-full border rounded px-2 py-1" required />
                    </div>
                    <div className="flex-1 min-w-[160px]">
                      <label className="block text-sm font-medium text-gray-700">Category</label>
                      <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="mt-1 block w-full border rounded px-2 py-1">
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-[160px]">
                      <label className="block text-sm font-medium text-gray-700">Amount (INR)</label>
                      <input value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} placeholder="e.g. 1500" className="mt-1 block w-full border rounded px-2 py-1" required />
                    </div>
                    <div className="flex-1 min-w-[160px]">
                      <label className="block text-sm font-medium text-gray-700">Tags (comma)</label>
                      <input value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} className="mt-1 block w-full border rounded px-2 py-1" />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-sm font-medium text-gray-700">Note</label>
                    <textarea value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} className="mt-1 block w-full border rounded px-2 py-1" rows={2} />
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded">{editing ? "Update" : "Add"} Expense</button>
                    <button type="button" onClick={resetForm} className="px-4 py-2 border rounded">Clear</button>
                    <div className="ml-auto text-sm text-gray-500 self-center">Total shown: <strong>{formatINR(totals.total)}</strong></div>
                  </div>
                </form>

                <div className="bg-white rounded shadow p-3">
                  <div className="flex items-center gap-3 mb-3">
                    <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} className="border rounded px-2 py-1">
                      <option value="all">All months</option>
                      {months.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <input placeholder="Search notes or tags" value={query} onChange={(e) => setQuery(e.target.value)} className="border rounded px-2 py-1 flex-1" />
                    <button onClick={() => { setQuery(""); setFilterMonth("all"); }} className="px-2 py-1 border rounded">Reset</button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-sm text-gray-600">
                          <th className="p-2">Date</th>
                          <th className="p-2">Category</th>
                          <th className="p-2">Note</th>
                          <th className="p-2">Tags</th>
                          <th className="p-2">Amount</th>
                          <th className="p-2">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.length === 0 && (
                          <tr><td colSpan={6} className="p-4 text-center text-gray-500">No entries</td></tr>
                        )}
                        {filtered.map((e) => (
                          <tr key={e.id} className="border-t">
                            <td className="p-2 align-top text-sm">{e.date}</td>
                            <td className="p-2 align-top text-sm">{(CATEGORIES.find((c) => c.id === e.category) || { name: e.category }).name}</td>
                            <td className="p-2 align-top text-sm">{e.note}</td>
                            <td className="p-2 align-top text-sm">{(e.tags||[]).join(", ")}</td>
                            <td className="p-2 align-top text-sm"><strong>{formatINR(e.amount)}</strong></td>
                            <td className="p-2 align-top text-sm space-x-2">
                              <button onClick={() => handleEdit(e)} className="px-2 py-1 border rounded text-sm">Edit</button>
                              <button onClick={() => handleDelete(e.id)} className="px-2 py-1 border rounded text-sm">Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "dashboard" && (
              <div className="bg-white rounded shadow p-4">
                <h2 className="text-lg font-semibold mb-2">Dashboard</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div className="p-4 rounded border">
                    <div className="text-sm text-gray-500">Total (filtered)</div>
                    <div className="text-2xl font-bold">{formatINR(totals.total)}</div>
                    <div className="text-sm text-gray-600 mt-1">Entries: {filtered.length}</div>
                  </div>

                  <div className="p-4 rounded border col-span-2">
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={monthlySeries}>
                          <XAxis dataKey="month" />
                          <YAxis />
                          <TooltipWrapper />
                          <Bar dataKey="amount" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="text-sm text-gray-600 mt-2">Monthly totals</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded border">
                    <h3 className="text-sm font-medium mb-2">Category breakdown</h3>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                          <Pie dataKey="value" data={pieData} outerRadius={70} label>
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <ReTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-4 rounded border">
                    <h3 className="text-sm font-medium mb-2">Recent entries</h3>
                    <ul>
                      {expenses.slice(0, 8).map((e) => (
                        <li key={e.id} className="py-2 border-b text-sm flex justify-between"><div><strong>{formatINR(e.amount)}</strong> · {e.date} · {(CATEGORIES.find((c) => c.id === e.category) || { name: e.category }).name}<div className="text-xs text-gray-500">{e.note}</div></div><div className="text-xs text-gray-400">{(e.tags||[]).join(", ")}</div></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {tab === "categories" && (
              <div className="bg-white rounded shadow p-4">
                <h2 className="text-lg font-semibold mb-2">Categories</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {CATEGORIES.map((c, i) => (
                    <div key={c.id} className="p-3 border rounded flex justify-between items-center">
                      <div>
                        <div className="font-medium">{c.name}</div>
                        <div className="text-sm text-gray-500">Amount: <strong>{formatINR(totals.byCat[c.id] || 0)}</strong></div>
                      </div>
                      <div className="text-sm"> <button onClick={() => { setForm((f) => ({ ...f, category: c.id })); setTab("log"); }} className="px-2 py-1 border rounded">Add to {c.name}</button></div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "export" && (
              <div className="bg-white rounded shadow p-4">
                <h2 className="text-lg font-semibold mb-2">Export & Import</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 border rounded">
                    <div className="mb-2">Export your data</div>
                    <div className="flex gap-2">
                      <button onClick={() => { navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(expenses)).then(() => alert("JSON copied to clipboard")); }} className="px-3 py-1 border rounded">Copy JSON</button>
                      <button onClick={exportCSV} className="px-3 py-1 border rounded">Download CSV</button>
                      <button onClick={() => { localStorage.clear(); setExpenses([]); alert("Local data cleared (this is permanent)"); }} className="px-3 py-1 border rounded text-red-600">Clear local</button>
                    </div>
                  </div>

                  <div className="p-3 border rounded">
                    <div className="mb-2">Import (paste JSON array of entries)</div>
                    <ImportBox onImport={importJSON} />
                  </div>
                </div>
              </div>
            )}
          </section>

          <aside className="lg:col-span-1">
            <div className="bg-white rounded shadow p-4 mb-4">
              <div className="text-sm text-gray-500">Quick actions</div>
              <div className="mt-2 grid gap-2">
                <button onClick={() => { setForm((f) => ({ ...f, category: "medical" })); setTab("log"); }} className="px-3 py-2 border rounded text-sm text-left">Add Medical Expense</button>
                <button onClick={() => { setForm((f) => ({ ...f, category: "travel" })); setTab("log"); }} className="px-3 py-2 border rounded text-sm text-left">Add Travel Expense</button>
                <button onClick={() => { setForm((f) => ({ ...f, category: "rent" })); setTab("log"); }} className="px-3 py-2 border rounded text-sm text-left">Add Rent</button>
              </div>
            </div>

            <div className="bg-white rounded shadow p-4">
              <div className="text-sm text-gray-500">Summary</div>
              <div className="mt-2 text-lg font-bold">{formatINR(totals.total)}</div>
              <div className="mt-2 text-sm text-gray-600">By category</div>
              <ul className="mt-2">
                {CATEGORIES.map((c, i) => (
                  <li key={c.id} className="flex justify-between text-sm py-1"><span>{c.name}</span><span>{formatINR(totals.byCat[c.id] || 0)}</span></li>
                ))}
              </ul>
            </div>
          </aside>
        </main>

        <footer className="mt-6 text-center text-sm text-gray-500">Trip Expense Manager — local only (data stored in your browser). Export anytime to backup.</footer>
      </div>
    </div>
  );
}

function TooltipWrapper() {
  return (
    <ReTooltip formatter={(value) => [formatINR(value), "Amount"]} />
  );
}

function ImportBox({ onImport }) {
  const [text, setText] = useState("");
  return (
    <div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder='Paste JSON here (array of entries)' className="w-full border rounded p-2 h-32" />
      <div className="mt-2 flex gap-2">
        <button onClick={() => onImport(text)} className="px-3 py-1 border rounded">Import</button>
        <button onClick={() => { setText(""); }} className="px-3 py-1 border rounded">Clear</button>
      </div>
    </div>
  );
}
