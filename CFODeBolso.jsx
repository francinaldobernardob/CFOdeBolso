import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  LayoutDashboard, Receipt, PiggyBank, Landmark, Target, Plus, Trash2,
  Sparkles, TrendingUp, TrendingDown, Loader2, Wallet, ChevronDown, X
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

/* ---------------------------------------------------------------
   TOKENS — identidade "livro-razão de bolso"
--------------------------------------------------------------- */
const C = {
  ink: "#0F1B2D",
  inkSoft: "#16243A",
  inkLine: "#28394F",
  paper: "#F7F4EC",
  paperDim: "#EDE6D4",
  paperLine: "#DCD2B8",
  brass: "#B8935A",
  brassLight: "#D8B77E",
  brassDark: "#8C6B3C",
  forest: "#2F6F4F",
  forestBg: "#E4EEE7",
  rust: "#B34A3C",
  rustBg: "#F5E5E1",
  textInk: "#1B2431",
  textMuted: "#7A7461",
  textOnInk: "#EDE6D4",
};

const FONTS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
`;

const CATEGORIAS_DESPESA = ["Moradia", "Alimentação", "Transporte", "Saúde", "Educação", "Lazer", "Vestuário", "Assinaturas", "Outros"];
const CATEGORIAS_RECEITA = ["Salário", "Investimentos", "Outros"];
const FORMAS = ["Dinheiro", "Débito", "Crédito", "Pix", "Transferência"];
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const uid = () => Math.random().toString(36).slice(2, 10);

const fmtBRL = (v) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);

const fmtPct = (v) => `${((v || 0) * 100).toFixed(1)}%`;

const todayISO = () => new Date().toISOString().slice(0, 10);

/* ---------------------------------------------------------------
   SEED DATA — mesmos exemplos da planilha, pra continuidade
--------------------------------------------------------------- */
const seedData = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return {
    transactions: [
      { id: uid(), date: `${y}-${m}-01`, description: "Salário mensal", category: "Salário", type: "Receita", value: 6500, method: "Transferência" },
      { id: uid(), date: `${y}-${m}-03`, description: "Aluguel", category: "Moradia", type: "Despesa", value: 1800, method: "Transferência" },
      { id: uid(), date: `${y}-${m}-05`, description: "Supermercado", category: "Alimentação", type: "Despesa", value: 620.5, method: "Débito" },
      { id: uid(), date: `${y}-${m}-08`, description: "Combustível", category: "Transporte", type: "Despesa", value: 250, method: "Crédito" },
      { id: uid(), date: `${y}-${m}-12`, description: "Academia", category: "Saúde", type: "Despesa", value: 120, method: "Pix" },
    ],
    budgets: { Moradia: 1800, "Alimentação": 900, Transporte: 400, "Saúde": 300, "Educação": 200, Lazer: 300, "Vestuário": 150, "Assinaturas": 100, Outros: 200 },
    assets: [
      { id: uid(), name: "Conta corrente", type: "Liquidez", value: 3200 },
      { id: uid(), name: "Reserva de emergência", type: "Renda Fixa", value: 12000 },
      { id: uid(), name: "Tesouro Direto", type: "Renda Fixa", value: 5500 },
      { id: uid(), name: "Ações / ETFs", type: "Renda Variável", value: 4300 },
    ],
    debts: [
      { id: uid(), name: "Financiamento do carro", type: "Financiamento", value: 8500 },
      { id: uid(), name: "Cartão de crédito", type: "Rotativo", value: 450 },
    ],
    goals: [
      { id: uid(), name: "Reserva de emergência (6 meses)", target: 20000, current: 12000, deadline: `${y + 1}-12-31` },
      { id: uid(), name: "Viagem de férias", target: 6000, current: 1500, deadline: `${y + 1}-01-15` },
    ],
  };
};

/* ---------------------------------------------------------------
   STORAGE
--------------------------------------------------------------- */
async function loadData() {
  try {
    const res = await window.storage.get("cfo-data");
    if (res && res.value) return JSON.parse(res.value);
  } catch (e) {
    /* no data yet */
  }
  return null;
}
async function saveData(data) {
  try {
    await window.storage.set("cfo-data", JSON.stringify(data));
  } catch (e) {
    console.error("Falha ao salvar", e);
  }
}

/* ---------------------------------------------------------------
   PRIMITIVES
--------------------------------------------------------------- */
function LedgerTab({ icon: Icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        fontFamily: "'Inter', sans-serif",
        fontSize: 13,
        fontWeight: 600,
        letterSpacing: 0.3,
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "10px 16px",
        background: active ? C.paper : "transparent",
        color: active ? C.textInk : C.textOnInk,
        border: "none",
        borderRadius: "10px 10px 0 0",
        cursor: "pointer",
        opacity: active ? 1 : 0.65,
        transform: active ? "translateY(0)" : "translateY(2px)",
        transition: "all 0.15s ease",
        whiteSpace: "nowrap",
      }}
    >
      <Icon size={15} strokeWidth={2.2} />
      {label}
    </button>
  );
}

function KPICard({ label, value, sub, tone }) {
  const toneColor = tone === "up" ? C.forest : tone === "down" ? C.rust : C.brassDark;
  return (
    <div
      style={{
        background: C.paper,
        border: `1px solid ${C.paperLine}`,
        borderRadius: 10,
        padding: "16px 18px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: toneColor }} />
      <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: "uppercase", color: C.textMuted, marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 22, fontWeight: 600, color: C.textInk, lineHeight: 1.2 }}>
        {value}
      </div>
      {sub && <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, color: toneColor, marginTop: 4, fontWeight: 600 }}>{sub}</div>}
    </div>
  );
}

function SectionTitle({ children, right }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14, borderBottom: `1px solid ${C.paperLine}`, paddingBottom: 10 }}>
      <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 19, fontWeight: 600, color: C.textInk, margin: 0 }}>{children}</h2>
      {right}
    </div>
  );
}

function IconBtn({ onClick, title, danger }) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        border: "none",
        background: "transparent",
        color: danger ? C.rust : C.textMuted,
        cursor: "pointer",
        padding: 6,
        borderRadius: 6,
        display: "flex",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = danger ? C.rustBg : C.paperDim)}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <Trash2 size={15} />
    </button>
  );
}

const inputStyle = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 13,
  padding: "8px 10px",
  border: `1px solid ${C.paperLine}`,
  borderRadius: 7,
  background: "#fff",
  color: C.textInk,
  outline: "none",
  width: "100%",
};

const labelStyle = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 10.5,
  fontWeight: 600,
  color: C.textMuted,
  textTransform: "uppercase",
  letterSpacing: 0.4,
  marginBottom: 4,
  display: "block",
};

/* ---------------------------------------------------------------
   PAINEL
--------------------------------------------------------------- */
function Painel({ data, month, year, setMonth, setYear, netWorth, onAskCFO, aiState }) {
  const monthTx = data.transactions.filter((t) => {
    const d = new Date(t.date + "T00:00:00");
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  });
  const receita = monthTx.filter((t) => t.type === "Receita").reduce((s, t) => s + Number(t.value), 0);
  const despesa = monthTx.filter((t) => t.type === "Despesa").reduce((s, t) => s + Number(t.value), 0);
  const saldo = receita - despesa;
  const taxa = receita > 0 ? saldo / receita : 0;

  const orcadoTotal = Object.values(data.budgets).reduce((s, v) => s + Number(v || 0), 0);

  const chartData = useMemo(() => {
    return MESES.map((label, idx) => {
      const mtx = data.transactions.filter((t) => {
        const d = new Date(t.date + "T00:00:00");
        return d.getMonth() === idx && d.getFullYear() === year;
      });
      return {
        mes: label,
        Receita: mtx.filter((t) => t.type === "Receita").reduce((s, t) => s + Number(t.value), 0),
        Despesa: mtx.filter((t) => t.type === "Despesa").reduce((s, t) => s + Number(t.value), 0),
      };
    });
  }, [data.transactions, year]);

  return (
    <div>
      <SectionTitle
        right={
          <div style={{ display: "flex", gap: 8 }}>
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontFamily: "'IBM Plex Mono', monospace" }}>
              {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontFamily: "'IBM Plex Mono', monospace" }}>
              {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        }
      >
        Painel do mês
      </SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 22 }}>
        <KPICard label="Receita" value={fmtBRL(receita)} tone="up" />
        <KPICard label="Despesa" value={fmtBRL(despesa)} tone="down" sub={orcadoTotal ? `Orçado ${fmtBRL(orcadoTotal)}` : null} />
        <KPICard label="Saldo" value={fmtBRL(saldo)} tone={saldo >= 0 ? "up" : "down"} />
        <KPICard label="Taxa de poupança" value={fmtPct(taxa)} tone={taxa >= 0.2 ? "up" : taxa >= 0 ? "neutral" : "down"} />
        <KPICard label="Patrimônio líquido" value={fmtBRL(netWorth)} tone="neutral" />
      </div>

      <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, padding: "16px 12px 8px", marginBottom: 22 }}>
        <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 600, letterSpacing: 0.5, textTransform: "uppercase", color: C.textMuted, marginBottom: 10, paddingLeft: 8 }}>
          Receita x Despesa — {year}
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} margin={{ top: 0, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke={C.paperLine} vertical={false} />
            <XAxis dataKey="mes" tick={{ fontSize: 10.5, fontFamily: "IBM Plex Mono", fill: C.textMuted }} axisLine={{ stroke: C.paperLine }} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono", fill: C.textMuted }} axisLine={false} tickLine={false} width={46} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v) => fmtBRL(v)} contentStyle={{ fontFamily: "Inter", fontSize: 12, borderRadius: 8, border: `1px solid ${C.paperLine}` }} />
            <Legend wrapperStyle={{ fontFamily: "Inter", fontSize: 12 }} />
            <Bar dataKey="Receita" fill={C.forest} radius={[3, 3, 0, 0]} />
            <Bar dataKey="Despesa" fill={C.rust} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <CFOOpinionPanel onAsk={onAskCFO} state={aiState} />
    </div>
  );
}

/* ---------------------------------------------------------------
   PARECER DO CFO (IA)
--------------------------------------------------------------- */
function CFOOpinionPanel({ onAsk, state }) {
  return (
    <div style={{ background: C.ink, borderRadius: 12, padding: 20, position: "relative", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: state.text ? 14 : 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Sparkles size={17} color={C.brassLight} />
          <span style={{ fontFamily: "'Fraunces', serif", fontSize: 17, fontWeight: 600, color: C.textOnInk }}>Parecer do CFO</span>
        </div>
        <button
          onClick={onAsk}
          disabled={state.loading}
          style={{
            fontFamily: "'Inter', sans-serif",
            fontSize: 12.5,
            fontWeight: 600,
            padding: "8px 14px",
            borderRadius: 7,
            border: `1px solid ${C.brass}`,
            background: state.loading ? "transparent" : C.brass,
            color: state.loading ? C.brassLight : C.ink,
            cursor: state.loading ? "default" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          {state.loading ? <Loader2 size={14} className="cfo-spin" /> : null}
          {state.loading ? "Analisando..." : state.text ? "Atualizar parecer" : "Pedir parecer"}
        </button>
      </div>

      {!state.text && !state.loading && (
        <p style={{ fontFamily: "'Inter', sans-serif", fontSize: 13, color: "#9BA8BC", margin: 0, lineHeight: 1.5 }}>
          Peça uma leitura direta das suas finanças do mês: onde você está bem, onde está no vermelho, e o que ajustar.
        </p>
      )}

      {state.error && (
        <p style={{ fontFamily: "'Inter', sans-serif", fontSize: 13, color: "#E8A093", margin: 0 }}>{state.error}</p>
      )}

      {state.text && (
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div className="stamp-badge" style={{
            flexShrink: 0, width: 92, height: 92, borderRadius: "50%",
            border: `3px double ${C.brass}`, display: "flex", alignItems: "center", justifyContent: "center",
            transform: "rotate(-8deg)", color: C.brassLight, fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 9.5, fontWeight: 600, textAlign: "center", letterSpacing: 0.5, padding: 6,
          }}>
            PARECER<br />CFO DE<br />BOLSO
          </div>
          <p style={{ fontFamily: "'Inter', sans-serif", fontSize: 13.5, color: C.textOnInk, lineHeight: 1.65, margin: 0, flex: 1, minWidth: 220, whiteSpace: "pre-wrap" }}>
            {state.text}
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   LANÇAMENTOS
--------------------------------------------------------------- */
function Lancamentos({ data, setData }) {
  const [form, setForm] = useState({ date: todayISO(), description: "", category: "Outros", type: "Despesa", value: "", method: "Pix" });

  const addTx = () => {
    if (!form.description || !form.value) return;
    setData((d) => ({ ...d, transactions: [{ id: uid(), ...form, value: Number(form.value) }, ...d.transactions] }));
    setForm({ date: todayISO(), description: "", category: "Outros", type: "Despesa", value: "", method: "Pix" });
  };
  const removeTx = (id) => setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }));

  const sorted = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date));
  const catOptions = form.type === "Receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;

  return (
    <div>
      <SectionTitle>Lançamentos</SectionTitle>

      <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, padding: 14, marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 10 }}>
          <div>
            <label style={labelStyle}>Data</label>
            <input type="date" style={inputStyle} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <label style={labelStyle}>Descrição</label>
            <input style={inputStyle} placeholder="Ex: Supermercado" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label style={labelStyle}>Tipo</label>
            <select style={inputStyle} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, category: e.target.value === "Receita" ? CATEGORIAS_RECEITA[0] : CATEGORIAS_DESPESA[0] })}>
              <option>Despesa</option>
              <option>Receita</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Categoria</label>
            <select style={inputStyle} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {catOptions.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Valor (R$)</label>
            <input type="number" step="0.01" style={inputStyle} placeholder="0,00" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          </div>
          <div>
            <label style={labelStyle}>Forma</label>
            <select style={inputStyle} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {FORMAS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
        </div>
        <button onClick={addTx} style={{
          fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 600, padding: "9px 16px",
          background: C.ink, color: C.textOnInk, border: "none", borderRadius: 7, cursor: "pointer",
          display: "flex", alignItems: "center", gap: 6,
        }}>
          <Plus size={15} /> Adicionar lançamento
        </button>
      </div>

      <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, overflow: "hidden" }}>
        {sorted.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", color: C.textMuted, fontFamily: "Inter", fontSize: 13 }}>Nenhum lançamento ainda.</div>
        )}
        {sorted.map((t, i) => (
          <div key={t.id} style={{
            display: "flex", alignItems: "center", gap: 10, padding: "11px 14px",
            borderTop: i === 0 ? "none" : `1px solid ${C.paperLine}`,
          }}>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11.5, color: C.textMuted, width: 74, flexShrink: 0 }}>
              {t.date.slice(8, 10)}/{t.date.slice(5, 7)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 13.5, fontWeight: 600, color: C.textInk, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.description}</div>
              <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 11.5, color: C.textMuted }}>{t.category} · {t.method}</div>
            </div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13.5, fontWeight: 600, color: t.type === "Receita" ? C.forest : C.rust, flexShrink: 0 }}>
              {t.type === "Receita" ? "+" : "−"}{fmtBRL(t.value)}
            </div>
            <IconBtn onClick={() => removeTx(t.id)} title="Remover" danger />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   ORÇAMENTO
--------------------------------------------------------------- */
function Orcamento({ data, setData, month, year }) {
  const monthTx = data.transactions.filter((t) => {
    const d = new Date(t.date + "T00:00:00");
    return d.getMonth() + 1 === month && d.getFullYear() === year && t.type === "Despesa";
  });

  const setBudget = (cat, val) => setData((d) => ({ ...d, budgets: { ...d.budgets, [cat]: Number(val) || 0 } }));

  const totalOrcado = Object.values(data.budgets).reduce((s, v) => s + Number(v || 0), 0);
  const totalRealizado = monthTx.reduce((s, t) => s + Number(t.value), 0);

  return (
    <div>
      <SectionTitle>Orçamento — {MESES[month - 1]}/{year}</SectionTitle>
      <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, overflow: "hidden" }}>
        {CATEGORIAS_DESPESA.map((cat, i) => {
          const realizado = monthTx.filter((t) => t.category === cat).reduce((s, t) => s + Number(t.value), 0);
          const orcado = Number(data.budgets[cat] || 0);
          const pct = orcado > 0 ? realizado / orcado : 0;
          const over = pct > 1;
          return (
            <div key={cat} style={{ padding: "12px 14px", borderTop: i === 0 ? "none" : `1px solid ${C.paperLine}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 13.5, fontWeight: 600, color: C.textInk }}>{cat}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: over ? C.rust : C.textMuted }}>
                    {fmtBRL(realizado)} / 
                  </span>
                  <input
                    type="number"
                    value={data.budgets[cat] || ""}
                    onChange={(e) => setBudget(cat, e.target.value)}
                    style={{ ...inputStyle, width: 84, padding: "4px 7px", fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }}
                  />
                </div>
              </div>
              <div style={{ height: 6, background: C.paperDim, borderRadius: 4, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.min(pct, 1) * 100}%`, background: over ? C.rust : C.forest, borderRadius: 4, transition: "width 0.3s" }} />
              </div>
            </div>
          );
        })}
        <div style={{ padding: "13px 14px", borderTop: `1px solid ${C.paperLine}`, background: C.paperDim, display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 14, color: C.textInk }}>Total</span>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 14, color: totalRealizado > totalOrcado ? C.rust : C.textInk }}>
            {fmtBRL(totalRealizado)} / {fmtBRL(totalOrcado)}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   PATRIMÔNIO
--------------------------------------------------------------- */
function ListEditor({ items, onAdd, onRemove, fields, netWorth }) {
  const [form, setForm] = useState({ name: "", type: "", value: "" });
  const submit = () => {
    if (!form.name || !form.value) return;
    onAdd({ id: uid(), name: form.name, type: form.type || "Outros", value: Number(form.value) });
    setForm({ name: "", type: "", value: "" });
  };
  const total = items.reduce((s, i) => s + Number(i.value), 0);
  return (
    <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
      {items.map((it, i) => (
        <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: i === 0 ? "none" : `1px solid ${C.paperLine}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 13.5, fontWeight: 600, color: C.textInk }}>{it.name}</div>
            <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 11.5, color: C.textMuted }}>{it.type}</div>
          </div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13.5, fontWeight: 600, color: C.textInk }}>{fmtBRL(it.value)}</div>
          <IconBtn onClick={() => onRemove(it.id)} title="Remover" danger />
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, padding: 10, borderTop: `1px solid ${C.paperLine}`, flexWrap: "wrap" }}>
        <input style={{ ...inputStyle, flex: 2, minWidth: 100 }} placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input style={{ ...inputStyle, flex: 1, minWidth: 80 }} placeholder="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
        <input type="number" style={{ ...inputStyle, flex: 1, minWidth: 80 }} placeholder="Valor" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
        <button onClick={submit} style={{ background: C.ink, color: C.textOnInk, border: "none", borderRadius: 7, padding: "0 12px", cursor: "pointer" }}><Plus size={15} /></button>
      </div>
      <div style={{ padding: "10px 14px", background: C.paperDim, display: "flex", justifyContent: "space-between", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 13 }}>
        <span>Total</span><span>{fmtBRL(total)}</span>
      </div>
    </div>
  );
}

