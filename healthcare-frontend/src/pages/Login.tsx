import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Stethoscope, User, Mail, Lock, Activity, Loader2, Eye, EyeOff,
  Sparkles, FileText, ShieldCheck, ArrowRight,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type AccountType = 'patient' | 'doctor';

const DEMO_ACCOUNTS: Record<AccountType, { label: string; email: string; password: string }> = {
  doctor: { label: 'Dr. Ananya Sharma', email: 'ananya@demo.local', password: 'Doctor@123' },
  patient: { label: 'Asha Singh', email: 'asha@demo.local', password: 'Patient@123' },
};

const HIGHLIGHTS = [
  { icon: Sparkles, title: 'AI consultation summaries', body: 'Transcripts turned into clinical notes automatically.' },
  { icon: FileText, title: 'Instant prescription drafts', body: 'Diagnosis, medicines and investigations, ready to review.' },
  { icon: ShieldCheck, title: 'Doctor stays in control', body: 'Every AI draft is editable before it is signed off.' },
];

const Login = () => {
  const [activeTab, setActiveTab] = useState<AccountType>('doctor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (type: AccountType) => {
    if (!email.trim() || !password.trim()) {
      toast({
        title: 'Missing details',
        description: 'Enter both your email and password to continue.',
        variant: 'destructive',
      });
      return;
    }

    const result = await login(email.trim(), password.trim(), type);

    if (result.success) {
      toast({
        title: 'Welcome back',
        description: `Signed in as ${type === 'patient' ? 'patient' : 'doctor'}.`,
        duration: 2000,
      });
      navigate(type === 'patient' ? '/portal' : '/doctor-portal');
      return;
    }

    toast({
      title: 'Login failed',
      description: result.message || 'Please check your credentials and try again.',
      variant: 'destructive',
      duration: 4000,
    });
  };

  const useDemoAccount = (type: AccountType) => {
    setEmail(DEMO_ACCOUNTS[type].email);
    setPassword(DEMO_ACCOUNTS[type].password);
  };

  const switchTab = (type: AccountType) => {
    setActiveTab(type);
    setEmail('');
    setPassword('');
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* ── Brand panel ──────────────────────────────────────────────── */}
      <aside className="relative hidden overflow-hidden bg-primary-dark p-12 text-white lg:flex lg:flex-col lg:justify-between">
        {/* Ambient shapes */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary-light/25 blur-3xl"
          style={{ animation: 'floatSlow 14s ease-in-out infinite' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -right-16 h-[26rem] w-[26rem] rounded-full bg-primary/30 blur-3xl"
          style={{ animation: 'floatSlow 18s ease-in-out infinite reverse' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15 ring-1 ring-inset ring-white/25 backdrop-blur">
              <Activity className="h-6 w-6" />
            </span>
            <span className="text-xl font-semibold tracking-tight">Health Portal</span>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight">
            Clinical documentation,
            <br />
            <span className="text-primary-light">handled by AI.</span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            Run the consultation. Health Portal transcribes it, drafts the clinical summary
            and prescription, and hands them back for your review.
          </p>

          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, body }, i) => (
              <li
                key={title}
                className="flex gap-4 opacity-0"
                style={{ animation: `riseIn 0.6s ease-out ${0.15 + i * 0.12}s forwards` }}
              >
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/12 ring-1 ring-inset ring-white/20">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-sm text-white/60">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex gap-10 border-t border-white/15 pt-6 text-sm">
          <div>
            <p className="text-2xl font-semibold">35s</p>
            <p className="text-white/55">to a full report</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">100%</p>
            <p className="text-white/55">doctor reviewed</p>
          </div>
        </div>
      </aside>

      {/* ── Form panel ───────────────────────────────────────────────── */}
      <main className="relative flex items-center justify-center bg-gradient-soft px-5 py-10 sm:px-8">
        <div
          className="w-full max-w-[26rem] opacity-0"
          style={{ animation: 'riseIn 0.5s ease-out 0.05s forwards' }}
        >
          {/* Mobile brand */}
          <div className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-medical">
              <Activity className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-foreground">Health Portal</span>
          </div>

          <div className="rounded-2xl border border-white/60 bg-white/75 p-6 shadow-card-hover backdrop-blur-xl sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose your account type to continue.
              </p>
            </div>

            <Tabs value={activeTab} onValueChange={(v) => switchTab(v as AccountType)}>
              <TabsList className="mb-6 grid w-full grid-cols-2 rounded-xl bg-muted/70 p-1">
                <TabsTrigger value="doctor" className="gap-1.5 rounded-lg text-sm data-[state=active]:shadow-sm">
                  <Stethoscope className="h-4 w-4" />
                  Doctor
                </TabsTrigger>
                <TabsTrigger value="patient" className="gap-1.5 rounded-lg text-sm data-[state=active]:shadow-sm">
                  <User className="h-4 w-4" />
                  Patient
                </TabsTrigger>
              </TabsList>

              {(['doctor', 'patient'] as AccountType[]).map((type) => (
                <TabsContent key={type} value={type} className="focus-visible:outline-none">
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleLogin(type);
                    }}
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor={`${type}-email`} className="text-xs font-medium text-foreground">
                        Email address
                      </Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id={`${type}-email`}
                          type="email"
                          autoComplete="email"
                          placeholder={type === 'doctor' ? 'doctor@hospital.com' : 'you@example.com'}
                          className="h-11 bg-white/80 pl-10 text-sm transition-shadow focus-visible:ring-2 focus-visible:ring-primary/30"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`${type}-password`} className="text-xs font-medium text-foreground">
                        Password
                      </Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id={`${type}-password`}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          className="h-11 bg-white/80 pl-10 pr-10 text-sm transition-shadow focus-visible:ring-2 focus-visible:ring-primary/30"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isLoading}
                      className="group h-11 w-full bg-gradient-medical text-sm font-medium shadow-medical transition-all duration-300 hover:shadow-card-hover"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Signing in…
                        </>
                      ) : (
                        <>
                          Sign in as {type === 'doctor' ? 'Doctor' : 'Patient'}
                          <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </Button>

                    {/* One click demo access — judges should not have to type. */}
                    <button
                      type="button"
                      onClick={() => useDemoAccount(type)}
                      className="w-full rounded-xl border border-dashed border-primary/35 bg-primary/[0.06] px-4 py-3 text-left transition-colors hover:bg-primary/10"
                    >
                      <span className="flex items-center justify-between">
                        <span>
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-primary">
                            Demo account
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {DEMO_ACCOUNTS[type].label} · {DEMO_ACCOUNTS[type].email}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-medium text-primary">Use</span>
                      </span>
                    </button>

                    {type === 'patient' && (
                      <p className="pt-1 text-center text-xs text-muted-foreground">
                        New patient?{' '}
                        <button
                          type="button"
                          onClick={() => navigate('/registration')}
                          className="font-semibold text-primary hover:underline"
                        >
                          Create an account
                        </button>
                      </p>
                    )}
                  </form>
                </TabsContent>
              ))}
            </Tabs>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Health Portal · AI-assisted clinical documentation
          </p>
        </div>
      </main>

      <style>{`
        @keyframes riseIn {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50%      { transform: translate(18px, -22px) scale(1.06); }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="riseIn"], [style*="floatSlow"] { animation: none !important; opacity: 1 !important; }
        }
      `}</style>
    </div>
  );
};

export default Login;
