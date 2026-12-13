import { useState } from 'react';

const FormInput = ({ label, type = 'text', value, onChange, name, placeholder, required = true }) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <label className="block">
      <span className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{label}</span>
      <div className="relative mt-1.5">
        <input
          type={inputType}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          autoCapitalize={type === 'email' || isPassword ? 'none' : undefined}
          autoCorrect={type === 'email' || isPassword ? 'off' : undefined}
          spellCheck={type === 'email' || isPassword ? false : undefined}
          className={`w-full min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 bg-secondary/40 px-4 py-2.5 text-base sm:text-sm text-primary placeholder:text-muted/40 outline-none transition focus:border-primary/60 focus:ring-1 focus:ring-primary/40 ${isPassword ? 'pr-12 sm:pr-10' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-1.5 sm:right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 sm:h-auto sm:w-auto items-center justify-center text-[#5B7A70] hover:text-primary transition-colors focus:outline-none"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            )}
          </button>
        )}
      </div>
    </label>
  );
};

export default FormInput;
