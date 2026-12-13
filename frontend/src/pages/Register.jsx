import { useState, useContext, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthContext } from '../context/authContext';
import { ChatContext } from '../context/chatContext';
import AuthShell from '../components/auth/AuthShell';

const evaluatePassword = (pwd) => {
  if (!pwd) return { score: 0, label: '' };
  if (pwd.length < 6) {
    return { score: 1, label: `${6 - pwd.length} more character${6 - pwd.length === 1 ? '' : 's'} needed` };
  }
  let bonus = 0;
  if (pwd.length >= 10) bonus += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) bonus += 1;
  if (/\d|[^A-Za-z0-9]/.test(pwd)) bonus += 1;

  if (bonus >= 2) return { score: 4, label: 'Strong password' };
  if (bonus === 1) return { score: 3, label: 'Good password' };
  return { score: 2, label: 'Meets 6-character minimum' };
};

const Register = () => {
  const { register, isAuthenticated, error, clearError } = useContext(AuthContext);
  const { startNewSession } = useContext(ChatContext);
  const navigate = useNavigate();
  const isSubmittingRef = useRef(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { name, email, password, confirmPassword } = formData;

  // Clear stale auth errors when opening sign-up
  useEffect(() => {
    clearError?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redirect already signed-in visitors straight to their workspace
  useEffect(() => {
    if (isAuthenticated && !isSubmittingRef.current) {
      navigate('/chat', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    const { name: field, value } = e.target;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) clearError();
    if (formError) setFormError('');
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      nextErrors.name = 'Enter your name.';
    }
    if (!trimmedEmail) {
      nextErrors.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Create a password.';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Confirm your password.';
    } else if (password && password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validate()) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const success = await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (success) {
        const newSessionId = startNewSession();
        if (newSessionId) {
          navigate(`/chat/${newSessionId}`);
        } else {
          navigate('/chat');
        }
      } else {
        isSubmittingRef.current = false;
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const pwdStrength = evaluatePassword(password);
  const passwordsMatch =
    password.length >= 6 && confirmPassword.length > 0 && password === confirmPassword;
  const activeAlert = error || formError;

  const inputBase =
    'block h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-[#141413] placeholder:text-stone-400 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all focus:outline-none';
  const inputNormal =
    'border-stone-200/95 focus:border-stone-900 focus:ring-3 focus:ring-stone-900/8';
  const inputInvalid =
    'border-red-300 focus:border-red-500 focus:ring-3 focus:ring-red-500/10';

  return (
    <AuthShell
      title="Create your account"
      subtitle="Save your study sessions, anchored side threads, and exported PDF summaries."
      alternatePrompt="Already have an account?"
      alternateLabel="Sign in"
      alternateTo="/login"
    >
      {activeAlert && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-[13px] leading-snug text-red-700"
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-red-600" />
          <span>{activeAlert}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Full Name */}
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-[13px] font-medium text-stone-700"
          >
            Full name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            placeholder="Alex Rivera"
            value={name}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.name)}
            className={`${inputBase} ${fieldErrors.name ? inputInvalid : inputNormal}`}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="email-address"
            className="mb-1.5 block text-[13px] font-medium text-stone-700"
          >
            Email address
          </label>
          <input
            id="email-address"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="alex@university.edu"
            value={email}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.email)}
            className={`${inputBase} ${fieldErrors.email ? inputInvalid : inputNormal}`}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-[13px] font-medium text-stone-700"
            >
              Password
            </label>
            <span className="text-[11.5px] text-stone-400">Min. 6 characters</span>
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Create a password"
              value={password}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.password)}
              className={`${inputBase} pr-10 ${
                fieldErrors.password ? inputInvalid : inputNormal
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-stone-400 transition-colors hover:text-stone-700"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
          ) : (
            password.length > 0 && (
              <div className="mt-2">
                <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                  {[1, 2, 3, 4].map((level) => {
                    const active = pwdStrength.score >= level;
                    const barColor =
                      pwdStrength.score === 1
                        ? 'bg-amber-400'
                        : pwdStrength.score >= 3
                        ? 'bg-emerald-600'
                        : 'bg-stone-700';
                    return (
                      <span
                        key={level}
                        className={`h-1 rounded-full transition-colors ${
                          active ? barColor : 'bg-stone-200'
                        }`}
                      />
                    );
                  })}
                </div>
                <p className="mt-1 text-[11.5px] text-stone-500">{pwdStrength.label}</p>
              </div>
            )
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="confirm-password"
              className="block text-[13px] font-medium text-stone-700"
            >
              Confirm password
            </label>
            {passwordsMatch && !fieldErrors.confirmPassword && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
                <Check size={12} />
                <span>Matches</span>
              </span>
            )}
          </div>
          <div className="relative">
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              className={`${inputBase} pr-10 ${
                fieldErrors.confirmPassword ? inputInvalid : inputNormal
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-stone-400 transition-colors hover:text-stone-700"
              aria-label={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
            >
              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 text-sm font-medium text-[#faf9f6] shadow-xs transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Creating account…</span>
              </>
            ) : (
              <span>Create account</span>
            )}
          </button>
        </div>

        <p className="pt-1 text-center text-xs text-stone-500 sm:hidden">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#141413] underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default Register;
