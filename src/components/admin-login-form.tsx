"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export function AdminLoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) {
        toast.error("Sign-in failed", {
          description: result.error ?? "Please check your credentials and try again.",
        });
        return;
      }
      router.replace("/admin");
    } catch {
      toast.error("Sign-in unavailable", {
        description: "Could not reach the sign-in service. Check your connection and try again.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="w-full rounded-2xl border-reenz-border bg-reenz-paper p-0 shadow-[0_24px_60px_rgb(38_55_42/10%)]">
      <CardHeader className="gap-2 px-6 pt-6 pb-3">
        <CardTitle className="text-2xl leading-tight font-medium tracking-tight text-reenz-ink">
          Administrator sign in
        </CardTitle>
        <CardDescription className="text-sm leading-6 text-reenz-muted">
          Use your configured administrator credentials to continue.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-6">
        <form className="grid gap-5" onSubmit={submit}>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold text-reenz-green" htmlFor="admin-email">Email</Label>
            <Input
              id="admin-email"
              name="email"
              type="email"
              className="h-11 rounded-lg border-reenz-border bg-white px-3 text-base focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf md:text-sm"
              autoComplete="username"
              required
              maxLength={254}
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold text-reenz-green" htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
              name="password"
              type="password"
              className="h-11 rounded-lg border-reenz-border bg-white px-3 text-base focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf md:text-sm"
              autoComplete="current-password"
              required
              maxLength={1024}
            />
          </div>
          <Button
            type="submit"
            className="h-11 w-full rounded-lg bg-reenz-green font-semibold text-reenz-paper hover:bg-reenz-forest focus-visible:ring-reenz-leaf"
            disabled={pending}
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>
          <Link className="text-center text-sm text-reenz-muted no-underline hover:text-reenz-green hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-reenz-leaf" href="/">
            Return to the storefront
          </Link>
        </form>
      </CardContent>
    </Card>
  );
}

