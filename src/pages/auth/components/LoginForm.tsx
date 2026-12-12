import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../../../contexts/ThemeContext";
import { Eye, EyeOff, AlertCircle, Mail, Lock } from "../../../components/icons";
import type { UserRole } from "../../../types";

interface LoginFormProps {
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  userRole: UserRole;
  setUserRole: (v: UserRole) => void;
  isSubmitting: boolean;
  isLoading: boolean;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  inputClass: string;
  labelClass: string;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "manager", label: "Shop owner" },
  { value: "clerk", label: "Staff" },
];

export default function LoginForm({
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  userRole,
  setUserRole,
  isSubmitting,
  isLoading,
  error,
  onSubmit,
  inputClass,
  labelClass,
}: LoginFormProps) {
  const { theme } = useTheme();
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handlePasswordKey = (e: KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState("CapsLock"));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <span id="login-role-label" className={labelClass}>
          Sign in as
        </span>
        <div
          role="radiogroup"
          aria-labelledby="login-role-label"
          className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${
            theme === "dark" ? "bg-gray-700" : "bg-gray-100"
          }`}
        >
          {ROLE_OPTIONS.map((option) => {
            const selected = userRole === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setUserRole(option.value)}
                className={`h-10 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  selected
                    ? theme === "dark"
                      ? "bg-gray-900 text-white shadow-sm"
                      : "bg-white text-gray-900 shadow-sm"
                    : theme === "dark"
                      ? "text-gray-400 hover:text-gray-200"
                      : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="login-email" className={labelClass}>
          Email
        </label>
        <div className="relative">
        <Mail size={18} className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`} />
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          aria-invalid={!!error}
          className={`${inputClass} pl-11`}
        />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="login-password" className={`${labelClass} mb-0`}>
            Password
          </label>
          <Link
            to="/forgot-password"
            className={`text-sm ${
              theme === "dark"
                ? "text-amber-400 hover:text-amber-300"
                : "text-amber-600 hover:text-amber-700"
            } font-medium transition-colors`}
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Lock size={18} className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`} />
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handlePasswordKey}
            onKeyUp={handlePasswordKey}
            onBlur={() => setCapsLockOn(false)}
            placeholder="Enter your password"
            required
            aria-invalid={!!error}
            className={`${inputClass} pl-11 pr-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className={`absolute right-4 top-1/2 -translate-y-1/2 ${
              theme === "dark" ? "text-gray-400" : "text-gray-500"
            }`}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
        {capsLockOn && (
          <p className="mt-1.5 text-xs text-amber-600">Caps Lock is on</p>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm ${
            theme === "dark"
              ? "bg-red-900/30 text-red-300 border border-red-800"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className={`w-full h-12 flex items-center justify-center gap-2 px-4 rounded-xl font-semibold text-[0.9375rem] transition-colors shadow-[0_1px_0_rgba(0,0,0,0.06)] ${
          isSubmitting
            ? "bg-amber-300 cursor-not-allowed"
            : "bg-amber-400 hover:bg-amber-500 active:bg-amber-600"
        } text-gray-900`}
      >
        {isLoading && (
          <span className="w-4 h-4 border-2 border-gray-900 border-t-transparent rounded-full animate-spin" />
        )}
        {isLoading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
