"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Package,
  Ship,
  TrendingUp,
} from "lucide-react";
import type { ProductCalculation, RegionType } from "@/lib/types";
import { AlertBadge, RegionBadge, fmtNum } from "./Formatters";

interface SummaryStats {
  totalProducts: number;
  urgentCount: number;
  warningCount: number;
  normalCount: number;
  dataCheckCount: number;
  stockoutRiskCount: number;
  totalOpenInboundMt: number;
  totalRecommendedMt: number;
}

interface Props {
  asOfDate: string;
  blankCount: number;
  summary: SummaryStats;
  calculations: ProductCalculation[];
  regionFilter: "ALL" | RegionType;
  onRegionFilterChange: (region: "ALL" | RegionType) => void;
  onSelectStatusFilter: (status: string) => void;
  onOpenSimulation: (calc: ProductCalculation) => void;
  onOpenOrderModal: (calc: ProductCalculation) => void;
}

export function DashboardTab({
  asOfDate,
  blankCount,
  summary,
  calculations,
  regionFilter,
  onRegionFilterChange,
  onSelectStatusFilter,
  onOpenSimulation,
  onOpenOrderModal,
}: Props) {
  const filtered =
    regionFilter === "ALL"
      ? calculations
      : calculations.filter((c) => c.product.region === regionFilter);

  const regionChartData = (["유럽", "베트남", "기타"] as RegionType[]).map(
    (region) => {
      const items = calculations.filter((c) => c.product.region === region);
      return {
        region:
          region === "유럽"
            ? "유럽 (90일)"
            : region === "베트남"
              ? "베트남 (30일)"
              : "기타 (미설정)",
        긴급: items.filter((i) => i.alertStatus === "긴급").length,
        주의: items.filter((i) => i.alertStatus === "주의").length,
        정상: items.filter((i) => i.alertStatus === "정상").length,
        데이터확인: items.filter((i) => i.alertStatus === "데이터 확인").length,
      };
    }
  );

  const urgentAndRisk = filtered
    .filter(
      (c) =>
        c.alertStatus === "긴급" ||
        c.alertStatus === "주의" ||
        c.stockoutRisk
    )
    .sort((a, b) => {
      if (a.stockoutRisk !== b.stockoutRisk) return a.stockoutRisk ? -1 : 1;
      const order = { 긴급: 0, 주의: 1, 정상: 2, "데이터 확인": 3 };
      if (order[a.alertStatus] !== order[b.alertStatus]) {
        return order[a.alertStatus] - order[b.alertStatus];
      }
      return (b.finalRecommendedMt ?? 0) - (a.finalRecommendedMt ?? 0);
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="rounded-md bg-slate-900 px-2.5 py-1 font-semibold text-white">
            재고 기준일: {asOfDate}
          </span>
          <span>유럽 90일 · 베트남 30일 · 컨테이너 21 MT</span>
          <span className="text-slate-300">|</span>
          <span>
            안전재고 = 최근 3개월 월평균 × 1개월 · 기말재고 공란 {blankCount}건 0
            초기화 반영
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(["ALL", "유럽", "베트남", "기타"] as const).map((r) => (
            <button
              key={r}
              onClick={() => onRegionFilterChange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                regionFilter === r
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {r === "ALL" ? "전체 권역" : r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <button
          onClick={() => onSelectStatusFilter("ALL")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>전체 품목</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {filtered.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            전체 {summary.totalProducts}개 중 표시
          </div>
        </button>

        <button
          onClick={() => onSelectStatusFilter("긴급")}
          className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-left shadow-sm transition hover:border-rose-400"
        >
          <div className="flex items-center justify-between text-xs font-medium text-rose-700">
            <span>긴급 (발주점 이하)</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-rose-700">
            {filtered.filter((c) => c.alertStatus === "긴급").length}
          </div>
          <div className="mt-1 text-[11px] text-rose-600">즉시 발주 검토</div>
        </button>

        <button
          onClick={() => onSelectStatusFilter("주의")}
          className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-left shadow-sm transition hover:border-amber-400"
        >
          <div className="flex items-center justify-between text-xs font-medium text-amber-700">
            <span>주의 (7일내 도달)</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-amber-700">
            {filtered.filter((c) => c.alertStatus === "주의").length}
          </div>
          <div className="mt-1 text-[11px] text-amber-600">사전 발주 준비</div>
        </button>

        <button
          onClick={() => onSelectStatusFilter("STOCKOUT")}
          className="rounded-xl border border-red-200 bg-white p-4 text-left shadow-sm transition hover:border-red-400"
        >
          <div className="flex items-center justify-between text-xs font-medium text-red-700">
            <span>입고 전 품절 위험</span>
            <TrendingUp className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-red-600">
            {filtered.filter((c) => c.stockoutRisk).length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            리드타임 내 재고 0 예상
          </div>
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>확정 미입고 잔량</span>
            <Ship className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-blue-700">
            {fmtNum(
              filtered.reduce((acc, c) => acc + c.openInboundMt, 0),
              1
            )}{" "}
            <span className="text-sm font-normal">MT</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Confirmed/Production/Shipped
          </div>
        </div>

        <button
          onClick={() => onSelectStatusFilter("데이터 확인")}
          className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-400"
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>데이터 확인 필요</span>
            <ClipboardList className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-700">
            {filtered.filter((c) => c.alertStatus === "데이터 확인").length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            판매누락·기타원산지 등
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
          <h3 className="mb-1 text-sm font-bold text-slate-900">
            권역별 품목 상태 분포
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            유럽(90일) · 베트남(30일) · 기타(리드타임 미설정)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={32} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="긴급" stackId="a" fill="#e11d48" />
                <Bar dataKey="주의" stackId="a" fill="#f59e0b" />
                <Bar dataKey="정상" stackId="a" fill="#10b981" />
                <Bar dataKey="데이터확인" stackId="a" fill="#94a3b8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                긴급 발주 검토 및 품절 위험 우선 품목 ({urgentAndRisk.length}건)
              </h3>
              <p className="text-xs text-slate-500">
                발주점 도달 품목 및 입고 전 품절 위험 품목 순으로 정렬됩니다.
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              추천 발주 합계:{" "}
              <span className="font-bold text-blue-700 tabular-nums">
                {fmtNum(
                  filtered.reduce(
                    (acc, c) => acc + (c.finalRecommendedMt ?? 0),
                    0
                  ),
                  0
                )}{" "}
                MT
              </span>
            </div>
          </div>

          {urgentAndRisk.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-slate-500">
              <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-500" />
              <p className="text-sm font-medium">
                현재 긴급 발주 또는 품절 위험 품목이 없습니다.
              </p>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">품명</th>
                    <th className="px-3 py-2">권역</th>
                    <th className="px-3 py-2 text-right">가용재고</th>
                    <th className="px-3 py-2 text-right">발주점</th>
                    <th className="px-3 py-2 text-right">21MT 추천</th>
                    <th className="px-3 py-2">상태</th>
                    <th className="px-3 py-2 text-right">액션</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {urgentAndRisk.slice(0, 20).map((c) => (
                    <tr key={c.product.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">
                          {c.product.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {c.product.product_code}
                          {c.stockoutDate ? ` · 품절예상 ${c.stockoutDate}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <RegionBadge region={c.product.region} />
                      </td>
                      <td className="px-3 py-2 text-right">
                        {fmtNum(c.projectedAvailableMt, 2)} MT
                      </td>
                      <td className="px-3 py-2 text-right">
                        {fmtNum(c.reorderPointMt, 2)} MT
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-blue-700">
                        {fmtNum(c.finalRecommendedMt, 0)} MT (
                        {c.recommendedContainers ?? 0}C)
                      </td>
                      <td className="px-3 py-2">
                        <AlertBadge
                          status={c.alertStatus}
                          stockoutRisk={c.stockoutRisk}
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => onOpenSimulation(c)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            추이
                          </button>
                          <button
                            onClick={() => onOpenOrderModal(c)}
                            className="rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                          >
                            발주
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
