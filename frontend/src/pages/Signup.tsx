import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import Aurora from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const schema = z
  .object({
    name: z.string().trim().min(1, "Name required").max(60, "Name too long"),
    email: z.string().trim().email("Enter a valid email").max(255),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
    age: z.coerce
      .number({ message: "Age must be a number" })
      .int("Age must be a whole number")
      .min(18, "You must be at least 18")
      .max(120, "Enter a valid age"),
    password: z.string().min(6, "At least 6 characters").max(72),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type FieldName = "name" | "email" | "phone" | "age" | "password" | "confirmPassword";
type Errors = Partial<Record<FieldName, string>>;

const Signup = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const values = { name, email, phone, age, password, confirmPassword };

  const allErrors: Errors = useMemo(() => {
    const result = schema.safeParse(values);
    if (result.success) return {};
    const errs: Errors = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0] as FieldName | undefined;
      if (key && !errs[key]) errs[key] = issue.message;
    }
    return errs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, email, phone, age, password, confirmPassword]);

  if (!authLoading && user) return <Navigate to="/chat" replace />;


  const isValid = Object.keys(allErrors).length === 0;
  const errorOf = (f: FieldName) => (touched[f] ? allErrors[f] : undefined);
  const blur = (f: FieldName) => () => setTouched((t) => ({ ...t, [f]: true }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, phone: true, age: true, password: true, confirmPassword: true });
    const parsed = schema.safeParse(values);
    if (!parsed.success) return;
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}/chat`,
        data: {
          display_name: parsed.data.name,
          phone: parsed.data.phone,
          age: parsed.data.age,
        },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message.includes("registered") ? "This email is already registered" : error.message);
      return;
    }
    toast.success("Account created");
    navigate("/chat", { replace: true });
  };

  const inputCls = (f: FieldName, extra = "") =>
    cn(
      "mt-1.5 bg-background/40",
      errorOf(f) && "border-destructive focus-visible:ring-destructive",
      extra,
    );

  const FieldError = ({ f }: { f: FieldName }) =>
    errorOf(f) ? (
      <p id={`${f}-error`} className="mt-1 text-xs text-destructive">{errorOf(f)}</p>
    ) : null;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-6 py-10">
      <Aurora />
      <div className="w-full max-w-md animate-fade-in">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2 font-sans text-xl font-semibold">
          <Sparkles className="h-5 w-5 text-primary" /> Aurora
        </Link>
        <div className="glass rounded-3xl p-8 shadow-glow">
          <h1 className="font-sans text-3xl font-semibold">Create your account</h1>
          <p className="mt-1 text-sm text-muted-foreground">Start chatting with a memory that lasts.</p>

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)}
                onBlur={blur("name")}
                aria-invalid={!!errorOf("name")} aria-describedby={errorOf("name") ? "name-error" : undefined}
                className={inputCls("name")} placeholder="Ada Lovelace" maxLength={60} />
              <FieldError f="name" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} onBlur={blur("email")}
                aria-invalid={!!errorOf("email")} aria-describedby={errorOf("email") ? "email-error" : undefined}
                className={inputCls("email")} placeholder="you@example.com" maxLength={255} />
              <FieldError f="email" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel" value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} onBlur={blur("phone")}
                  aria-invalid={!!errorOf("phone")} aria-describedby={errorOf("phone") ? "phone-error" : undefined}
                  className={inputCls("phone")} placeholder="10-digit number" maxLength={10} />
                <FieldError f="phone" />
              </div>
              <div>
                <Label htmlFor="age">Age</Label>
                <Input id="age" type="number" inputMode="numeric" min={18} max={120} value={age}
                  onChange={(e) => setAge(e.target.value)} onBlur={blur("age")}
                  aria-invalid={!!errorOf("age")} aria-describedby={errorOf("age") ? "age-error" : undefined}
                  className={inputCls("age")} placeholder="18+" />
                <FieldError f="age" />
              </div>
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative mt-1.5">
                <Input id="password" type={show ? "text" : "password"} autoComplete="new-password"
                  value={password} onChange={(e) => setPassword(e.target.value)} onBlur={blur("password")}
                  aria-invalid={!!errorOf("password")} aria-describedby={errorOf("password") ? "password-error" : undefined}
                  className={cn("bg-background/40 pr-10", errorOf("password") && "border-destructive focus-visible:ring-destructive")}
                  placeholder="At least 6 characters" maxLength={72} />
                <button type="button" onClick={() => setShow((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <FieldError f="password" />
            </div>
            <div>
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <div className="relative mt-1.5">
                <Input id="confirmPassword" type={showConfirm ? "text" : "password"} autoComplete="new-password"
                  value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} onBlur={blur("confirmPassword")}
                  aria-invalid={!!errorOf("confirmPassword")} aria-describedby={errorOf("confirmPassword") ? "confirmPassword-error" : undefined}
                  className={cn("bg-background/40 pr-10", errorOf("confirmPassword") && "border-destructive focus-visible:ring-destructive")}
                  placeholder="Re-enter password" maxLength={72} />
                <button type="button" onClick={() => setShowConfirm((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showConfirm ? "Hide password" : "Show password"}>
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <FieldError f="confirmPassword" />
            </div>
            <Button type="submit" disabled={loading || !isValid}
              className="w-full bg-gradient-primary text-primary-foreground shadow-glow disabled:opacity-50">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create account"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already a member?{" "}
            <Link to="/login" className="text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
