"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Eye, EyeOff, Sparkles, User, Shield, Briefcase } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") === "signup" ? "signup" : "login";

  const [tab, setTab] = useState<"login" | "signup">(defaultTab);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("freelancer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const supabase = createClient();

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (tab === "signup") {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, role },
          emailRedirectTo: `${location.origin}/auth/callback`,
        },
      });
      if (signUpError) {
        setError(signUpError.message);
      } else {
        router.push("/login?message=Account created! Please check your email to confirm.");
      }
    } else {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError(signInError.message);
      } else {
        router.refresh();
        router.push("/");
      }
    }
    setLoading(false);
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: "radial-gradient(ellipse at 60% 0%, #fff7ed 0%, #fef3c7 30%, #f7f6f3 70%, #f0ede8 100%)",
      }}
    >
      {/* Decorative blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-amber-200/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-orange-200/20 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <span
            className="text-3xl font-bold text-[#0F0F0F] tracking-tight"
            style={{ fontFamily: "'Georgia', serif" }}
          >
            BrandLore
          </span>
          <div className="mt-1 h-0.5 w-12 bg-amber-400 mx-auto rounded-full" />
        </div>

        <Card className="border border-[#E8E5DF] shadow-2xl shadow-black/5 rounded-2xl bg-white/90 backdrop-blur">
          <CardHeader className="text-center space-y-1 pb-4">
            <CardTitle className="text-2xl font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
              {tab === "login" ? "Welcome back" : "Create account"}
            </CardTitle>
            <CardDescription className="text-[#9B9B9B] text-sm">
              {tab === "login"
                ? "Enter your credentials to continue"
                : "Join the network of creators and brands"}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleAuth}>
            <CardContent className="space-y-4 px-6">
              {searchParams.get("message") && (
                <div className="bg-emerald-50 text-emerald-700 p-3.5 rounded-xl text-sm border border-emerald-100 font-medium">
                  {searchParams.get("message")}
                </div>
              )}
              {error && (
                <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl text-sm border border-rose-100 font-medium">
                  {error}
                </div>
              )}

              {tab === "signup" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                      Full Name
                    </Label>
                    <Input
                      placeholder="John Doe"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      required
                      className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                      I am joining as
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: "freelancer", label: "Freelancer", icon: User },
                        { id: "business", label: "Brand", icon: Briefcase },
                        { id: "manager", label: "Manager", icon: Shield },
                        { id: "influencer", label: "Influencer", icon: Sparkles },
                      ].map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRole(r.id)}
                          className={`py-3 px-1 text-xs font-bold rounded-xl border-2 transition-all flex flex-col items-center gap-1.5 justify-center h-20 ${
                            role === r.id
                              ? "border-amber-400 bg-amber-50 text-amber-700 shadow-sm"
                              : "border-[#E8E5DF] bg-transparent text-[#9B9B9B] hover:border-[#C8C5BF]"
                          }`}
                        >
                          <r.icon className={`w-4 h-4 ${role === r.id ? "text-amber-500" : "text-[#9B9B9B]"}`} />
                          <span>{r.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                  Email
                </Label>
                <Input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
                />
              </div>

              <div className="space-y-1.5 mb-4">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9B9B] hover:text-[#0F0F0F] transition-colors"
                  >
                    {showPassword
                      ? <EyeOff className="w-4 h-4" />
                      : <Eye className="w-4 h-4" />
                    }
                  </button>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 px-6 pb-6">
              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl font-bold text-base bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white transition-colors"
              >
                {loading ? "Processing..." : tab === "login" ? "Sign In" : "Create Account"}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setTab(tab === "login" ? "signup" : "login")
                  setEmail(""); setPassword(""); setFullName(""); setRole("freelancer"); setError("");
                }}
                className="text-sm text-[#9B9B9B] hover:text-[#0F0F0F] transition-colors"
              >
                {tab === "login"
                  ? "Don't have an account? Sign up →"
                  : "Already have an account? Sign in →"}
              </button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}