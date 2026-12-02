"use client";

import { useState } from "react";
import { Sparkles, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Lang } from "@/lib/i18n";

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
      const res = await fetch("/api/ai/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, language: lang }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        { role: "ai", text: data.answer || data.error || "Xatolik" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell shopName="Qarz AI" role="owner" lang={lang} onLangChange={setLang}>
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-[#0F766E]" />
        <h1 className="text-2xl font-bold">AI Maslahatchi</h1>
      </div>
      <p className="mt-1 text-xs text-[#5C6068]">
        Daftaringizdagi jonli raqamlarga asoslangan tezkor tahlil
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          "Kimning muddati o'tgan?",
          "Jami qancha qarzim bor?",
          "Kimdan undirish qiyin?",
        ].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => ask(chip)}
            className="rounded-full border border-[#D4D4CD] bg-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#EFEFE9]"
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3 rounded-3xl border border-[#E5E5E0] bg-white p-4 min-h-[320px] max-h-[55vh] overflow-y-auto">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${
              m.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-[#111214] text-white"
                  : "bg-[#F7F7F5] text-[#111214]"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <p className="text-xs text-[#5C6068]">AI hisoblamoqda...</p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Savolingizni yozing..."
          className="flex-1 rounded-full border border-[#D4D4CD] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#111214]"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </AppShell>
  );
}
