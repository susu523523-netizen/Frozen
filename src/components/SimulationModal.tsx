"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, X } from "lucide-react";
import type { ProductCalculation } from "@/lib/types";
import { AlertBadge, fmtNum } from "./Formatters";

interface Props {
  calc: ProductCalculation | null;
  onClose: () => void;
  onOpenOrderModal?: (calc: ProductCalculation) => void;
}

export function SimulationModal({ calc, onClose, onOpenOrderModal }: Props) {
  if (!calc) return null;

  const chartData = calc.simulation.map((d) => ({
    date: d.date.slice(5),
    fullDate: d.date,
    stock: d.stockAfterSalesMt,
    incoming: d.incomingMt,
  }));

  const firstZeroDay = calc.simulation.find((d) => d.stockAfterSalesMt <= 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
                {calc.product.product_code}
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                {calc.product.name}
              </h3>
              <AlertBadge
                status={calc.alertStatus}
                stockoutRisk={calc.stockoutRisk}
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              기준일: {calc.asOfDate} · 원산지: {calc.product.origin_country} (
              {calc.product.region}) · 리드타임: {calc.leadTimeDays ?? "미설정"}일 ·
              판매기준: {calc.salesBasisLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!calc.calculable ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-semibold">시뮬레이션 불가 (데이터 확인 필요)</p>
              <p className="mt-1">누락 사유: {calc.dataWarnings.join(", ")}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">현재고</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {fmtNum(calc.onHandMt, 2)} MT
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">확정 미입고</div>
                  <div className="mt-1 text-base font-bold tabular-nums text-blue-700">
                    {fmtNum(calc.openInboundMt, 2)} MT
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">일평균 판매</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {fmtNum(calc.dailyAvgSalesMt, 3)} MT/일
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">발주점 / 목표재고</div>
                  <div className="mt-1 text-base font-bold tabular-nums">
                    {fmtNum(calc.reorderPointMt, 2)} MT
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-xs text-emerald-700">최종 추천 (21MT)</div>
                  <div className="mt-1 text-base font-bold tabular-nums text-emerald-800">
                    {fmtNum(calc.finalRecommendedMt, 0)} MT (
                    {calc.recommendedContainers}C)
                  </div>
                </div>
              </div>

              {calc.stockoutRisk && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <span className="font-semibold">입고 전 품절 위험:</span>{" "}
                    {calc.stockoutDate} 기준 예상 재고가 0 MT 이하로 떨어집니다.
                    {calc.nextArrivalDate
                      ? ` (다음 입고 예정일: ${calc.nextArrivalDate})`
                      : " (현재 등록된 미입고 발주 없음)"}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-800">
                    날짜별 예상 재고 추이 ({calc.simulation.length}일 시뮬레이션)
                  </h4>
                  {firstZeroDay && (
                    <span className="text-xs font-medium text-rose-600">
                      최초 재고 소진 예상일: {firstZeroDay.date}
                    </span>
                  )}
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={18} />
                      <YAxis tick={{ fontSize: 11 }} unit=" MT" width={58} />
                      <Tooltip
                        formatter={(value: number, name: string) => [
                          `${fmtNum(value, 2)} MT`,
                          name === "stock" ? "예상 재고" : "입고량",
                        ]}
                        labelFormatter={(label) => `날짜: ${label}`}
                      />
                      {calc.reorderPointMt !== null && (
                        <ReferenceLine
                          y={calc.reorderPointMt}
                          stroke="#f59e0b"
                          strokeDasharray="4 4"
                          label={{
                            value: `발주점 (${fmtNum(calc.reorderPointMt, 1)} MT)`,
                            position: "insideTopRight",
                            fill: "#d97706",
                            fontSize: 11,
                          }}
                        />
                      )}
                      {calc.safetyStockMt !== null && (
                        <ReferenceLine
                          y={calc.safetyStockMt}
                          stroke="#10b981"
                          strokeDasharray="2 2"
                          label={{
                            value: `안전재고 (${fmtNum(calc.safetyStockMt, 1)} MT)`,
                            position: "insideBottomRight",
                            fill: "#059669",
                            fontSize: 11,
                          }}
                        />
                      )}
                      <ReferenceLine y={0} stroke="#ef4444" strokeWidth={1.5} />
                      <Area
                        type="monotone"
                        dataKey="stock"
                        stroke="#2563eb"
                        fill="#dbeafe"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">일자</th>
                        <th className="px-3 py-2 text-right">기초/입고전(MT)</th>
                        <th className="px-3 py-2 text-right">입고예정(MT)</th>
                        <th className="px-3 py-2 text-right">일판매(MT)</th>
                        <th className="px-3 py-2 text-right">기말예상(MT)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {calc.simulation.slice(0, 95).map((day) => (
                        <tr
                          key={day.date}
                          className={
                            day.stockAfterSalesMt <= 0
                              ? "bg-rose-50/70"
                              : day.incomingMt > 0
                                ? "bg-blue-50/60"
                                : ""
                          }
                        >
                          <td className="px-3 py-1.5 font-medium">{day.date}</td>
                          <td className="px-3 py-1.5 text-right">
                            {fmtNum(day.stockBeforeSalesMt - day.incomingMt, 2)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold text-blue-700">
                            {day.incomingMt > 0 ? `+${fmtNum(day.incomingMt, 2)}` : "-"}
                          </td>
                          <td className="px-3 py-1.5 text-right text-slate-500">
                            -{fmtNum(day.dailySalesMt, 3)}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right font-semibold ${
                              day.stockAfterSalesMt <= 0
                                ? "text-rose-600"
                                : "text-slate-800"
                            }`}
                          >
                            {fmtNum(day.stockAfterSalesMt, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
          {calc.calculable && onOpenOrderModal && (
            <button
              onClick={() => {
                onClose();
                onOpenOrderModal(calc);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              이 품목 발주 확정 진행
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
