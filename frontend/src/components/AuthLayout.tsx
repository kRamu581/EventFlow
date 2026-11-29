import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Zap, Lock, RefreshCw } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  footerPrompt?: {
    text: string;
    linkText: string;
    linkTo: string;
  };
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  title,
  subtitle,
  footerPrompt,
}) => {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Informational Panel (Desktop Only) */}
        <div className="hidden lg:flex lg:col-span-5 bg-gray-900 text-white p-10 flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-2 mb-10">
              <span className="w-8 h-8 rounded-lg bg-[#E11D48] text-white flex items-center justify-center font-black text-sm tracking-wider shadow-xs">
                EF
              </span>
              <span className="text-xl font-bold tracking-tight text-white">EventFlow</span>
            </Link>

            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium text-rose-300 bg-rose-950/60 border border-rose-800/60">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
                Transaction-Safe Platform
              </div>
              <h2 className="text-2xl font-bold tracking-tight leading-snug text-white">
                Guaranteed seat reservations at scale.
              </h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Experience fairness and reliability with row-level locks, automatic hold release, and duplicate-proof confirmations.
              </p>
            </div>

            <div className="mt-10 space-y-3.5 border-t border-gray-800 pt-8 text-xs text-gray-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Zero overselling even under high concurrency</span>
              </div>
              <div className="flex items-start gap-2.5">
                <RefreshCw className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>Automatic 2-minute seat hold release</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>Full cryptographic idempotency protection</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Real-time PostgreSQL seat synchronization</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-8 border-t border-gray-800 text-[11px] text-gray-500">
            Discover • Connect • Experience
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-white">
          <div className="w-full max-w-md mx-auto">
            {/* Mobile Brand Header */}
            <div className="lg:hidden text-center mb-6">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#E11D48] text-white flex items-center justify-center font-black text-sm tracking-wider">
                  EF
                </span>
                <span className="text-xl font-bold tracking-tight text-gray-900">EventFlow</span>
              </Link>
            </div>

            {/* Form Title & Subtitle */}
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Form Content */}
            {children}

            {/* Footer Prompt */}
            {footerPrompt && (
              <div className="mt-8 pt-6 border-t border-gray-100 text-center">
                <p className="text-sm text-gray-600">
                  {footerPrompt.text}{' '}
                  <Link
                    to={footerPrompt.linkTo}
                    className="font-semibold text-gray-900 hover:text-[#E11D48] transition-colors"
                  >
                    {footerPrompt.linkText}
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