function Patrimonio({ data, setData, netWorth }) {
  return (
    <div>
      <SectionTitle right={<span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 15, fontWeight: 600, color: netWorth >= 0 ? C.forest : C.rust }}>{fmtBRL(netWorth)}</span>}>
        Patrimônio líquido
      </SectionTitle>
      <h3 style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: C.textMuted, marginBottom: 8 }}>Ativos</h3>
      <ListEditor items={data.assets} onAdd={(it) => setData((d) => ({ ...d, assets: [...d.assets, it] }))} onRemove={(id) => setData((d) => ({ ...d, assets: d.assets.filter((a) => a.id !== id) }))} />
      <h3 style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: C.textMuted, marginBottom: 8 }}>Dívidas</h3>
      <ListEditor items={data.debts} onAdd={(it) => setData((d) => ({ ...d, debts: [...d.debts, it] }))} onRemove={(id) => setData((d) => ({ ...d, debts: d.debts.filter((a) => a.id !== id) }))} />
    </div>
  );
}

/* ---------------------------------------------------------------
   METAS
--------------------------------------------------------------- */
function Metas({ data, setData }) {
  const [form, setForm] = useState({ name: "", target: "", current: "", deadline: "" });
  const add = () => {
    if (!form.name || !form.target) return;
    setData((d) => ({ ...d, goals: [...d.goals, { id: uid(), name: form.name, target: Number(form.target), current: Number(form.current || 0), deadline: form.deadline }] }));
    setForm({ name: "", target: "", current: "", deadline: "" });
  };
  const remove = (id) => setData((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) }));
  const updateCurrent = (id, val) => setData((d) => ({ ...d, goals: d.goals.map((g) => g.id === id ? { ...g, current: Number(val) || 0 } : g) }));

  return (
    <div>
      <SectionTitle>Metas financeiras</SectionTitle>
      <div style={{ display: "grid", gap: 12, marginBottom: 16 }}>
        {data.goals.map((g) => {
          const pct = g.target > 0 ? g.current / g.target : 0;
          return (
            <div key={g.id} style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8, gap: 8 }}>
                <div>
                  <div style={{ fontFamily: "'Fraunces', serif", fontSize: 15, fontWeight: 600, color: C.textInk }}>{g.name}</div>
                  {g.deadline && <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 11.5, color: C.textMuted }}>Prazo: {g.deadline.slice(8, 10)}/{g.deadline.slice(5, 7)}/{g.deadline.slice(0, 4)}</div>}
                </div>
                <IconBtn onClick={() => remove(g.id)} title="Remover" danger />
              </div>
              <div style={{ height: 8, background: C.paperDim, borderRadius: 4, overflow: "hidden", marginBottom: 8 }}>
                <div style={{ height: "100%", width: `${Math.min(pct, 1) * 100}%`, background: C.brass, borderRadius: 4 }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 12, color: C.textMuted }}>Atual:</span>
                  <input type="number" value={g.current} onChange={(e) => updateCurrent(g.id, e.target.value)} style={{ ...inputStyle, width: 90, padding: "4px 7px", fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }} />
                </div>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 600, color: C.brassDark }}>{fmtPct(pct)} de {fmtBRL(g.target)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ background: C.paper, border: `1px solid ${C.paperLine}`, borderRadius: 10, padding: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input style={{ ...inputStyle, flex: 2, minWidth: 140 }} placeholder="Nome da meta" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input type="number" style={{ ...inputStyle, flex: 1, minWidth: 90 }} placeholder="Valor alvo" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
        <input type="date" style={{ ...inputStyle, flex: 1, minWidth: 130 }} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        <button onClick={add} style={{ background: C.ink, color: C.textOnInk, border: "none", borderRadius: 7, padding: "0 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 600 }}>
          <Plus size={15} /> Adicionar
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   APP
--------------------------------------------------------------- */
export default function CFODeBolso() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("painel");
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [aiState, setAiState] = useState({ loading: false, text: "", error: "" });

  useEffect(() => {
    (async () => {
      const stored = await loadData();
      setData(stored || seedData());
    })();
  }, []);

  useEffect(() => {
    if (data) saveData(data);
  }, [data]);

  const netWorth = useMemo(() => {
    if (!data) return 0;
    const a = data.assets.reduce((s, x) => s + Number(x.value), 0);
    const b = data.debts.reduce((s, x) => s + Number(x.value), 0);
    return a - b;
  }, [data]);

  const askCFO = useCallback(async () => {
    if (!data) return;
    setAiState({ loading: true, text: "", error: "" });
    try {
      const monthTx = data.transactions.filter((t) => {
        const d = new Date(t.date + "T00:00:00");
        return d.getMonth() + 1 === month && d.getFullYear() === year;
      });
      const receita = monthTx.filter((t) => t.type === "Receita").reduce((s, t) => s + Number(t.value), 0);
      const despesa = monthTx.filter((t) => t.type === "Despesa").reduce((s, t) => s + Number(t.value), 0);
      const porCategoria = CATEGORIAS_DESPESA.map((cat) => ({
        categoria: cat,
        orcado: Number(data.budgets[cat] || 0),
        realizado: monthTx.filter((t) => t.category === cat && t.type === "Despesa").reduce((s, t) => s + Number(t.value), 0),
      }));
      const resumo = {
        mesReferencia: `${MESES[month - 1]}/${year}`,
        receitaDoMes: receita,
        despesaDoMes: despesa,
        saldoDoMes: receita - despesa,
        taxaDePoupanca: receita > 0 ? (receita - despesa) / receita : 0,
        orcamentoPorCategoria: porCategoria,
        patrimonioLiquido: netWorth,
        totalAtivos: data.assets.reduce((s, x) => s + Number(x.value), 0),
        totalDividas: data.debts.reduce((s, x) => s + Number(x.value), 0),
        metas: data.goals.map((g) => ({ nome: g.name, alvo: g.target, atual: g.current, progresso: g.target > 0 ? g.current / g.target : 0 })),
      };

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [
            {
              role: "user",
              content: `Você é um CFO pessoal experiente, direto e específico, revisando as finanças de um cliente. Responda em português do Brasil, tom profissional mas acessível, sem enrolação. Estrutura: 1 parágrafo curto de diagnóstico geral, depois "Riscos:" com no máximo 3 pontos objetivos citando números, depois "Recomendações:" com no máximo 3 ações concretas. Sem markdown, texto corrido simples. Aqui estão os dados financeiros do mês em JSON:\n\n${JSON.stringify(resumo, null, 2)}`,
            },
          ],
        }),
      });
      const json = await response.json();
      const text = (json.content || []).map((b) => b.text || "").join("\n").trim();
      if (!text) throw new Error("empty");
      setAiState({ loading: false, text, error: "" });
    } catch (e) {
      setAiState({ loading: false, text: "", error: "Não consegui gerar o parecer agora. Tente novamente em instantes." });
    }
  }, [data, month, year, netWorth]);

  if (!data) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400, background: C.ink }}>
        <Loader2 color={C.brassLight} className="cfo-spin" size={28} />
      </div>
    );
  }

  const tabs = [
    { id: "painel", label: "Painel", icon: LayoutDashboard },
    { id: "lancamentos", label: "Lançamentos", icon: Receipt },
    { id: "orcamento", label: "Orçamento", icon: PiggyBank },
    { id: "patrimonio", label: "Patrimônio", icon: Landmark },
    { id: "metas", label: "Metas", icon: Target },
  ];

  return (
    <div style={{ minHeight: "100vh", background: C.inkSoft, fontFamily: "'Inter', sans-serif" }}>
      <style>{FONTS}{`
        .cfo-spin { animation: cfo-spin 0.9s linear infinite; }
        @keyframes cfo-spin { from { transform: rotate(0deg);} to { transform: rotate(360deg);} }
        * { box-sizing: border-box; }
        select { -webkit-appearance: none; appearance: none; }
        @media (prefers-reduced-motion: reduce) { .cfo-spin { animation: none; } }
      `}</style>

      <div style={{ background: C.ink, padding: "22px 20px 0", borderBottom: `1px solid ${C.inkLine}` }}>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
            <div style={{ width: 34, height: 34, borderRadius: 8, background: C.brass, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Wallet size={18} color={C.ink} />
            </div>
            <div>
              <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, color: C.textOnInk, lineHeight: 1.1 }}>CFO de Bolso</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 10.5, color: C.brassLight, letterSpacing: 0.5 }}>LIVRO-RAZÃO PESSOAL</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, overflowX: "auto" }}>
            {tabs.map((t) => (
              <LedgerTab key={t.id} icon={t.icon} label={t.label} active={tab === t.id} onClick={() => setTab(t.id)} />
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "22px 20px 60px" }}>
        {tab === "painel" && <Painel data={data} month={month} year={year} setMonth={setMonth} setYear={setYear} netWorth={netWorth} onAskCFO={askCFO} aiState={aiState} />}
        {tab === "lancamentos" && <Lancamentos data={data} setData={setData} />}
        {tab === "orcamento" && <Orcamento data={data} setData={setData} month={month} year={year} />}
        {tab === "patrimonio" && <Patrimonio data={data} setData={setData} netWorth={netWorth} />}
        {tab === "metas" && <Metas data={data} setData={setData} />}
      </div>
    </div>
  );
}
