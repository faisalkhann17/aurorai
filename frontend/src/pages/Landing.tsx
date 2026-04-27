import { Link, Navigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import { ArrowRight, Sparkles, MessageSquare, Lock } from "lucide-react";
import Aurora from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const Landing = () => {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/chat" replace />;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <Aurora />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-sans text-xl font-semibold">
          <Sparkles className="h-5 w-5 text-primary" />
          Aurora
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
          <Link to="/signup"><Button size="sm" className="bg-gradient-primary text-primary-foreground shadow-glow">Get started</Button></Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6 pt-20 pb-32 text-center animate-fade-in">
        <div className="glass mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          Powered by Lovable AI
        </div>
        <h1 className="font-sans text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
          A chatbot that <em className="text-gradient">remembers</em> you.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Aurora is a beautifully crafted AI companion with persistent memory across conversations.
          Sign in once and pick up exactly where you left off.
        </p>
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
          <Link to="/signup">
            <Button size="lg" className="bg-gradient-primary text-primary-foreground shadow-glow">
              Start chatting <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/login">
            <Button size="lg" variant="ghost">I already have an account</Button>
          </Link>
        </div>

        <div className="mt-24 grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { icon: MessageSquare, t: "Persistent threads", d: "Every chat is saved and searchable from your sidebar." },
            { icon: Sparkles, t: "Context-aware", d: "Replies stay coherent across the whole conversation." },
            { icon: Lock, t: "Secure by default", d: "Row-level security keeps each user's data private." },
          ].map((f) => (
            <div key={f.t} className="glass rounded-2xl p-6 text-left transition hover:-translate-y-1 hover:shadow-glow">
              <f.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-4 font-medium">{f.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Landing;
