import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import { useTheme } from "../../contexts/ThemeContext";
import { useToast } from "../../contexts/ToastContext";
import type { UserRole } from "../../types";
import { authApi } from "../../services/api/auth";
import AuthShell from "./components/AuthShell";
import LoginForm from "./components/LoginForm";
import RegisterForm from "./components/RegisterForm";
import OtpVerificationForm from "./components/OtpVerificationForm";

type AuthMode = "login" | "register";
type RegisterStep = "form" | "otp";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading, error: loginError, clearError } = useAuthStore();
  const { theme } = useTheme();
  const { success, error: showError } = useToast();

  const [mode, setMode] = useState<AuthMode>("login");
  const [userRole, setUserRole] = useState<UserRole>("manager");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Register-only fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneCode, setPhoneCode] = useState("+233");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);

  // OTP step state
  const [registerStep, setRegisterStep] = useState<RegisterStep>("form");
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  // Don't show an error left over from a previous visit
  useEffect(() => {
    clearError();
  }, [clearError]);

  const handleEmailChange = (v: string) => {
    setEmail(v);
    if (loginError) clearError();
  };

  const handlePasswordChange = (v: string) => {
    setPassword(v);
    if (loginError) clearError();
  };

  const handleRoleChange = (v: UserRole) => {
    setUserRole(v);
    if (loginError) clearError();
  };

  const startResendCooldown = () => {
    setResendCooldown(60);
    const interval = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const trimmedEmail = email.trim();
      setEmail(trimmedEmail);
      await login({ email: trimmedEmail, password, role: userRole });

      const { user } = useAuthStore.getState();
      success(
        `Welcome back, ${user?.firstName || user?.name || "User"}!`,
        "Login Successful",
        3000,
      );

      if (user?.isTemporaryPassword === true) {
        navigate("/setup-password");
        return;
      }

      navigate("/");
    } catch {
      // The store sets `error`, which LoginForm shows inline
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setRegisterLoading(true);
    try {
      const trimmedEmail = email.trim();
      setEmail(trimmedEmail);
      await authApi.sendManagerOtp(trimmedEmail);
      setRegisterStep("otp");
      startResendCooldown();
      success(`A 6-digit code was sent to ${email}`, "Check your email", 4000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to send OTP";
      showError(errorMessage, "Error", 5000);
    } finally {
      setRegisterLoading(false);
    }
  };

  const handleVerifyAndRegister = async (e: FormEvent) => {
    e.preventDefault();
    setRegisterLoading(true);
    try {
      await authApi.verifyOtp(email, otpCode);
      await authApi.registerManager({
        firstName,
        lastName,
        email,
        password,
        phoneNumber: phoneNumber ? `${phoneCode}${phoneNumber}` : undefined,
      });

      success(
        "Your account has been created. Logging you in...",
        "Registration Successful",
        3000,
      );

      await login({ email, password, role: "manager" });
      navigate("/");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Verification failed";
      showError(errorMessage, "Error", 5000);
    } finally {
      setRegisterLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    try {
      await authApi.resendManagerOtp(email);
      startResendCooldown();
      success(`A new code was sent to ${email}`, "Code resent", 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to resend OTP";
      showError(errorMessage, "Error", 5000);
    }
  };

  const handleBackToForm = () => {
    setRegisterStep("form");
    setOtpCode("");
  };

  const isSubmitting = isLoading || registerLoading;

  const dark = theme === "dark";

  const inputClass = `w-full h-12 px-4 rounded-xl border text-[0.9375rem] transition-colors ${
    dark
      ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-500 hover:border-gray-600"
      : "bg-white border-gray-300 text-gray-900 placeholder-gray-400 hover:border-gray-400"
  } focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20`;

  const labelClass = `block text-sm font-semibold mb-1.5 ${
    dark ? "text-gray-200" : "text-gray-800"
  }`;

  const heading =
    mode === "login"
      ? { title: "Welcome back", subtitle: "Sign in to your shop dashboard." }
      : registerStep === "form"
        ? { title: "Create your shop account", subtitle: "Free to join. Setting up your shop takes about five minutes." }
        : { title: "Check your email", subtitle: <>Enter the 6-digit code we sent to <strong className={dark ? "text-gray-100" : "text-gray-900"}>{email}</strong>.</> };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setRegisterStep("form");
    setOtpCode("");
    clearError();
  };

  return (
    <AuthShell mode={mode}>
      {mode === "register" && <StepBar step={registerStep === "form" ? 1 : 2} dark={dark} />}

      <h1 className={`text-[2rem] font-bold leading-tight tracking-tight ${dark ? "text-white" : "text-gray-900"}`}>
        {heading.title}
      </h1>
      <p className={`mt-2 mb-8 text-[0.9375rem] leading-relaxed ${dark ? "text-gray-400" : "text-gray-600"}`}>
        {heading.subtitle}
      </p>

      {mode === "login" && (
        <LoginForm
          email={email}
          setEmail={handleEmailChange}
          password={password}
          setPassword={handlePasswordChange}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          userRole={userRole}
          setUserRole={handleRoleChange}
          isSubmitting={isSubmitting}
          isLoading={isLoading}
          error={loginError}
          onSubmit={handleLogin}
          inputClass={inputClass}
          labelClass={labelClass}
        />
      )}

      {mode === "register" && registerStep === "form" && (
        <RegisterForm
          firstName={firstName}
          setFirstName={setFirstName}
          lastName={lastName}
          setLastName={setLastName}
          email={email}
          setEmail={setEmail}
          phoneCode={phoneCode}
          setPhoneCode={setPhoneCode}
          phoneNumber={phoneNumber}
          setPhoneNumber={setPhoneNumber}
          password={password}
          setPassword={setPassword}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          agreedToTerms={agreedToTerms}
          setAgreedToTerms={setAgreedToTerms}
          isSubmitting={isSubmitting}
          registerLoading={registerLoading}
          onSubmit={handleSendOtp}
          inputClass={inputClass}
          labelClass={labelClass}
        />
      )}

      {mode === "register" && registerStep === "otp" && (
        <OtpVerificationForm
          email={email}
          otpCode={otpCode}
          setOtpCode={setOtpCode}
          isSubmitting={isSubmitting}
          registerLoading={registerLoading}
          resendCooldown={resendCooldown}
          onSubmit={handleVerifyAndRegister}
          onResend={handleResendOtp}
          onBack={handleBackToForm}
          inputClass={inputClass}
          labelClass={labelClass}
        />
      )}

      {/* Switch between signing in and signing up */}
      <div className="mt-8">
        <div className="flex items-center gap-3">
          <span className={`h-px flex-1 ${dark ? "bg-gray-800" : "bg-gray-200"}`} />
          <span className={`text-xs ${dark ? "text-gray-500" : "text-gray-400"}`}>
            {mode === "login" ? "New to Printdecore?" : "Already have an account?"}
          </span>
          <span className={`h-px flex-1 ${dark ? "bg-gray-800" : "bg-gray-200"}`} />
        </div>
        <button
          type="button"
          onClick={() => switchMode(mode === "login" ? "register" : "login")}
          className={`mt-4 h-12 w-full rounded-xl border text-[0.9375rem] font-semibold transition-colors ${
            dark
              ? "border-gray-700 text-gray-100 hover:bg-gray-800"
              : "border-gray-300 text-gray-900 hover:bg-gray-50"
          }`}
        >
          {mode === "login" ? "Create a shop account" : "Sign in instead"}
        </button>
      </div>
    </AuthShell>
  );
}

/** Sign-up's two steps: your details, then the emailed code */
function StepBar({ step, dark }: { step: 1 | 2; dark: boolean }) {
  const steps = ["Your details", "Verify email"];
  return (
    <ol className="mb-6 grid grid-cols-2 gap-3" aria-label={`Step ${step} of 2`}>
      {steps.map((label, i) => {
        const done = i + 1 < step;
        const current = i + 1 === step;
        return (
          <li key={label}>
            <span
              className={`block h-1 rounded-full ${
                done || current ? "bg-amber-400" : dark ? "bg-gray-800" : "bg-gray-200"
              }`}
            />
            <span
              className={`mt-2 block text-xs font-semibold ${
                current ? (dark ? "text-gray-100" : "text-gray-900") : dark ? "text-gray-500" : "text-gray-400"
              }`}
            >
              {i + 1}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
