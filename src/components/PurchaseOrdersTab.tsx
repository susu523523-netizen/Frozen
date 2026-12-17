"use client";

import React, { useState } from "react";
import { PackageCheck, Plus, X } from "lucide-react";
import { addDays, getOpenPoRemainingMt } from "@/lib/calculator";
import type {
  POStatus,
  ProductCalculation,
  PurchaseOrder,
  PurchaseOrderReceipt,
  Supplier,
} from "@/lib/types";
import { POStatusBadge, fmtNum } from "./Formatters";

interface Props {
  asOfDate: string;
  calculations: ProductCalculation[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  receipts: PurchaseOrderReceipt[];
  onRefresh: () => Promise<void>;
}

const ALL_STATUSES: POStatus[] = [
  "Draft",
  "Confirmed",
  "In Production",
  "Shipped",
  "Partial",
  "Received",
  "Cancelled",
];

export function PurchaseOrdersTab({
  asOfDate,
  calculations,
  suppliers,
  purchaseOrders,
  receipts,
  onRefresh,
}: Props) {
  const [showCreate, setShowCreate] = useState(false);
  const [productId, setProductId] = useState(calculations[0]?.product.id ?? "");
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [orderDate, setOrderDate] = useState(asOfDate);
  const [expectedArrivalDate, setExpectedArrivalDate] = useState(
    addDays(asOfDate, 30)
  );
  const [quantityMt, setQuantityMt] = useState("21");
  const [status, setStatus] = useState<POStatus>("Confirmed");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [receivePo, setReceivePo] = useState<PurchaseOrder | null>(null);
  const [receiveQty, setReceiveQty] = useState("");
  const [receiveDate, setReceiveDate] = useState(asOfDate);
  const [receiveNotes, setReceiveNotes] = useState("");

  const productMap = new Map(calculations.map((c) => [c.product.id, c.product]));
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));

  const handleProductOrSupplierChange = (pId: string, sId: string, oDate: string) => {
    setProductId(pId);
    setSupplierId(sId);
    setOrderDate(oDate);
    const sup = supplierMap.get(sId);
    const lt = sup?.lead_time_days ?? 30;
    if (oDate) setExpectedArrivalDate(addDays(oDate, lt));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: productId,
        supplier_id: supplierId,
        order_date: orderDate,
        expected_arrival_date: expectedArrivalDate,
        quantity_mt: Number(quantityMt),
        status,
        notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "PO 등록 실패");
      return;
    }
    setShowCreate(false);
    setNotes("");
    await onRefresh();
  };

  const handleStatusChange = async (poId: string, nextStatus: POStatus) => {
    await fetch("/api/purchase-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: poId, status: nextStatus }),
    });
    await onRefresh();
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    const rem = Math.max(0, po.quantity_mt - po.received_qty_mt);
    setReceivePo(po);
    setReceiveQty(String(rem));
    setReceiveDate(asOfDate);
    setReceiveNotes("");
    setError(null);
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    setError(null);
    const res = await fetch("/api/purchase-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: receivePo.id,
        action: "receive",
        receipt_qty_mt: Number(receiveQty),
        receipt_date: receiveDate,
        notes: receiveNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "입고 처리 실패");
      return;
    }
    setReceivePo(null);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            발주(PO) 및 미입고/입고 관리
          </h2>
          <p className="text-xs text-slate-500">
            Draft·Cancelled는 예상 가용재고에서 제외되며, Confirmed/In
            Production/Shipped/Partial 잔량만 시뮬레이션에 반영됩니다. 부분/완료
            입고 시 현재고에 자동 반영되어 중복 계산을 방지합니다.
          </p>
        </div>
        <button
          onClick={() => {
            setShowCreate(true);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          신규 PO 등록
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">신규 PO 등록</h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                품목
              </label>
              <select
                value={productId}
                onChange={(e) => {
                  const p = productMap.get(e.target.value);
                  const sup = p
                    ? suppliers.find((s) => s.country === p.origin_country)
                    : undefined;
                  handleProductOrSupplierChange(
                    e.target.value,
                    sup?.id ?? supplierId,
                    orderDate
                  );
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                {calculations.map((c) => (
                  <option key={c.product.id} value={c.product.id}>
                    {c.product.product_code} · {c.product.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                공급업체
              </label>
              <select
                value={supplierId}
                onChange={(e) =>
                  handleProductOrSupplierChange(
                    productId,
                    e.target.value,
                    orderDate
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.supplier_name} ({s.country},{" "}
                    {s.lead_time_days ?? "미설정"}일)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                발주량 (MT)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={quantityMt}
                onChange={(e) => setQuantityMt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                발주일
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) =>
                  handleProductOrSupplierChange(
                    productId,
                    supplierId,
                    e.target.value
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                예상 입항일
              </label>
              <input
                type="date"
                value={expectedArrivalDate}
                onChange={(e) => setExpectedArrivalDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                상태
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as POStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Draft">Draft</option>
                <option value="In Production">In Production</option>
                <option value="Shipped">Shipped</option>
              </select>
            </div>
          </div>
          {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              등록
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3">PO 번호</th>
                <th className="px-3 py-3">품목</th>
                <th className="px-3 py-3">공급업체</th>
                <th className="px-3 py-3">발주일 / 예상입항</th>
                <th className="px-3 py-3 text-right">발주량(MT)</th>
                <th className="px-3 py-3 text-right">기입고(MT)</th>
                <th className="px-3 py-3 text-right">미입고잔량</th>
                <th className="px-3 py-3">상태 변경</th>
                <th className="px-3 py-3 text-right">입고처리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {purchaseOrders.map((po) => {
                const prod = productMap.get(po.product_id);
                const sup = supplierMap.get(po.supplier_id);
                const remaining = getOpenPoRemainingMt(po);
                const canReceive =
                  po.status === "Confirmed" ||
                  po.status === "In Production" ||
                  po.status === "Shipped" ||
                  po.status === "Partial";

                return (
                  <tr key={po.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                      {po.po_number}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">
                        {prod?.name ?? po.product_id}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {prod?.product_code}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {sup?.supplier_name ?? po.supplier_id}
                    </td>
                    <td className="px-3 py-2.5">
                      <div>발주: {po.order_date}</div>
                      <div className="font-medium text-blue-700">
                        입항: {po.expected_arrival_date}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold">
                      {fmtNum(po.quantity_mt, 2)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-emerald-700">
                      {fmtNum(po.received_qty_mt, 2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-blue-700">
                      {fmtNum(remaining, 2)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-col gap-1">
                        <POStatusBadge status={po.status} />
                        <select
                          value={po.status}
                          onChange={(e) =>
                            handleStatusChange(po.id, e.target.value as POStatus)
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px]"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        disabled={!canReceive}
                        onClick={() => openReceiveModal(po)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        입고처리
                      </button>
                    </td>
                  </tr>
                );
              })}
              {purchaseOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    등록된 발주(PO)가 없습니다. 초기 미입고 잔량은 0이며, 발주 추천
                    탭 또는 상단 버튼에서 PO를 등록할 수 있습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {receipts.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            부분/완료 입고 이력 ({receipts.length}건)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">입고일</th>
                  <th className="px-3 py-2">PO ID</th>
                  <th className="px-3 py-2 text-right">입고수량(MT)</th>
                  <th className="px-3 py-2">비고</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {receipts.map((r) => {
                  const po = purchaseOrders.find(
                    (p) => p.id === r.purchase_order_id
                  );
                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-2">{r.receipt_date}</td>
                      <td className="px-3 py-2 font-mono">
                        {po?.po_number ?? r.purchase_order_id}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                        +{fmtNum(r.received_qty_mt, 2)} MT
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {r.notes || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {receivePo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleReceive}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                PO 입고 처리 ({receivePo.po_number})
              </h3>
              <button
                type="button"
                onClick={() => setReceivePo(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              발주량 {fmtNum(receivePo.quantity_mt, 2)} MT 중 기입고{" "}
              {fmtNum(receivePo.received_qty_mt, 2)} MT · 잔량{" "}
              {fmtNum(receivePo.quantity_mt - receivePo.received_qty_mt, 2)} MT
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                금회 입고량 (MT)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={receiveQty}
                onChange={(e) => setReceiveQty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                실제 입고일
              </label>
              <input
                type="date"
                value={receiveDate}
                onChange={(e) => setReceiveDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                메모
              </label>
              <input
                type="text"
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
                placeholder="예: 1차 컨테이너 통관 입고"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceivePo(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
              >
                취소
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                입고 확정 및 현재고 반영
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
