"use client";

import React, { useState } from "react";
import { Check, Download, Plus, RotateCcw, Upload, X } from "lucide-react";
import type {
  DataIssueNote,
  MonthlySalesRecord,
  ProductCalculation,
  StockAdjustment,
  Supplier,
  SupplierProduct,
} from "@/lib/types";
import { RegionBadge, fmtNum } from "./Formatters";

/* ---------------- 품목 관리 ---------------- */
export function ProductsTab({
  calculations,
  onRefresh,
}: {
  calculations: ProductCalculation[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newProd, setNewProd] = useState({
    product_code: "",
    name: "",
    specification: "1KG*10EA",
    origin_country: "베트남",
    management_unit: "EA",
    kg_per_unit: "1",
    initial_on_hand_qty: "0",
    monthly_avg_sales_qty: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    kg_per_unit: "",
    unit_conversion_verified: false,
    origin_country: "",
    lead_time_days_override: "",
    safety_stock_override_mt: "",
    moq_mt: "",
  });
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = calculations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${c.product.product_code} ${c.product.name} ${c.product.origin_country}`
      .toLowerCase()
      .includes(q);
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_code: newProd.product_code,
        name: newProd.name,
        specification: newProd.specification,
        origin_country: newProd.origin_country,
        inventory_unit: newProd.management_unit,
        management_unit: newProd.management_unit,
        kg_per_unit: Number(newProd.kg_per_unit),
        initial_on_hand_qty: Number(newProd.initial_on_hand_qty),
        monthly_avg_sales_qty:
          newProd.monthly_avg_sales_qty === ""
            ? null
            : Number(newProd.monthly_avg_sales_qty),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "등록 실패");
      return;
    }
    setShowAdd(false);
    setNewProd({
      product_code: "",
      name: "",
      specification: "1KG*10EA",
      origin_country: "베트남",
      management_unit: "EA",
      kg_per_unit: "1",
      initial_on_hand_qty: "0",
      monthly_avg_sales_qty: "",
    });
    await onRefresh();
  };

  const startEdit = (c: ProductCalculation) => {
    setEditingId(c.product.id);
    setEditDraft({
      kg_per_unit: String(c.product.kg_per_unit),
      unit_conversion_verified: c.product.unit_conversion_verified,
      origin_country: c.product.origin_country,
      lead_time_days_override:
        c.product.lead_time_days_override !== null
          ? String(c.product.lead_time_days_override)
          : "",
      safety_stock_override_mt:
        c.product.safety_stock_override_mt !== null
          ? String(c.product.safety_stock_override_mt)
          : "",
      moq_mt: c.product.moq_mt !== null ? String(c.product.moq_mt) : "",
    });
  };

  const saveEdit = async (id: string) => {
    await fetch("/api/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        kg_per_unit: Number(editDraft.kg_per_unit),
        unit_conversion_verified: editDraft.unit_conversion_verified,
        origin_country: editDraft.origin_country,
        lead_time_days_override:
          editDraft.lead_time_days_override === ""
            ? null
            : Number(editDraft.lead_time_days_override),
        safety_stock_override_mt:
          editDraft.safety_stock_override_mt === ""
            ? null
            : Number(editDraft.safety_stock_override_mt),
        moq_mt: editDraft.moq_mt === "" ? null : Number(editDraft.moq_mt),
      }),
    });
    setEditingId(null);
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="품번, 품명, 원산지 검색..."
            className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <span className="text-xs text-slate-500">
            총 {filtered.length}개 품목
          </span>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          품목 추가
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
        >
          <div className="flex justify-between">
            <h3 className="text-sm font-bold">신규 품목 등록</h3>
            <button type="button" onClick={() => setShowAdd(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <input
              placeholder="품번 *"
              value={newProd.product_code}
              onChange={(e) =>
                setNewProd({ ...newProd, product_code: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              required
            />
            <input
              placeholder="품명 *"
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              required
            />
            <input
              placeholder="규격"
              value={newProd.specification}
              onChange={(e) =>
                setNewProd({ ...newProd, specification: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <input
              placeholder="원산지 (베트남/스페인 등)"
              value={newProd.origin_country}
              onChange={(e) =>
                setNewProd({ ...newProd, origin_country: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <input
              placeholder="관리단위 (EA/BOX)"
              value={newProd.management_unit}
              onChange={(e) =>
                setNewProd({ ...newProd, management_unit: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="단위당 중량 (KG)"
              value={newProd.kg_per_unit}
              onChange={(e) =>
                setNewProd({ ...newProd, kg_per_unit: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="초기 현재고 (관리단위)"
              value={newProd.initial_on_hand_qty}
              onChange={(e) =>
                setNewProd({ ...newProd, initial_on_hand_qty: e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="월평균 출고량 (관리단위)"
              value={newProd.monthly_avg_sales_qty}
              onChange={(e) =>
                setNewProd({
                  ...newProd,
                  monthly_avg_sales_qty: e.target.value,
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          {msg && <p className="text-xs text-rose-600">{msg}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              저장
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3">품번 / 품명</th>
                <th className="px-3 py-3">원산지 / 권역</th>
                <th className="px-3 py-3">규격 / 단위</th>
                <th className="px-3 py-3 text-right">단위중량(KG)</th>
                <th className="px-3 py-3">ERP단위확인</th>
                <th className="px-3 py-3 text-right">리드타임(일)</th>
                <th className="px-3 py-3 text-right">안전재고(MT)</th>
                <th className="px-3 py-3 text-right">MOQ(MT)</th>
                <th className="px-3 py-3 text-right">수정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filtered.map((c) => {
                const isEdit = editingId === c.product.id;
                return (
                  <tr key={c.product.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[11px] text-slate-400">
                        {c.product.product_code}
                      </div>
                      <div className="font-semibold text-slate-900">
                        {c.product.name}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {isEdit ? (
                        <input
                          value={editDraft.origin_country}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              origin_country: e.target.value,
                            })
                          }
                          className="w-20 rounded border px-1.5 py-1 text-xs"
                        />
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span>{c.product.origin_country}</span>
                          <RegionBadge region={c.product.region} />
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{c.product.specification}</div>
                      <div className="text-[11px] text-slate-400">
                        관리: {c.product.management_unit}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEdit ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editDraft.kg_per_unit}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              kg_per_unit: e.target.value,
                            })
                          }
                          className="w-16 rounded border px-1.5 py-1 text-right text-xs"
                        />
                      ) : (
                        fmtNum(c.product.kg_per_unit, 2)
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isEdit ? (
                        <label className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            checked={editDraft.unit_conversion_verified}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                unit_conversion_verified: e.target.checked,
                              })
                            }
                          />
                          확인완료
                        </label>
                      ) : c.product.unit_conversion_verified ? (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          ERP 확인됨
                        </span>
                      ) : (
                        <span className="rounded bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                          추정치
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEdit ? (
                        <input
                          type="number"
                          placeholder="자동"
                          value={editDraft.lead_time_days_override}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              lead_time_days_override: e.target.value,
                            })
                          }
                          className="w-16 rounded border px-1.5 py-1 text-right text-xs"
                        />
                      ) : (
                        c.leadTimeDays ?? "미설정"
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEdit ? (
                        <input
                          type="number"
                          step="0.1"
                          placeholder="월평균×1"
                          value={editDraft.safety_stock_override_mt}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              safety_stock_override_mt: e.target.value,
                            })
                          }
                          className="w-20 rounded border px-1.5 py-1 text-right text-xs"
                        />
                      ) : (
                        <span>
                          {fmtNum(c.safetyStockMt, 2)}
                          {c.product.safety_stock_override_mt === null &&
                            c.safetyStockMt !== null && (
                              <span className="ml-1 text-[10px] text-slate-400">
                                (자동)
                              </span>
                            )}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEdit ? (
                        <input
                          type="number"
                          step="0.5"
                          placeholder="미설정"
                          value={editDraft.moq_mt}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, moq_mt: e.target.value })
                          }
                          className="w-16 rounded border px-1.5 py-1 text-right text-xs"
                        />
                      ) : (
                        fmtNum(c.moqMt, 1)
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEdit ? (
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => saveEdit(c.product.id)}
                            className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            저장
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="rounded border px-2 py-1 text-[11px]"
                          >
                            취소
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => startEdit(c)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
                        >
                          편집
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 공급업체 관리 ---------------- */
export function SuppliersTab({
  suppliers,
  supplierProducts,
  calculations,
  onRefresh,
}: {
  suppliers: Supplier[];
  supplierProducts: SupplierProduct[];
  calculations: ProductCalculation[];
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [country, setCountry] = useState("베트남");
  const [leadTime, setLeadTime] = useState("30");
  const [containerMt, setContainerMt] = useState("21");

  const [linkProductId, setLinkProductId] = useState(
    calculations[0]?.product.id ?? ""
  );
  const [linkSupplierId, setLinkSupplierId] = useState(suppliers[0]?.id ?? "");
  const [linkMoq, setLinkMoq] = useState("");
  const [linkPreferred, setLinkPreferred] = useState(true);

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_supplier",
        supplier_name: name,
        country,
        lead_time_days: leadTime === "" ? null : Number(leadTime),
        container_capacity_mt: Number(containerMt),
      }),
    });
    setName("");
    await onRefresh();
  };

  const handleUpdateLeadTime = async (sup: Supplier, nextDays: string) => {
    await fetch("/api/suppliers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: sup.id,
        lead_time_days: nextDays === "" ? null : Number(nextDays),
      }),
    });
    await onRefresh();
  };

  const handleLinkProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link_product",
        product_id: linkProductId,
        supplier_id: linkSupplierId,
        moq_mt: linkMoq === "" ? null : Number(linkMoq),
        preferred_supplier: linkPreferred,
      }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAddSupplier}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">신규 공급업체 등록</h3>
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="공급업체명 *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
            <input
              placeholder="국가 (스페인/베트남/중국 등)"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
            <input
              type="number"
              placeholder="리드타임(일, 미설정 시 공란)"
              value={leadTime}
              onChange={(e) => setLeadTime(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="컨테이너 적재량(MT)"
              value={containerMt}
              onChange={(e) => setContainerMt(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            공급업체 추가
          </button>
        </form>

        <form
          onSubmit={handleLinkProduct}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            품목-공급업체 다대다(M:N) 조달 연결
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={linkProductId}
              onChange={(e) => setLinkProductId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              {calculations.map((c) => (
                <option key={c.product.id} value={c.product.id}>
                  {c.product.product_code} · {c.product.name}
                </option>
              ))}
            </select>
            <select
              value={linkSupplierId}
              onChange={(e) => setLinkSupplierId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplier_name} ({s.country})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.5"
              placeholder="공급사 MOQ (MT, 선택)"
              value={linkMoq}
              onChange={(e) => setLinkMoq(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={linkPreferred}
                onChange={(e) => setLinkPreferred(e.target.checked)}
              />
              기본(Preferred) 공급업체로 지정
            </label>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            조달 조건 연결
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">공급업체명</th>
              <th className="px-4 py-3">국가 / 권역</th>
              <th className="px-4 py-3">발주~입항 리드타임(일)</th>
              <th className="px-4 py-3 text-right">컨테이너(MT)</th>
              <th className="px-4 py-3 text-right">연결 품목 수</th>
              <th className="px-4 py-3">비고</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {suppliers.map((sup) => {
              const count = supplierProducts.filter(
                (sp) => sp.supplier_id === sup.id
              ).length;
              return (
                <tr key={sup.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">
                    {sup.supplier_name}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span>{sup.country}</span>
                      <RegionBadge region={sup.region} />
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        defaultValue={sup.lead_time_days ?? ""}
                        placeholder="미설정"
                        onBlur={(e) => {
                          const val = e.target.value;
                          const prev =
                            sup.lead_time_days !== null
                              ? String(sup.lead_time_days)
                              : "";
                          if (val !== prev) {
                            handleUpdateLeadTime(sup, val);
                          }
                        }}
                        className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                      <span className="text-[11px] text-slate-400">
                        일 (수정 후 포커스 아웃 시 저장)
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {sup.container_capacity_mt} MT
                  </td>
                  <td className="px-4 py-2.5 text-right">{count}개</td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {sup.notes || "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 재고 관리 ---------------- */
export function InventoryTab({
  asOfDate,
  calculations,
  adjustments,
  onRefresh,
}: {
  asOfDate: string;
  calculations: ProductCalculation[];
  adjustments: StockAdjustment[];
  onRefresh: () => Promise<void>;
}) {
  const [dateInput, setDateInput] = useState(asOfDate);
  const [search, setSearch] = useState("");
  const [adjTarget, setAdjTarget] = useState<ProductCalculation | null>(null);
  const [adjQty, setAdjQty] = useState("");
  const [adjReason, setAdjReason] = useState("");

  const productMap = new Map(calculations.map((c) => [c.product.id, c.product]));

  const filtered = calculations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${c.product.product_code} ${c.product.name}`
      .toLowerCase()
      .includes(q);
  });

  const handleSaveAsOfDate = async () => {
    await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ as_of_date: dateInput }),
    });
    await onRefresh();
  };

  const handleInlineUpdate = async (
    productId: string,
    payload: { on_hand_qty?: number; reserved_qty_mt?: number }
  ) => {
    await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: productId, ...payload }),
    });
    await onRefresh();
  };

  const handleAdjustmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjTarget) return;
    await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: adjTarget.product.id,
        adjustment_qty: Number(adjQty),
        reason: adjReason,
      }),
    });
    setAdjTarget(null);
    setAdjQty("");
    setAdjReason("");
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="품번/품명 검색..."
          className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">
            재고 기준일:
          </span>
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
          />
          <button
            onClick={handleSaveAsOfDate}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            기준일 적용
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3">품번 / 품명</th>
                <th className="px-3 py-3">초기상태</th>
                <th className="px-3 py-3 text-right">현재고(관리단위)</th>
                <th className="px-3 py-3 text-right">현재고(MT 환산)</th>
                <th className="px-3 py-3 text-right">출고예약량(MT)</th>
                <th className="px-3 py-3 text-right">재고조정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filtered.map((c) => (
                <tr key={c.product.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-mono text-[11px] text-slate-400">
                      {c.product.product_code}
                    </div>
                    <div className="font-semibold text-slate-900">
                      {c.product.name}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    {c.inventory.was_blank_initialized ? (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        기말재고 공란 → 0 초기화
                      </span>
                    ) : (
                      <span className="text-slate-400">원본 값</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <input
                      type="number"
                      defaultValue={c.inventory.on_hand_qty}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v !== c.inventory.on_hand_qty) {
                          handleInlineUpdate(c.product.id, { on_hand_qty: v });
                        }
                      }}
                      className="w-24 rounded border border-slate-200 px-2 py-1 text-right text-xs"
                    />{" "}
                    <span className="text-[11px] text-slate-400">
                      {c.product.management_unit}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {fmtNum(c.onHandMt, 2)} MT
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <input
                      type="number"
                      step="0.1"
                      defaultValue={c.reservedMt}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v !== c.reservedMt) {
                          handleInlineUpdate(c.product.id, {
                            reserved_qty_mt: v,
                          });
                        }
                      }}
                      className="w-20 rounded border border-slate-200 px-2 py-1 text-right text-xs"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      onClick={() => {
                        setAdjTarget(c);
                        setAdjQty("");
                        setAdjReason("");
                      }}
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
                    >
                      +/- 조정
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          재고 조정 및 공란 0 처리 이력 ({adjustments.length}건)
        </h3>
        <div className="max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">일자</th>
                <th className="px-3 py-2">품목</th>
                <th className="px-3 py-2 text-right">수량변동(단위)</th>
                <th className="px-3 py-2 text-right">중량변동(MT)</th>
                <th className="px-3 py-2">사유</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {adjustments.map((adj) => {
                const prod = productMap.get(adj.product_id);
                return (
                  <tr key={adj.id}>
                    <td className="px-3 py-2">{adj.adjustment_date}</td>
                    <td className="px-3 py-2 font-medium">
                      {prod?.name ?? adj.product_id}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {adj.quantity_qty > 0
                        ? `+${fmtNum(adj.quantity_qty, 0)}`
                        : fmtNum(adj.quantity_qty, 0)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {adj.quantity_mt > 0
                        ? `+${fmtNum(adj.quantity_mt, 2)}`
                        : fmtNum(adj.quantity_mt, 2)}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{adj.reason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {adjTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAdjustmentSubmit}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold">
              재고 조정: {adjTarget.product.name}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                조정 수량 ({adjTarget.product.management_unit}, 증가는 +, 감소는
                -)
              </label>
              <input
                type="number"
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                placeholder="예: -500 또는 1000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                조정 사유
              </label>
              <input
                type="text"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="예: 실사 재고 차이 반영"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjTarget(null)}
                className="rounded-lg border px-3 py-1.5 text-xs"
              >
                취소
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                반영
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ---------------- 판매량 & 엑셀 관리 ---------------- */
export function SalesAndExcelTab({
  calculations,
  monthlySales,
  dataIssues,
  onRefresh,
}: {
  calculations: ProductCalculation[];
  monthlySales: MonthlySalesRecord[];
  dataIssues: DataIssueNote[];
  onRefresh: () => Promise<void>;
}) {
  const [uploadResult, setUploadResult] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpdateSalesQty = async (productId: string, rawVal: string) => {
    const val = rawVal.trim() === "" ? null : Number(rawVal);
    await fetch("/api/sales", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: productId,
        monthly_avg_sales_qty: val,
      }),
    });
    await onRefresh();
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/sales", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "업로드 실패");
      setUploadResult(
        `업로드 완료: ${data.updatedCount}개 품목 갱신, 미매칭 ${data.unmatchedCount}건`
      );
      await onRefresh();
    } catch (err) {
      setUploadResult(err instanceof Error ? err.message : "업로드 오류");
    } finally {
      setUploading(false);
    }
  };

  const handleReset = async () => {
    if (
      !window.confirm(
        "초기 엑셀(냉동야채_자동발주_초기데이터_정리본.xlsx) 기준으로 데이터를 초기화하시겠습니까? 등록한 PO와 수정 내역이 초기화됩니다."
      )
    ) {
      return;
    }
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    await onRefresh();
  };

  const unmatchedSales = monthlySales.filter((s) => s.product_id === null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            최근 3개월 평균 월출고량 및 엑셀 연동
          </h2>
          <p className="text-xs text-slate-500">
            업로드된 월 출고량은 이미 최근 3개월 평균으로 확정되어 재평균하지 않고
            직접 사용합니다 (일평균 = 월평균 ÷ 30).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "업로드 중..." : "월출고량 엑셀 업로드"}
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelUpload}
              className="hidden"
            />
          </label>
          <a
            href="/api/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            결과 엑셀 다운로드
          </a>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            초기 엑셀 리셋
          </button>
        </div>
      </div>

      {uploadResult && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <Check className="h-4 w-4" />
          {uploadResult}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            품목별 월평균 판매량 편집 (최근 3개월 평균)
          </h3>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">품명</th>
                  <th className="px-3 py-2">매칭상태</th>
                  <th className="px-3 py-2 text-right">월출고(단위)</th>
                  <th className="px-3 py-2 text-right">월평균(MT)</th>
                  <th className="px-3 py-2 text-right">일평균(MT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {calculations.map((c) => (
                  <tr key={c.product.id}>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-900">
                        {c.product.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {c.product.product_code}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-600">
                      {c.product.sales_match_status}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        defaultValue={c.product.monthly_avg_sales_qty ?? ""}
                        placeholder="없음"
                        onBlur={(e) => {
                          const prev =
                            c.product.monthly_avg_sales_qty !== null
                              ? String(c.product.monthly_avg_sales_qty)
                              : "";
                          if (e.target.value !== prev) {
                            handleUpdateSalesQty(c.product.id, e.target.value);
                          }
                        }}
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-right text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {fmtNum(c.monthlyAvgSalesMt, 2)}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-500">
                      {fmtNum(c.dailyAvgSalesMt, 3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-bold text-slate-900">
              재고 미매칭 판매량 자료 ({unmatchedSales.length}건)
            </h3>
            <p className="mb-3 text-xs text-slate-500">
              월출고량 파일에는 있으나 재고 품번과 자동 매칭되지 않은 항목입니다.
            </p>
            <div className="max-h-44 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">품명</th>
                    <th className="px-3 py-2">규격</th>
                    <th className="px-3 py-2 text-right">월출고량</th>
                    <th className="px-3 py-2 text-right">추정MT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {unmatchedSales.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-1.5 font-medium">
                        {s.product_name}
                      </td>
                      <td className="px-3 py-1.5 text-slate-500">
                        {s.sales_spec || "-"}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {fmtNum(s.monthly_avg_sales_qty, 0)}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {fmtNum(s.monthly_avg_sales_mt, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-2 text-sm font-bold text-slate-900">
              데이터 검증 확인사항 ({dataIssues.length}건)
            </h3>
            <div className="max-h-48 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">유형</th>
                    <th className="px-3 py-2">품명</th>
                    <th className="px-3 py-2">비고</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataIssues.map((issue) => (
                    <tr key={issue.id}>
                      <td className="px-3 py-1.5 font-medium text-amber-700">
                        {issue.issue_type}
                      </td>
                      <td className="px-3 py-1.5">{issue.product_name}</td>
                      <td className="px-3 py-1.5 text-slate-500">
                        {issue.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
