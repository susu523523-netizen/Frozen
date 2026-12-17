"use client";

import React, { useMemo, useState } from "react";
import { Download, LineChart, Search, ShoppingCart } from "lucide-react";
import type { ProductCalculation, RegionType } from "@/lib/types";
import { AlertBadge, RegionBadge, fmtNum } from "./Formatters";

interface Props {
  calculations: ProductCalculation[];
  regionFilter: "ALL" | RegionType;
  onRegionFilterChange: (region: "ALL" | RegionType) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onOpenSimulation: (calc: ProductCalculation) => void;
  onOpenOrderModal: (calc: ProductCalculation) => void;
}

export function RecommendationsTab({
  calculations,
  regionFilter,
  onRegionFilterChange,
  statusFilter,
  onStatusFilterChange,
  onOpenSimulation,
  onOpenOrderModal,
}: Props) {
  const [search, setSearch] = useState("");
  const [onlyRecommended, setOnlyRecommended] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return calculations.filter((c) => {
      if (regionFilter !== "ALL" && c.product.region !== regionFilter)
        return false;
      if (statusFilter === "STOCKOUT" && !c.stockoutRisk) return false;
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "STOCKOUT" &&
        c.alertStatus !== statusFilter
      ) {
        return false;
      }
      if (onlyRecommended && (!c.finalRecommendedMt || c.finalRecommendedMt <= 0)) {
        return false;
      }
      if (q) {
        const hay = `${c.product.product_code} ${c.product.name} ${c.product.origin_country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [calculations, regionFilter, statusFilter, onlyRecommended, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="품번, 품명, 원산지 검색..."
              className="w-60 rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) =>
              onRegionFilterChange(e.target.value as "ALL" | RegionType)
            }
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="ALL">전체 권역</option>
            <option value="유럽">유럽 (90일)</option>
            <option value="베트남">베트남 (30일)</option>
            <option value="기타">기타 (미설정)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="ALL">전체 상태</option>
            <option value="긴급">긴급 (발주점 이하)</option>
            <option value="주의">주의 (7일내 도달)</option>
            <option value="STOCKOUT">입고 전 품절 위험</option>
            <option value="정상">정상</option>
            <option value="데이터 확인">데이터 확인 필요</option>
          </select>

          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyRecommended}
              onChange={(e) => setOnlyRecommended(e.target.checked)}
              className="rounded border-slate-300"
            />
            추천 발주량 &gt; 0 만 보기
          </label>
        </div>

        <a
          href="/api/export"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          발주 추천 엑셀 다운로드
        </a>
      </div>

      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
        <strong>계산 기준 (PRD v3.0):</strong> 월평균 판매량은 최근 3개월 평균값 직접
        사용 · 일평균 = 월평균 ÷ 30 · 안전재고 = 월평균 × 1개월 · 발주점 및 목표재고 =
        일평균 × 리드타임 + 안전재고 · 21 MT 단위 올림 · 관리단위 환산(EA/BOX→MT)은
        ERP 확인 전 추정치로 표시됩니다.
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3">품목 / 원산지</th>
                <th className="px-3 py-3 text-right">현재고(MT)</th>
                <th className="px-3 py-3 text-right">미입고(MT)</th>
                <th className="px-3 py-3 text-right">예상가용(MT)</th>
                <th className="px-3 py-3 text-right">월/일평균(MT)</th>
                <th className="px-3 py-3 text-right">안전재고</th>
                <th className="px-3 py-3 text-right">발주점/목표</th>
                <th className="px-3 py-3 text-right">기본추천</th>
                <th className="px-3 py-3 text-right">21MT 최종추천</th>
                <th className="px-3 py-3">상태 / 발주필요일</th>
                <th className="px-3 py-3 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filtered.map((c) => (
                <tr key={c.product.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-400">
                        {c.product.product_code}
                      </span>
                      <RegionBadge region={c.product.region} />
                      <span className="text-[11px] text-slate-500">
                        {c.product.origin_country} (
                        {c.leadTimeDays !== null ? `${c.leadTimeDays}일` : "미설정"}
                        )
                      </span>
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {c.product.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {c.product.specification} · {c.product.management_unit}(
                      {c.product.kg_per_unit}kg)
                      {c.hasUnverifiedUnit && (
                        <span className="ml-1.5 rounded bg-sky-50 px-1 py-0.5 text-[10px] font-medium text-sky-700">
                          추정 MT
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="font-medium">{fmtNum(c.onHandMt, 2)}</div>
                    <div className="text-[10px] text-slate-400">
                      {fmtNum(c.inventory.on_hand_qty, 0)}{" "}
                      {c.product.management_unit}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right text-blue-700">
                    {fmtNum(c.openInboundMt, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {fmtNum(c.projectedAvailableMt, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {c.monthlyAvgSalesMt !== null ? (
                      <>
                        <div>{fmtNum(c.monthlyAvgSalesMt, 2)}</div>
                        <div className="text-[10px] text-slate-400">
                          일 {fmtNum(c.dailyAvgSalesMt, 3)}
                        </div>
                      </>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {fmtNum(c.safetyStockMt, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {fmtNum(c.reorderPointMt, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {fmtNum(c.baseRecommendedMt, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {c.finalRecommendedMt !== null ? (
                      <span
                        className={`font-bold ${
                          c.finalRecommendedMt > 0
                            ? "text-blue-700"
                            : "text-slate-400"
                        }`}
                      >
                        {fmtNum(c.finalRecommendedMt, 0)} MT
                        {c.recommendedContainers
                          ? ` (${c.recommendedContainers}C)`
                          : ""}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <AlertBadge
                      status={c.alertStatus}
                      stockoutRisk={c.stockoutRisk}
                    />
                    <div className="mt-1 text-[10px] text-slate-500">
                      {!c.calculable
                        ? c.dataWarnings.filter((w) => w !== "관리단위 환산 추정치").join(", ")
                        : c.stockoutDate
                          ? `품절예상: ${c.stockoutDate}`
                          : c.orderNeededDate
                            ? `발주필요일: ${c.orderNeededDate}`
                            : "수요 없음"}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        onClick={() => onOpenSimulation(c)}
                        title="날짜별 시뮬레이션"
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <LineChart className="h-3 w-3" />
                        시뮬레이션
                      </button>
                      <button
                        onClick={() => onOpenOrderModal(c)}
                        disabled={!c.calculable}
                        className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <ShoppingCart className="h-3 w-3" />
                        발주확정
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    조건에 해당하는 품목이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
