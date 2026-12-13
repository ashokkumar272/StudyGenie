import { useState, useContext, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthContext } from '../context/authContext';
import { ChatContext } from '../context/chatContext';
import AuthShell from '../components/auth/AuthShell';

const Login = () => {
  const { login, isAuthenticated, error, clearError } = useContext(AuthContext);
  const { startNewSession } = useContext(ChatContext);
  const navigate = useNavigate();
  const isSubmittingRef = useRef(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { email, password } = formData;

  useEffect(() => {
    clearError?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isAuthenticated && !isSubmittingRef.current) {
      navigate('/chat', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) clearError();
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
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
      const success = await login({ email: email.trim(), password });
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

  const inputBase =
    'block h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-[#141413] placeholder:text-stone-400 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all focus:outline-none';
  const inputNormal =
    'border-stone-200/95 focus:border-stone-900 focus:ring-3 focus:ring-stone-900/8';
  const inputInvalid =
    'border-red-300 focus:border-red-500 focus:ring-3 focus:ring-red-500/10';

  return (
    <AuthShell
      title="Sign in to StudyGenie"
      subtitle="Pick up your study threads and saved session summaries."
      alternatePrompt="New to StudyGenie?"
      alternateLabel="Create an account"
      alternateTo="/register"
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-[13px] leading-snug text-red-700"
        >
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-[13px] font-medium text-stone-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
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
          {fieldErrors.password && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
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
                <span>Signing in…</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </div>

        <p className="pt-1 text-center text-xs text-stone-500 sm:hidden">
          New to StudyGenie?{' '}
          <Link to="/register" className="font-semibold text-[#141413] underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default Login;
