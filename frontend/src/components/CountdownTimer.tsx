import React, { useState, useEffect } from 'react';
import { Clock, AlertCircle } from 'lucide-react';

interface CountdownTimerProps {
  expiresAt: string;
  onExpired?: () => void;
  initialTotalSeconds?: number;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  expiresAt,
  onExpired,
  initialTotalSeconds = 120,
}) => {
  const calculateRemaining = (): number => {
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  };

  const [remaining, setRemaining] = useState<number>(calculateRemaining);

  useEffect(() => {
    // Immediate initial check
    const current = calculateRemaining();
    setRemaining(current);
    if (current <= 0) {
      onExpired?.();
      return;
    }

    const interval = setInterval(() => {
      const secondsLeft = calculateRemaining();
      setRemaining(secondsLeft);
      if (secondsLeft <= 0) {
        clearInterval(interval);
        onExpired?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const percentage = Math.min(100, Math.max(0, (remaining / initialTotalSeconds) * 100));

  const isLow = remaining > 0 && remaining <= 30;
  const isExpired = remaining <= 0;

  let colorClasses = 'bg-brand-50 border-brand-200 text-brand-900';
  let barColor = 'bg-brand-600';

  if (isExpired) {
    colorClasses = 'bg-rose-50 border-rose-200 text-rose-900';
    barColor = 'bg-rose-600';
  } else if (isLow) {
    colorClasses = 'bg-amber-50 border-amber-200 text-amber-900 animate-pulse';
    barColor = 'bg-amber-500';
  }

  return (
    <div className={`p-4 rounded-xl border ${colorClasses} shadow-sm transition-all`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {isExpired ? (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <Clock className={`w-5 h-5 shrink-0 ${isLow ? 'text-amber-600' : 'text-brand-600'}`} />
          )}
          <span className="text-sm font-semibold">
            {isExpired ? 'Hold Expired' : 'Temporary Seat Hold Reserved'}
          </span>
        </div>
        <span className="font-mono text-lg font-bold">
          {formattedTime}
        </span>
      </div>

      <div className="w-full bg-slate-200/60 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ease-linear rounded-full ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-2 text-xs opacity-80 leading-relaxed">
        {isExpired
          ? 'Your reservation has expired and the seats were returned to public availability.'
          : 'Complete your booking confirmation before the timer reaches zero to secure your seats.'}
      </p>
    </div>
  );
};
