import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useRegister, getGetMeQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Register() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const register = useRegister();
  
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    register.mutate(
      { data: { name, email, password } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetMeQueryKey(), data.user);
          setLocation("/");
        },
        onError: () => {
          setError("Failed to create account. Email may be taken.");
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
          <CardHeader className="space-y-1 text-center pb-2 pt-6">
            <CardTitle className="text-3xl font-bold">Sign Up</CardTitle>
            <p className="text-muted-foreground">It's quick and easy.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-destructive-foreground bg-destructive rounded-md text-center">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Input
                  id="name"
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-12 text-base bg-background"
                />
              </div>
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
                  placeholder="New Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 text-base bg-background"
                />
              </div>
              <p className="text-xs text-muted-foreground mb-4">
                By clicking Sign Up, you agree to our Terms, Privacy Policy and Cookies Policy.
              </p>
              <Button type="submit" className="w-full h-12 text-lg font-bold bg-[#42b72a] hover:bg-[#36a420] text-white" disabled={register.isPending}>
                {register.isPending ? "Creating account..." : "Sign Up"}
              </Button>
              
              <div className="text-center mt-4">
                <Link href="/login">
                  <a className="text-primary hover:underline text-sm font-medium">Already have an account?</a>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
