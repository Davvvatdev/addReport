'use client';

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function StatsChart({ data }: { data: { name: string; count: number }[] }) {
  const colors = ['#f59e0b', '#2563eb', '#10b981', '#e11d48', '#0284c7', '#0d9488', '#94a3b8'];

  return (
    <div className="mt-4 h-72 w-full select-none" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 15, right: 10, left: -20, bottom: 20 }}>
          <XAxis 
            dataKey="name" 
            tick={{ fontSize: 11, fill: 'var(--color-slate-600)', fontWeight: 600, fontFamily: 'var(--font-vazirmatn)' }} 
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-15}
            textAnchor="end"
          />
          <YAxis 
            tick={{ fontSize: 11, fill: 'var(--color-slate-400)' }} 
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip 
            cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
            contentStyle={{
              borderRadius: '16px',
              border: '1px solid var(--border)',
              background: 'var(--panel-raised)',
              backdropFilter: 'blur(16px)',
              color: 'var(--foreground)',
              boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.25)',
              fontFamily: 'var(--font-vazirmatn)',
              textAlign: 'right',
              padding: '8px 12px',
            }}
            formatter={(value) => [`${Number(value).toLocaleString('fa-IR')} گزارش`, 'تعداد']}
            labelStyle={{ fontWeight: 800, color: 'var(--foreground)', marginBottom: '2px' }}
          />
          <Bar dataKey="count" radius={[8, 8, 2, 2]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
