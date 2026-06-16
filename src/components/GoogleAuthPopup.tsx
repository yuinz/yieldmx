import React, { useState } from 'react';

export default function GoogleAuthPopup() {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customEmail, setCustomEmail] = useState('');
  const [customName, setCustomName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSelectAccount = (email: string, name: string) => {
    setIsLoading(true);
    setTimeout(() => {
      if (window.opener) {
        window.opener.postMessage(
          {
            type: 'GOOGLE_AUTH_SUCCESS',
            user: { email, name },
          },
          window.location.origin
        );
        window.close();
      } else {
        setIsLoading(false);
        alert('Parent window not found. Please log in directly.');
      }
    }, 1000);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customEmail.trim() || !customName.trim()) return;
    handleSelectAccount(customEmail.trim(), customName.trim());
  };

  return (
    <div className="min-h-screen bg-[#F0F4F9] flex flex-col justify-between items-center p-4 font-sans select-none text-[#1F1F1F]">
      <div className="flex-1 flex items-center justify-center w-full max-w-[450px]">
        <div className="bg-white rounded-[28px] p-8 sm:p-10 shadow-[0_1px_3px_0_rgba(60,64,67,0.3),0_4px_8px_3px_rgba(60,64,67,0.15)] w-full flex flex-col items-center">
          
          {/* Google Multi-colored Logo */}
          <div className="flex items-center gap-0.5 text-[24px] font-medium tracking-tight mb-4">
            <span className="text-[#4285F4] font-semibold">G</span>
            <span className="text-[#EA4335] font-semibold">o</span>
            <span className="text-[#FBBC05] font-semibold">o</span>
            <span className="text-[#4285F4] font-semibold">g</span>
            <span className="text-[#34A853] font-semibold">l</span>
            <span className="text-[#EA4335] font-semibold">e</span>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 w-full">
              <div className="h-8 w-8 border-4 border-[#4285F4] border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-sm font-medium text-[#1F1F1F]">Signing you in...</p>
              <p className="text-xs text-slate-400 mt-1">Connecting to YieldMax</p>
            </div>
          ) : !showCustomInput ? (
            <div className="w-full text-center flex flex-col items-center">
              <h1 className="text-[24px] font-normal leading-[32px] mb-2">Choose an account</h1>
              <p className="text-sm text-[#444746] mb-6 flex items-center gap-1">
                to continue to <span className="font-bold text-[#A81C24] font-sans">YieldMax</span>
              </p>

              {/* Predefined Account Options */}
              <div className="w-full space-y-0.5 border-y border-[#E0E2EC] divide-y divide-[#E0E2EC]">
                <button
                  onClick={() => handleSelectAccount('user.yieldmax@gmail.com', 'YieldMax Core Operator')}
                  className="w-full flex items-center gap-3 py-3 px-2 text-left hover:bg-[#F2F5FA] active:bg-[#E8EDF4] transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-full bg-[#1A73E8] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    Y
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-[#1F1F1F] truncate">YieldMax Core Operator</span>
                    <span className="block text-xs text-[#444746] truncate">user.yieldmax@gmail.com</span>
                  </div>
                </button>

                <button
                  onClick={() => handleSelectAccount('tsla.operator@gmail.com', 'Tesla Sandbox Operator')}
                  className="w-full flex items-center gap-3 py-3 px-2 text-left hover:bg-[#F2F5FA] active:bg-[#E8EDF4] transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-full bg-[#34A853] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    T
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-[#1F1F1F] truncate">Tesla Sandbox Operator</span>
                    <span className="block text-xs text-[#444746] truncate">tsla.operator@gmail.com</span>
                  </div>
                </button>

                <button
                  onClick={() => setShowCustomInput(true)}
                  className="w-full flex items-center gap-3 py-3 px-2 text-left hover:bg-[#F2F5FA] active:bg-[#E8EDF4] transition-colors cursor-pointer text-[#0B57D0]"
                >
                  <div className="h-10 w-10 rounded-full border border-[#E0E2EC] flex items-center justify-center shrink-0">
                    <svg className="h-5 w-5 text-[#0B57D0]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                  </div>
                  <span className="text-sm font-medium">Use another account</span>
                </button>
              </div>

              <div className="w-full text-left text-xs text-[#444746] mt-6 leading-relaxed">
                To continue, Google will share your name, email address, language preference, and profile picture with YieldMax.
              </div>
            </div>
          ) : (
            <div className="w-full text-left flex flex-col">
              <button
                onClick={() => setShowCustomInput(false)}
                className="self-start text-[#0B57D0] text-xs font-semibold hover:underline mb-4 flex items-center gap-1 cursor-pointer"
              >
                ← Back
              </button>
              <h1 className="text-[24px] font-normal leading-[32px] text-center mb-2">Sign in with Google</h1>
              <p className="text-sm text-[#444746] text-center mb-6">
                to continue to <span className="font-bold text-[#A81C24] font-sans">YieldMax</span>
              </p>

              <form onSubmit={handleCustomSubmit} className="space-y-4 w-full font-sans">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#444746]">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="John Doe"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#747775] rounded-[4px] text-sm focus:outline-none focus:border-[#0B57D0] focus:ring-1 focus:ring-[#0B57D0]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#444746]">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="john.doe@gmail.com"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-[#747775] rounded-[4px] text-sm focus:outline-none focus:border-[#0B57D0] focus:ring-1 focus:ring-[#0B57D0]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-[#0B57D0] text-white hover:bg-[#0842A0] text-sm font-semibold rounded-full transition-colors mt-6 shadow-sm cursor-pointer"
                >
                  Next
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Google Footer Links */}
      <footer className="w-full max-w-[450px] flex justify-between text-[11px] text-[#444746] px-4 select-none font-sans pb-4">
        <div className="flex gap-4">
          <a href="#" className="hover:underline">English (United States)</a>
        </div>
        <div className="flex gap-4">
          <a href="#" className="hover:underline">Help</a>
          <a href="#" className="hover:underline">Privacy</a>
          <a href="#" className="hover:underline">Terms</a>
        </div>
      </footer>
    </div>
  );
}
