"use client";

import { useState } from "react";
import { Sparkles, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";
import { safeFetchJson } from "@/lib/http";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ChatMsg {
  role: "user" | "ai";
  text: string;
}

export default function AiAdvisorPage() {
  const [lang, setLang] = useState<Lang>("uz");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "ai",
      text: "Assalomu alaykum! Men do'koningizning AI biznes maslahatchisiman. Qarzdorlar, muddati o'tganlar yoki jami summa haqida so'rashingiz mumkin.",
    },
  ]);

  async function ask(qOverride?: string) {
    const q = (qOverride ?? question).trim();
    if (!q) return;
    setQuestion("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setLoading(true);
    try {
      const res = await safeFetchJson<{ answer?: string }>("/api/ai/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, language: lang }),
      });
      setMessages((m) => [
        ...m,
        {
          role: "ai",
          text: res.ok ? res.data.answer || "Javob topilmadi" : res.error || "Xatolik",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell lang={lang} onLangChange={setLang}>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          <h1 className="text-2xl font-bold">AI Maslahatchi</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          Daftaringizdagi jonli raqamlarga asoslangan tezkor tahlil
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          "Kimning muddati o'tgan?",
          "Jami qancha qarzim bor?",
          "Kimdan undirish qiyin?",
        ].map((chip) => (
          <Button
            key={chip}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => ask(chip)}
            className="rounded-full"
          >
            {chip}
          </Button>
        ))}
      </div>

      <Card className="mt-4 rounded-3xl">
        <CardContent className="flex max-h-[55vh] min-h-[320px] flex-col gap-3 overflow-y-auto pt-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && <p className="text-xs text-muted-foreground">AI hisoblamoqda...</p>}
        </CardContent>
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className="mt-3 flex gap-2"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Savolingizni yozing..."
          className="min-h-11 flex-1 rounded-full px-4"
        />
        <Button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Yuborish"
          className="min-h-11 rounded-full px-5 font-semibold"
        >
          <Send className="size-4" />
        </Button>
      </form>
    </AppShell>
  );
}
