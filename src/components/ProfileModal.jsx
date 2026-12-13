import React, { useState, useEffect } from 'react';
import { User, Hash, Phone, X, ArrowRight } from 'lucide-react';

export const ProfileModal = ({
  isOpen,
  onClose,
  initialName,
  initialReg,
  initialPhone,
  userGroup,
  setUserGroup,
  onSave,
}) => {
  const [name, setName] = useState(initialName || '');
  const [reg, setReg] = useState(initialReg || '');
  const [phone, setPhone] = useState(initialPhone || '');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(initialName || '');
    setReg(initialReg || '');
    setPhone(initialPhone || '');
  }, [initialName, initialReg, initialPhone, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const raw = phone.trim().toLowerCase();
    let syncId = '';
    if (raw.startsWith('tg:')) {
      const digits = raw.slice(3).replace(/\D/g, '');
      if (digits.length < 5) {
        setError('Enter a valid Telegram Sync ID (e.g. tg:123456789).');
        return;
      }
      syncId = `tg:${digits}`;
    } else if (raw) {
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 10) {
        setError('Enter a valid phone (919876543210) or Telegram ID (tg:123456789).');
        return;
      }
      syncId = digits;
    }
    setError('');
    onSave(name.trim(), reg.trim().toUpperCase(), syncId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-3">
            <User className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold tracking-tight text-zinc-100">
            Student Profile & Bot Sync
          </h3>
          <p className="text-xs text-zinc-400 mt-1">
            Optional — paste your Telegram Sync ID (<code className="text-zinc-300">tg:...</code> from <code className="text-zinc-300">/id</code>) to sync with the web app.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-300 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="e.g. Rahul Kumar"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-300 mb-1.5">
              Registration / Roll Number
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="e.g. F24045001"
                value={reg}
                onChange={(e) => {
                  setReg(e.target.value);
                  setError('');
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm font-mono text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 uppercase transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-300 mb-1.5">
              Telegram Sync ID / Phone
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="e.g. tg:123456789 or 919876543210"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError('');
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm font-mono text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              In Telegram bot, send <code className="text-zinc-300">/id</code> and paste the ID here.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-300 mb-1.5">
              Practical Lab Group
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['GR1', 'GR2', 'GR3'].map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setUserGroup(grp)}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold font-mono transition-all cursor-pointer ${
                    userGroup === grp
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-500 shadow-sm'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}

          <div className="pt-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm transition-all active:scale-95 cursor-pointer"
            >
              <span>Save Profile</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
