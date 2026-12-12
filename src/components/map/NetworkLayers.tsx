import { BusFront, Layers, TrainFront } from 'lucide-react';

export type Network = 'metro' | 'brt' | 'both';
const options = [
  ['metro', 'مترو', TrainFront],
  ['brt', 'BRT', BusFront],
  ['both', 'هر دو', Layers],
] as const;

export default function NetworkLayers({ value, onChange }: { value: Network; onChange: (network: Network) => void }) {
  return (
    <div role="group" aria-label="لایه‌های نقشه" className="glass-frame glass-strong absolute top-3 right-3 z-[490] flex rounded-full p-1 shadow-md">
      {options.map(([id, label, Icon]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
          className={`flex min-h-10 items-center justify-center gap-1 rounded-full px-3 text-xs font-black transition-colors ${id === value ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700'}`}>
          <Icon size={16} aria-hidden />{label}
        </button>
      ))}
    </div>
  );
}
