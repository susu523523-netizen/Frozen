"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { addDays } from "@/lib/calculator";
import type {
  POStatus,
  ProductCalculation,
  Supplier,
  SupplierProduct,
} from "@/lib/types";
import { fmtNum } from "./Formatters";

interface Props {
  calc: ProductCalculation | null;
  suppliers: Supplier[];
  supplierProducts: SupplierProduct[];
  asOfDate: string;
  onClose: () => void;
  onConfirmed: () => Promise<void>;
}

export function ConfirmOrderModal({
  calc,
  suppliers,
  supplierProducts,
  asOfDate,
  onClose,
  onConfirmed,
}: Props) {
  const [supplierId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState(asOfDate);
  const [quantityMt, setQuantityMt] = useState("21");
  const [expectedArrivalDate, setExpectedArrivalDate] = useState("");
  const [status, setStatus] = useState<POStatus>("Confirmed");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!calc) return;
    const defaultSupplierId =
      calc.preferredSupplier?.id ??
      suppliers.find((s) => s.country === calc.product.origin_country)?.id ??
      suppliers[0]?.id ??
      "";
    setSupplierId(defaultSupplierId);
    setOrderDate(asOfDate);
    const recQty =
      calc.finalRecommendedMt && calc.finalRecommendedMt > 0
        ? calc.finalRecommendedMt
        : calc.containerCapacityMt;
    setQuantityMt(String(recQty));
    const sup = suppliers.find((s) => s.id === defaultSupplierId);
    const lt = sup?.lead_time_days ?? calc.leadTimeDays ?? 30;
    setExpectedArrivalDate(addDays(asOfDate, lt));
    setStatus("Confirmed");
    setNotes("");
    setError(null);
  }, [calc, suppliers, asOfDate]);

  if (!calc) return null;

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);
  const link = supplierProducts.find(
    (sp) => sp.product_id === calc.product.id && sp.supplier_id === supplierId
  );
  const effectiveLeadTime =
    selectedSupplier?.lead_time_days ?? calc.leadTimeDays ?? 30;
  const effectiveContainerMt =
    link?.container_capacity_mt ??
    selectedSupplier?.container_capacity_mt ??
    calc.containerCapacityMt;
  const containersCount =
    Number(quantityMt) > 0
      ? (Number(quantityMt) / effectiveContainerMt).toFixed(2)
      : "0";

  const handleSupplierOrDateChange = (
    nextSupplierId: string,
    nextOrderDate: string
  ) => {
    setSupplierId(nextSupplierId);
    setOrderDate(nextOrderDate);
    const sup = suppliers.find((s) => s.id === nextSupplierId);
    const lt = sup?.lead_time_days ?? calc.leadTimeDays ?? 30;
    if (nextOrderDate) {
      setExpectedArrivalDate(addDays(nextOrderDate, lt));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: calc.product.id,
          supplier_id: supplierId,
          order_date: orderDate,
          quantity_mt: Number(quantityMt),
          expected_arrival_date: expectedArrivalDate,
          status,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "발주 확정 실패");
      await onConfirmed();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">발주 확정</h3>
            <p className="text-xs text-slate-500">
              {calc.product.product_code} · {calc.product.name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {calc.hasUnverifiedUnit && (
            <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
              주의: 이 품목의 관리단위({calc.product.management_unit}) → MT
              환산은 추정치입니다. 발주 확정 전 포장중량을 확인하세요.
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
            <div>
              <span className="text-slate-500">예상 가용재고</span>
              <div className="font-bold tabular-nums">
                {fmtNum(calc.projectedAvailableMt, 2)} MT
              </div>
            </div>
            <div>
              <span className="text-slate-500">목표재고</span>
              <div className="font-bold tabular-nums">
                {fmtNum(calc.targetStockMt, 2)} MT
              </div>
            </div>
            <div>
              <span className="text-slate-500">시스템 추천 (21MT)</span>
              <div className="font-bold tabular-nums text-blue-700">
                {fmtNum(calc.finalRecommendedMt, 0)} MT (
                {calc.recommendedContainers ?? 0}C)
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              공급업체 (권역 리드타임: {effectiveLeadTime}일)
            </label>
            <select
              value={supplierId}
              onChange={(e) =>
                handleSupplierOrDateChange(e.target.value, orderDate)
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplier_name} ({s.country} ·{" "}
                  {s.lead_time_days !== null
                    ? `${s.lead_time_days}일`
                    : "리드타임 미설정"}
                  )
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                발주일
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) =>
                  handleSupplierOrDateChange(supplierId, e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                발주량 (MT) · 약 {containersCount} 컨테이너
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={quantityMt}
                onChange={(e) => setQuantityMt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                초기 상태
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as POStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Confirmed">Confirmed (확정 - 미입고 반영)</option>
                <option value="Draft">Draft (초안 - 미입고 제외)</option>
                <option value="In Production">In Production (생산중)</option>
                <option value="Shipped">Shipped (선적완료)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              비고 (MOQ / 혼적 메모)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="예: 1컨테이너 21MT 단독 선적"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? "저장 중..." : "PO 등록 및 시뮬레이션 반영"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
