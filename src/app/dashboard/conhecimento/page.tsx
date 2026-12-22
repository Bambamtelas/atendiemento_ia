"use client";

import { useEffect, useState } from "react";
import { BookOpen, Loader2, Plus, Trash2 } from "lucide-react";

export default function ConhecimentoPage() {
  const [services, setServices] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [knowledge, setKnowledge] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"faq" | "service" | "product">("faq");
  const [form, setForm] = useState({
    title: "",
    content: "",
    price: "",
    category: "faq",
    stock_quantity: "",
    unlimited_stock: true,
  });
  const [saving, setSaving] = useState(false);

  async function loadData() {
    const res = await fetch("/api/client/knowledge");
    const data = await res.json();
    setServices(data.services || []);
    setProducts(data.products || []);
    setKnowledge(data.knowledge || []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch("/api/client/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: tab,
        name: form.title,
        title: form.title,
        description: form.content,
        content: form.content,
        price: form.price,
        category: form.category,
        stock_quantity: form.stock_quantity,
        unlimited_stock: form.unlimited_stock,
      }),
    });
    setForm({
      title: "",
      content: "",
      price: "",
      category: "faq",
      stock_quantity: "",
      unlimited_stock: true,
    });
    setSaving(false);
    loadData();
  }

  async function handleDelete(id: string, type: "faq" | "service" | "product") {
    await fetch(`/api/client/knowledge?id=${id}&type=${type}`, { method: "DELETE" });
    loadData();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando base de conhecimento...
      </div>
    );
  }

  const currentList = tab === "service" ? services : tab === "product" ? products : knowledge;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Base de Conhecimento & Catálogo</h1>
          <p className="text-sm text-slate-400">
            A IA consulta estas informações antes de responder, sem inventar preços ou regras.
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {[
          { key: "faq", label: "FAQ & Políticas" },
          { key: "service", label: "Serviços" },
          { key: "product", label: "Produtos" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as "faq" | "service" | "product")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.key
                ? "bg-emerald-500 text-slate-950"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleAdd}
        className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={tab === "faq" ? "Pergunta ou Título" : "Nome do item"}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
          {tab !== "faq" && (
            <input
              type="number"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="Preço (opcional, ex: 99.90)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          )}
        </div>
        {tab === "product" && (
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={form.unlimited_stock}
                onChange={(e) => setForm({ ...form, unlimited_stock: e.target.checked })}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
              />
              Estoque infinito (sempre disponível)
            </label>
            {!form.unlimited_stock && (
              <input
                type="number"
                min="0"
                value={form.stock_quantity}
                onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                placeholder="Quantidade em estoque (ex: 10)"
                className="w-56 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            )}
          </div>
        )}
        <textarea
          rows={2}
          required
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          placeholder={tab === "faq" ? "Resposta ou conteúdo..." : "Descrição detalhada..."}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Adicionar
        </button>
      </form>

      <div className="space-y-3">
        {currentList.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum item cadastrado nesta categoria.</p>
        ) : (
          currentList.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div>
                <h3 className="text-sm font-bold text-white">
                  {item.title || item.name}
                  {item.price ? (
                    <span className="ml-2 text-emerald-400">
                      R$ {Number(item.price).toFixed(2).replace(".", ",")}
                    </span>
                  ) : null}
                  {tab === "product" && (
                    <span className="ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {item.unlimited_stock !== false
                        ? "Estoque: ∞"
                        : `Estoque: ${item.stock_quantity ?? 0}`}
                    </span>
                  )}
                </h3>
                <p className="mt-1 text-xs text-slate-300">{item.content || item.description}</p>
              </div>
              <button
                onClick={() => handleDelete(item.id, tab)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
