'use client';

import { BusFront, Layers, TrainFront } from 'lucide-react';
import { GlassSegmented } from '@/components/glass';

export type Network = 'metro' | 'brt' | 'both';
const options = [
  ['metro', 'مترو', TrainFront],
  ['brt', 'BRT', BusFront],
  ['both', 'هر دو', Layers],
] as const;

export default function NetworkLayers({ value, onChange }: { value: Network; onChange: (network: Network) => void }) {
  return (
    <div className="rounded-full shadow-[0_10px_28px_-12px_rgb(30_58_138/26%),0_2px_6px_rgb(15_23_42/6%)]">
      <GlassSegmented
        label="لایه‌های نقشه"
        size="lg"
        value={value}
        onValueChange={onChange}
        items={options.map(([id, label, Icon]) => ({
          value: id,
          label: (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold">
              <Icon size={15} aria-hidden />
              {label}
            </span>
          ),
        }))}
      />
    </div>
  );
}
