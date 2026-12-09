"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Badge, Button, Card, Field, Input, Select, Spinner, Textarea } from "@/components/ui";
import { formatLek } from "@/lib/format";
import { errorMessage, supabase } from "@/lib/supabase";
import type { Category, Product } from "@/lib/types";

interface Draft {
  id?: string;
  name: string;
  brand: string;
  description: string;
  category_id: string;
  price: string;
  stock: string;
  is_active: boolean;
  image_url: string | null;
}

const EMPTY: Draft = {
  name: "",
  brand: "",
  description: "",
  category_id: "",
  price: "",
  stock: "0",
  is_active: true,
  image_url: null,
};

export default function ProductsPage() {
  const { pharmacy } = useAuth();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!pharmacy) return;
    const [{ data: p, error: e1 }, { data: c }] = await Promise.all([
      supabase.from("products").select("*").eq("pharmacy_id", pharmacy.id).order("name"),
      supabase.from("categories").select("*").order("sort_order"),
    ]);
    if (e1) setError(errorMessage(e1));
    setProducts((p as Product[]) ?? []);
    setCategories((c as Category[]) ?? []);
  }, [pharmacy]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => !q || p.name.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q));
  }, [products, query]);

  function edit(p: Product) {
    setFile(null);
    setDraft({
      id: p.id,
      name: p.name,
      brand: p.brand ?? "",
      description: p.description ?? "",
      category_id: p.category_id ? String(p.category_id) : "",
      price: String(p.price),
      stock: String(p.stock),
      is_active: p.is_active,
      image_url: p.image_url,
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !pharmacy) return;
    const price = Number(draft.price);
    const stock = Number.parseInt(draft.stock, 10);
    if (!(price >= 0) || !(stock >= 0)) {
      setError("Çmimi dhe stoku duhet të jenë numra pozitivë.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let image_url = draft.image_url;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${pharmacy.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("product-images").upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        image_url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      }
      const row = {
        pharmacy_id: pharmacy.id,
        name: draft.name.trim(),
        brand: draft.brand.trim() || null,
        description: draft.description.trim() || null,
        category_id: draft.category_id ? Number(draft.category_id) : null,
        price,
        stock,
        is_active: draft.is_active,
        image_url,
      };
      const { error } = draft.id
        ? await supabase.from("products").update(row).eq("id", draft.id)
        : await supabase.from("products").insert(row);
      if (error) throw error;
      setDraft(null);
      setFile(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function quickStock(p: Product, delta: number) {
    const stock = Math.max(0, p.stock + delta);
    setProducts((list) => list?.map((x) => (x.id === p.id ? { ...x, stock } : x)) ?? null);
    const { error } = await supabase.from("products").update({ stock }).eq("id", p.id);
    if (error) {
      setError(errorMessage(error));
      load();
    }
  }

  async function remove(p: Product) {
    if (!window.confirm(`Të fshihet "${p.name}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) setError(errorMessage(error));
    else load();
  }

  if (!pharmacy) return null;
  if (!products) return <Spinner />;

  const categoryName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? "—";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Produktet ({products.length})</h1>
        <div className="flex gap-2">
          <Input placeholder="Kërko…" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
          <Button
            onClick={() => {
              setFile(null);
              setDraft({ ...EMPTY });
            }}
          >
            + Shto produkt
          </Button>
        </div>
      </div>

      <div className="mb-4">
        <Alert tone="info">
          Në këtë fazë lejohen vetëm produktet pa recetë (OTC, vitamina, kozmetikë, higjienë, pajisje). Barnat me
          recetë do të shtohen më vonë.
        </Alert>
      </div>

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {draft && (
        <Card className="mb-6">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <h2 className="text-lg font-semibold sm:col-span-2">{draft.id ? "Ndrysho produktin" : "Produkt i ri"}</h2>
            <Field label="Emri">
              <Input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Marka / prodhuesi">
              <Input value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} />
            </Field>
            <Field label="Kategoria">
              <Select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>
                <option value="">— Zgjidh —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Çmimi (lekë)">
                <Input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                />
              </Field>
              <Field label="Stoku (copë)">
                <Input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={draft.stock}
                  onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Përshkrimi">
                <Textarea
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Foto" hint="JPG ose PNG">
              <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
              />
              Aktiv (i dukshëm për klientët)
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Duke ruajtur…" : "Ruaj"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setDraft(null)}>
                Anulo
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Produkti</th>
              <th className="px-4 py-3">Kategoria</th>
              <th className="px-4 py-3 text-right">Çmimi</th>
              <th className="px-4 py-3 text-center">Stoku</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((p) => (
              <tr key={p.id} className={p.is_active ? "" : "opacity-50"}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {p.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image_url} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded bg-emerald-50">💊</div>
                    )}
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-zinc-500">
                        {p.brand}
                        {!p.is_active && " · joaktiv"}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-zinc-600">{categoryName(p.category_id)}</td>
                <td className="px-4 py-3 text-right">{formatLek(p.price)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button className="h-7 w-7 rounded border" onClick={() => quickStock(p, -1)} aria-label="Zbrit">
                      −
                    </button>
                    {p.stock === 0 ? (
                      <Badge className="bg-rose-100 text-rose-800">0</Badge>
                    ) : (
                      <span className="w-8 text-center">{p.stock}</span>
                    )}
                    <button className="h-7 w-7 rounded border" onClick={() => quickStock(p, 1)} aria-label="Shto">
                      +
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Button variant="ghost" onClick={() => edit(p)}>
                    Ndrysho
                  </Button>
                  <Button variant="ghost" className="text-rose-600" onClick={() => remove(p)}>
                    Fshi
                  </Button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-zinc-500">
                  Asnjë produkt. Shtoni produktin e parë.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
