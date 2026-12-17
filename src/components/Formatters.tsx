"use client";

import React from "react";
import type { AlertStatus, POStatus, RegionType } from "@/lib/types";

export function fmtNum(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "-";
  return val.toLocaleString("ko-KR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function AlertBadge({
  status,
  stockoutRisk,
}: {
  status: AlertStatus;
  stockoutRisk?: boolean;
}) {
  const styles: Record<AlertStatus, string> = {
    긴급: "bg-rose-50 text-rose-700 border-rose-200",
    주의: "bg-amber-50 text-amber-700 border-amber-200",
    정상: "bg-emerald-50 text-emerald-700 border-emerald-200",
    "데이터 확인": "bg-slate-100 text-slate-700 border-slate-300",
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
      >
        {status}
      </span>
      {stockoutRisk && (
        <span className="inline-flex items-center rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white">
          입고전품절
        </span>
      )}
    </div>
  );
}

export function RegionBadge({ region }: { region: RegionType }) {
  const styles: Record<RegionType, string> = {
    유럽: "bg-indigo-50 text-indigo-700 border-indigo-200",
    베트남: "bg-teal-50 text-teal-700 border-teal-200",
    기타: "bg-zinc-100 text-zinc-600 border-zinc-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${styles[region]}`}
    >
      {region}
    </span>
  );
}

export function POStatusBadge({ status }: { status: POStatus }) {
  const styles: Record<POStatus, string> = {
    Draft: "bg-slate-100 text-slate-700 border-slate-200",
    Confirmed: "bg-blue-50 text-blue-700 border-blue-200",
    "In Production": "bg-violet-50 text-violet-700 border-violet-200",
    Shipped: "bg-cyan-50 text-cyan-700 border-cyan-200",
    Partial: "bg-amber-50 text-amber-700 border-amber-200",
    Received: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Cancelled: "bg-rose-50 text-rose-600 border-rose-200 line-through",
  };
  const labels: Record<POStatus, string> = {
    Draft: "Draft (초안)",
    Confirmed: "Confirmed (확정)",
    "In Production": "In Production (생산중)",
    Shipped: "Shipped (선적완료)",
    Partial: "Partial (부분입고)",
    Received: "Received (입고완료)",
    Cancelled: "Cancelled (취소)",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
