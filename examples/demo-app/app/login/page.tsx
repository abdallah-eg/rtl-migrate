'use client';

import { useState } from 'react';
import { cn } from '../../lib/cn';

export default function LoginPage() {
  const [show, setShow] = useState(false);

  return (
    <main className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-blue-600/10 blur-3xl" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />

      <form className="relative w-full max-w-md rounded-2xl rounded-tl-none border border-slate-200 p-6 space-y-4">
        <h1 className="text-left text-2xl font-bold">تسجيل الدخول</h1>

        <div className="relative">
          <input
            className="w-full rounded-lg border pl-10 pr-3 py-2 text-left"
            placeholder="البريد الإلكتروني"
            dir="ltr"
          />
          <span className="absolute left-3 top-2.5 text-slate-400">@</span>
        </div>

        <div className="relative">
          <input type={show ? 'text' : 'password'} className="w-full rounded-lg border pl-10 pr-10 py-2" />
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-2 top-2 rounded p-1 text-slate-500 hover:text-slate-900"
          >
            {show ? 'إخفاء' : 'إظهار'}
          </button>
        </div>

        <button
          type="submit"
          className={cn('w-full rounded-lg bg-blue-600 py-2.5 text-white', 'mt-2 ml-1 border-l-4 border-l-blue-800')}
        >
          دخول
        </button>

        <p className="text-right text-xs text-slate-500">بالدخول أنت توافق على الشروط</p>
      </form>
    </main>
  );
}
