"use client";

import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { money } from "@/lib/format";

export type Point = { label: string; revenue: number; margin: number };

export function MarginChart({ data }: { data: Point[] }) {
  return (
    <div className="h-[260px] w-full px-2 pb-3 pt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-400)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-brand-400)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gMar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-good-500)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--color-good-500)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="2 4"
            vertical={false}
            stroke="var(--line)"
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--text-faint)", fontSize: 11 }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tick={{ fill: "var(--text-faint)", fontSize: 11 }}
            tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
          />
          <Tooltip
            cursor={{ stroke: "var(--line-strong)", strokeDasharray: "3 3" }}
            contentStyle={{
              background: "var(--surface-raised)",
              border: "1px solid var(--line)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--text)",
              boxShadow: "0 6px 20px rgba(13,23,30,0.12)",
            }}
            labelStyle={{ color: "var(--text-faint)", marginBottom: 4 }}
            formatter={(v, n) => [money(Number(v)), n === "revenue" ? "Revenue" : "Margin"]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--color-brand-500)"
            strokeWidth={2}
            fill="url(#gRev)"
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 0 }}
          />
          <Area
            type="monotone"
            dataKey="margin"
            stroke="var(--color-good-500)"
            strokeWidth={2}
            fill="url(#gMar)"
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
