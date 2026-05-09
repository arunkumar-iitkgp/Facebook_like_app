import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

export default function Login() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const login = useLogin();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    login.mutate(
      { data: { email, password } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetMeQueryKey(), data.user);
          setLocation("/");
        },
        onError: () => {
          setError("Invalid email or password");
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-secondary/30 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-2 gap-12 items-center">
        <div className="hidden md:block">
          <h1 className="text-5xl font-bold text-primary mb-4">Connectly</h1>
          <p className="text-2xl text-foreground font-medium">
            Connect with friends and the world around you on Connectly.
          </p>
        </div>
        
        <Card className="w-full max-w-md shadow-xl border-0 mx-auto">
          <CardHeader className="space-y-1 md:hidden text-center pb-2">
            <CardTitle className="text-3xl font-bold text-primary">Connectly</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-destructive-foreground bg-destructive rounded-md text-center">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Input
                  id="email"
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-12 text-base bg-background"
                />
              </div>
              <div className="space-y-2">
                <Input
                  id="password"
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 text-base bg-background"
                />
              </div>
              <Button type="submit" className="w-full h-12 text-lg font-bold" disabled={login.isPending}>
                {login.isPending ? "Logging in..." : "Log In"}
              </Button>
              
              <div className="text-center pt-2">
                <a href="#" className="text-sm text-primary hover:underline">Forgot password?</a>
              </div>
              
              <div className="border-t my-4 pt-4 flex justify-center">
                <Link href="/register">
                  <Button type="button" variant="secondary" className="h-12 px-8 text-base font-bold bg-[#42b72a] text-white hover:bg-[#36a420]">
                    Create new account
                  </Button>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
